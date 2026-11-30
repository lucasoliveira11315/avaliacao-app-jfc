import { useState, useEffect, useRef, useCallback, memo } from 'react';
import { db } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { Title, Stack, Radio, Group, TextInput, Button, Select, Textarea, Text, ActionIcon, Modal, Box, useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconPencil, IconX } from '@tabler/icons-react';
import SunEditorWrapper from './SunEditorWrapper';
import { ESTADO_INICIAL_QUESTAO, htmlEstaVazio, contemHtml, normalizarHtmlOpcao, converterLatexParaSunEditor, formatarQuestaoParaBanco } from '../utils/questoes';
import classes from './FormularioQuestao.module.css';

function FormularioQuestao({
  questaoId = null, // Identificador único para callbacks estáveis em listas
  professorId,
  dadosIniciais = null, // Permite preencher o formulário com questões vindas da IA
  avaliacaoId = null,
  avaliacaoNome = null,
  exigirAvaliacao = false, // Impede salvar na lista de revisão sem antes vincular a avaliação
  avaliacoesLista = [],
  permitirSelecaoAvaliacao = false,
  salvarNoBanco = true,
  origem = 'manual',
  onSalvar,
  onCancelar,
  limparAposSalvar = true,
  onChange,
  onSucesso,
  onAdicionarAbaixo,
  onRemover,
  titulo = '✍️ Inserção Manual',
  textoBotaoSalvar = 'Salvar Questão',
  classNameBotaoSalvar
}) {
  const theme = useMantineTheme();
  const modalTelaCheia = useMediaQuery(`(width < ${theme.breakpoints.sm})`);
  // Estado unificado da questão (exceto a digitação em tempo real do SunEditor, que fica em ref)
  const [dados, setDados] = useState(() => ({
    ...ESTADO_INICIAL_QUESTAO,
    ...dadosIniciais,
    opcoes: { ...(dadosIniciais?.opcoes || ESTADO_INICIAL_QUESTAO.opcoes) }
  }));

  // Mantém o HTML do SunEditor em uma ref para não re-renderizar todos os inputs do Mantine a cada tecla
  const enunciadoRef = useRef(dadosIniciais?.enunciado || ESTADO_INICIAL_QUESTAO.enunciado);
  const dadosRef = useRef(dados);
  const timerEnunciadoRef = useRef(null);
  const primeiraMontagemRef = useRef(true);

  // Chave usada para limpar o SunEditor apenas quando o formulário é resetado após salvar
  const [versaoResetEditor, setVersaoResetEditor] = useState(0);

  const [avaliacaoIdSelecionada, setAvaliacaoIdSelecionada] = useState(avaliacaoId || '');
  const [statusManual, setStatusManual] = useState('');
  const [carregando, setCarregando] = useState(false);

  // Controle do Modal do SunEditor para edição individual de alternativa
  const [opcaoEmEdicao, setOpcaoEmEdicao] = useState(null);
  const conteudoOpcaoModalRef = useRef('');

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    dadosRef.current = dados;
  }, [dados]);

  // Sincroniza o enunciado quando uma imagem é recortada/substituída pelo modal do PDF no componente pai
  const versaoImagemExterna = dadosIniciais?.versaoImagem || 0;
  const enunciadoExterno = dadosIniciais?.enunciado;
  useEffect(() => {
    if (versaoImagemExterna > 0 && typeof enunciadoExterno === 'string') {
      enunciadoRef.current = enunciadoExterno;
    }
  }, [versaoImagemExterna, enunciadoExterno]);

  // Função genérica para atualizar campos do estado unificado
  const atualizarCampo = useCallback((campo, valor) => {
    setDados((prev) => ({ ...prev, [campo]: valor }));
    // O salvamento em lote precisa enxergar a seleção mesmo antes do debounce.
    if (campo === 'respostaCorreta') {
      onChangeRef.current?.(questaoId, {
        ...dadosRef.current,
        enunciado: enunciadoRef.current,
        respostaCorreta: valor
      });
    }
  }, [questaoId]);

  // OTIMIZAÇÃO CRÍTICA: Ao digitar no SunEditor, atualizamos apenas a ref (zero re-renders por tecla!)
  // e agendamos a sincronização com o componente pai após 300ms de pausa.
  const lidarComMudancaEnunciado = useCallback((novoHtml) => {
    enunciadoRef.current = novoHtml;
    if (!onChangeRef.current) return;

    if (timerEnunciadoRef.current) clearTimeout(timerEnunciadoRef.current);
    timerEnunciadoRef.current = setTimeout(() => {
      onChangeRef.current(questaoId, {
        ...dadosRef.current,
        enunciado: enunciadoRef.current
      });
    }, 300);
  }, [questaoId]);

  // DEBOUNCE para os demais campos (tipo, opções, respostaCorreta, espelhoResposta).
  // Ignora a primeira montagem para não disparar atualizações desnecessárias ao abrir a lista.
  useEffect(() => {
    if (primeiraMontagemRef.current) {
      primeiraMontagemRef.current = false;
      return;
    }
    if (!onChangeRef.current) return;

    const timer = setTimeout(() => {
      onChangeRef.current(questaoId, {
        ...dados,
        enunciado: enunciadoRef.current
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [dados, questaoId]);

  // Limpa eventual timer pendente do SunEditor ao desmontar o componente
  useEffect(() => {
    return () => {
      if (timerEnunciadoRef.current) clearTimeout(timerEnunciadoRef.current);
    };
  }, []);

  // Manipulação direta do objeto de opções { A: '...', B: '...' }
  const atualizarOpcao = (letra, valor) => {
    setDados((prev) => ({
      ...prev,
      opcoes: { ...prev.opcoes, [letra]: valor }
    }));
  };

  const abrirEditorOpcao = (letra) => {
    const valorAtual = dados.opcoes?.[letra] || '';
    const valorConvertido = converterLatexParaSunEditor(valorAtual);
    conteudoOpcaoModalRef.current = valorConvertido;
    if (valorConvertido !== valorAtual) {
      atualizarOpcao(letra, valorConvertido);
    }
    setOpcaoEmEdicao(letra);
  };

  const salvarEditorOpcao = () => {
    if (!opcaoEmEdicao) return;
    const htmlNormalizado = normalizarHtmlOpcao(conteudoOpcaoModalRef.current);
    atualizarOpcao(opcaoEmEdicao, htmlNormalizado);
    setOpcaoEmEdicao(null);
  };

  const adicionarOpcao = () => {
    setDados((prev) => {
      const qtdAtual = Object.keys(prev.opcoes || {}).length;
      if (qtdAtual >= 26) return prev;
      const novaLetra = String.fromCharCode(65 + qtdAtual);
      return {
        ...prev,
        opcoes: { ...prev.opcoes, [novaLetra]: '' }
      };
    });
  };

  const removerOpcao = (letraParaRemover) => {
    const entradas = Object.entries(dados.opcoes || {});
    if (entradas.length <= 2) {
      alert('Mínimo de 2 opções.');
      return;
    }

    // Reordena as letras (A, B, C...) após remover uma opção e preserva a resposta correta
    const entradasRestantes = entradas.filter(([letra]) => letra !== letraParaRemover);
    const novasOpcoes = {};
    let novaCorreta = 'A';

    entradasRestantes.forEach(([letraAntiga, texto], idx) => {
      const novaLetra = String.fromCharCode(65 + idx);
      novasOpcoes[novaLetra] = texto;
      if (dados.respostaCorreta === letraAntiga) {
        novaCorreta = novaLetra;
      }
    });

    setDados((prev) => ({
      ...prev,
      opcoes: novasOpcoes,
      respostaCorreta: novaCorreta
    }));
  };

  const salvarQuestao = async (evento) => {
    evento?.preventDefault();
    if (carregando || opcaoEmEdicao) return;

    const idFinalAvaliacao = avaliacaoId || avaliacaoIdSelecionada || null;

    if (exigirAvaliacao && !idFinalAvaliacao) {
      return alert('Salve o nome da avaliação antes de salvar as questões.');
    }

    const enunciadoAtual = enunciadoRef.current;

    if (htmlEstaVazio(enunciadoAtual)) {
      return alert('Digite o enunciado da questão.');
    }

    if (dados.tipo === 'multipla') {
      if (!Object.hasOwn(dados.opcoes || {}, dados.respostaCorreta)) {
        return alert('Selecione a alternativa correta antes de salvar a questão.');
      }

      const algumaOpcaoVazia = Object.values(dados.opcoes || {}).some(
        (valor) => htmlEstaVazio(String(valor || ''))
      );

      if (algumaOpcaoVazia) {
        return alert('Preencha todas as alternativas da questão.');
      }
    }

    setStatusManual('Processando...');
    setCarregando(true);

    try {
      const avaliacaoSelecionada = avaliacoesLista.find(
        (item) => item.id === idFinalAvaliacao
      );

      const documento = formatarQuestaoParaBanco(
        { ...dados, enunciado: enunciadoAtual },
        {
          professorId,
          avaliacaoId: idFinalAvaliacao,
          avaliacaoNome: avaliacaoNome || avaliacaoSelecionada?.nome || null,
          origem
        }
      );

      if (onSalvar) {
        await onSalvar(documento);
      } else if (salvarNoBanco) {
        await addDoc(collection(db, 'questoes'), documento);
      }

      if (limparAposSalvar) {
        clearTimeout(timerEnunciadoRef.current);
        timerEnunciadoRef.current = null;

        const iniciais = {
          ...ESTADO_INICIAL_QUESTAO,
          opcoes: { ...ESTADO_INICIAL_QUESTAO.opcoes }
        };

        enunciadoRef.current = '';
        dadosRef.current = iniciais;
        setDados(iniciais);
        setVersaoResetEditor((versao) => versao + 1);
      }

      setStatusManual('Questão salva com sucesso!');
      onSucesso?.(questaoId);
    } catch (erro) {
      console.error('Erro ao salvar questão:', erro);
      setStatusManual('Erro ao salvar. Suas alterações foram preservadas.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <>
      <form
        className={classes.formulario}
        onSubmit={salvarQuestao}
        aria-busy={carregando}
      >
        <fieldset
          disabled={carregando}
          inert={carregando}
          style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
        >
          <Stack gap="sm">
            {titulo && <Title order={2} size="h4" mb="xs">{titulo}</Title>}

            <Radio.Group
              value={dados.tipo}
              onChange={(val) => atualizarCampo('tipo', val)}
              label="Tipo de Questão"
            >
              <Group mt="xs">
                <Radio value="multipla" label=" Múltipla Escolha" />
                <Radio value="discursiva" label=" Subjetiva" />
              </Group>
            </Radio.Group>

            <SunEditorWrapper
              key={versaoResetEditor}
              value={versaoImagemExterna > 0 ? enunciadoExterno : dados.enunciado}
              versaoConteudo={versaoImagemExterna}
              onChange={lidarComMudancaEnunciado}
              placeholder="Enunciado da questão..."
            />

            {dados.tipo === 'multipla' ? (
              <>
                <Text size="xs" c="dimmed">
                  Toque ou clique na letra (A, B, C...) para marcar a alternativa correta:
                </Text>
                {!Object.hasOwn(dados.opcoes || {}, dados.respostaCorreta) && (
                  <Text size="sm" c="orange" role="status">
                    Gabarito não identificado. Selecione a alternativa correta antes de salvar.
                  </Text>
                )}
                <div className={classes.listaAlternativas}>
                  {Object.entries(dados.opcoes || {}).map(([letra, opcaoTexto]) => {
                    const isCorreta = dados.respostaCorreta === letra;
                    const possuiHtmlOuLatex = contemHtml(opcaoTexto);

                    return (
                      <div key={letra} className={classes.alternativa}>
                        <ActionIcon
                          component="button"
                          type="button"
                          translate="no"
                          radius="xl"
                          className={classes.resposta}
                          aria-pressed={isCorreta}
                          aria-label={`Marcar alternativa ${letra} como correta`}
                          variant="filled"
                          color={isCorreta ? 'green' : 'gray'}
                          onClick={() => atualizarCampo('respostaCorreta', letra)}
                          title={isCorreta ? `Alternativa ${letra} (Correta)` : `Marcar alternativa ${letra} como correta`}
                        >
                          <Text component="span" fw={700}>{letra}</Text>
                        </ActionIcon>

                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          className={classes.editar}
                          type="button"
                          onClick={() => abrirEditorOpcao(letra)}
                          title={`Abrir editor completo (LaTeX / formatação) para a opção ${letra}`}
                          aria-label={`Abrir editor completo para a opção ${letra}`}
                        >
                          <IconPencil size={16} stroke={1.8} />
                        </ActionIcon>

                        {possuiHtmlOuLatex ? (
                          <Box
                            className={`${classes.conteudoAlternativa} ${classes.previa}`}
                            role="button"
                            tabIndex={0}
                            aria-label={`Editar conteúdo da alternativa ${letra}`}
                            onKeyDown={(evento) => {
                              if (evento.key === 'Enter' || evento.key === ' ') {
                                evento.preventDefault();
                                abrirEditorOpcao(letra);
                              }
                            }}
                            onClick={() => abrirEditorOpcao(letra)}
                            title={`Clique para editar a opção ${letra} no SunEditor`}
                          >
                            <div
                              className="quill-content opcao-conteudo"
                              style={{ width: '100%' }}
                              dangerouslySetInnerHTML={{ __html: opcaoTexto }}
                            />
                          </Box>
                        ) : (
                          <TextInput
                            className={classes.conteudoAlternativa}
                            value={opcaoTexto}
                            onChange={(e) => atualizarOpcao(letra, e.target.value)}
                            onBlur={() => {
                              const convertido = converterLatexParaSunEditor(opcaoTexto);
                              if (convertido !== opcaoTexto) {
                                atualizarOpcao(letra, convertido);
                              }
                            }}
                            placeholder={`Opção ${letra}`}
                            required
                          />
                        )}

                        <ActionIcon
                          className={classes.remover}
                          aria-label={`Remover alternativa ${letra}`}
                          disabled={Object.keys(dados.opcoes || {}).length <= 2}
                          color="red"
                          variant="subtle"
                          type="button"
                          onClick={() => removerOpcao(letra)}
                        >
                          <IconX size={18} />
                        </ActionIcon>
                      </div>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  variant="light"
                  color="gray"
                  onClick={adicionarOpcao}
                  className={classes.adicionar}
                  disabled={Object.keys(dados.opcoes || {}).length >= 26}
                >
                  + Adicionar Alternativa
                </Button>
              </>
            ) : (
              <Textarea
                label="Espelho de Resposta / Critérios de Correção"
                placeholder="Instruções ou pontos essenciais esperados..."
                rows={3}
                value={dados.espelhoResposta}
                onChange={(e) => atualizarCampo('espelhoResposta', e.target.value)}
              />
            )}

            {permitirSelecaoAvaliacao && avaliacoesLista.length > 0 && (
              <Select
                label="Vincular à Avaliação (Opcional)"
                placeholder="-- Nenhuma (Questão Avulsa) --"
                value={avaliacaoIdSelecionada}
                onChange={(val) => setAvaliacaoIdSelecionada(val || '')}
                clearable
                data={avaliacoesLista.map((av) => ({ value: av.id, label: av.nome }))}
              />
            )}

            <Group mt="sm" gap="sm" className={classes.acoes}>
              <Button
                className={classNameBotaoSalvar}
                type="submit"
                color="green"
                loading={carregando}
              >
                {textoBotaoSalvar}
              </Button>
              {onCancelar && (
                <Button
                  type="button"
                  variant="default"
                  onClick={onCancelar}
                >
                  Cancelar
                </Button>
              )}
              {onAdicionarAbaixo && (
                <Button
                  type="button"
                  variant="default"
                  onClick={() => onAdicionarAbaixo(questaoId)}
                >
                  + Questão em branco
                </Button>
              )}
              {onRemover && (
                <Button
                  type="button"
                  color="red"
                  variant="light"
                  onClick={() => onRemover(questaoId)}
                >
                  Excluir
                </Button>
              )}
            </Group>

            {statusManual && (
              <Text
                size="sm"
                ta="center"
                fw={500}
                c={statusManual.includes('Erro') ? 'red' : 'green'}
              >
                {statusManual}
              </Text>
            )}
          </Stack>
        </fieldset>
      </form>

      <Modal
        opened={Boolean(opcaoEmEdicao)}
        onClose={() => setOpcaoEmEdicao(null)}
        title={opcaoEmEdicao ? `Editar Alternativa ${opcaoEmEdicao}` : 'Editar Alternativa'}
        size="lg"
        fullScreen={modalTelaCheia}
        centered={!modalTelaCheia}
        closeOnClickOutside={false}
        classNames={{ closeButton: classes.fecharModal }}
        trapFocus={false}
      >
        {opcaoEmEdicao && (
          <Stack gap="md" className={classes.conteudoModal}>
            <Text size="xs" c="dimmed">
              Dica: clique sobre uma fórmula matemática para editá-la ou excluí-la, ou digite normalmente ao lado dela.
            </Text>
            <SunEditorWrapper
              key={`modal-opcao-${opcaoEmEdicao}`}
              value={dados.opcoes?.[opcaoEmEdicao] || ''}
              onChange={(novoHtml) => {
                conteudoOpcaoModalRef.current = novoHtml;
              }}
              placeholder={`Digite o texto ou fórmula da alternativa ${opcaoEmEdicao}...`}
            />
            <Group
              justify="flex-end"
              gap="sm"
              className={classes.acoes}
            >
              <Button
                variant="default"
                type="button"
                onClick={() => setOpcaoEmEdicao(null)}
              >
                Cancelar
              </Button>
              <Button
                color="green"
                type="button"
                onClick={salvarEditorOpcao}
              >
                Concluir
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}

export default memo(FormularioQuestao);
