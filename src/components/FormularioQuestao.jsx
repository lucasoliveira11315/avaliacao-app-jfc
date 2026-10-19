import { useState, useEffect, useRef, useCallback, memo } from 'react';
import { db } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { Title, Stack, Radio, Group, Badge, TextInput, Button, Select, Textarea, Text, Paper } from '@mantine/core';
import SunEditorWrapper from './SunEditorWrapper';
import { ESTADO_INICIAL_QUESTAO, htmlEstaVazio, formatarQuestaoParaBanco } from '../utils/questoes';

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
  onChange,
  onSucesso,
  onAdicionarAbaixo,
  onRemover,
  titulo = '✍️ Inserção Manual',
  textoBotaoSalvar = 'Salvar Questão Individualmente'
}) {
  // Estado unificado da questão (exceto a digitação em tempo real do SunEditor, que fica em ref)
  const [dados, setDados] = useState(() => ({
    ...ESTADO_INICIAL_QUESTAO,
    ...dadosIniciais,
    opcoes: dadosIniciais?.opcoes || { ...ESTADO_INICIAL_QUESTAO.opcoes }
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

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    dadosRef.current = dados;
  }, [dados]);

  // Função genérica para atualizar campos do estado unificado
  const atualizarCampo = useCallback((campo, valor) => {
    setDados((prev) => ({ ...prev, [campo]: valor }));
  }, []);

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

  const salvarQuestao = async (e) => {
    if (e) e.preventDefault();

    const idFinalAvaliacao = avaliacaoId || avaliacaoIdSelecionada || null;
    if (exigirAvaliacao && !idFinalAvaliacao) {
      return alert('⚠️ Atenção: Por favor, salve o Nome da Avaliação (no topo da lista) antes de salvar as questões!');
    }

    const enunciadoAtual = enunciadoRef.current;
    if (htmlEstaVazio(enunciadoAtual)) {
      return alert('Digite o enunciado da questão.');
    }

    setStatusManual('Processando...');
    setCarregando(true);

    const objAvaliacao = avaliacoesLista.find((a) => a.id === idFinalAvaliacao);
    const nomeFinalAvaliacao = avaliacaoNome || (objAvaliacao ? objAvaliacao.nome : null);

    const novaQuestaoObjeto = formatarQuestaoParaBanco(
      { ...dados, enunciado: enunciadoAtual },
      {
        professorId,
        avaliacaoId: idFinalAvaliacao,
        avaliacaoNome: nomeFinalAvaliacao,
        origem
      }
    );

    try {
      if (salvarNoBanco) {
        await addDoc(collection(db, 'questoes'), novaQuestaoObjeto);
        setStatusManual('Questão salva com sucesso!');
      }

      // Reseta o formulário e limpa o SunEditor incrementando a chave de reset
      enunciadoRef.current = '';
      setDados({ ...ESTADO_INICIAL_QUESTAO, opcoes: { ...ESTADO_INICIAL_QUESTAO.opcoes } });
      setVersaoResetEditor((v) => v + 1);

      if (onSucesso) onSucesso(questaoId);
    } catch (erro) {
      console.error(erro);
      setStatusManual('Erro ao processar questão.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <form onSubmit={salvarQuestao}>
      <Stack gap="sm">
        {titulo && <Title order={2} size="h4" mb="xs">{titulo}</Title>}

        <Radio.Group
          value={dados.tipo}
          onChange={(val) => atualizarCampo('tipo', val)}
          label="Tipo de Questão"
        >
          <Group mt="xs">
            <Radio value="multipla" label="🔘 Múltipla Escolha" />
            <Radio value="discursiva" label="✏️ Subjetiva" />
          </Group>
        </Radio.Group>

        <Paper withBorder p="xs" bg="white" radius="sm">
          <SunEditorWrapper
            key={versaoResetEditor}
            value={dados.enunciado}
            onChange={lidarComMudancaEnunciado}
            placeholder="Enunciado da questão..."
          />
        </Paper>

        {dados.tipo === 'multipla' ? (
          <>
            <Text size="xs" c="dimmed">
              Clique na letra (A, B, C...) para marcar a alternativa correta:
            </Text>
            {Object.entries(dados.opcoes || {}).map(([letra, opcaoTexto]) => {
              const isCorreta = dados.respostaCorreta === letra;
              return (
                <Group key={letra} gap="xs">
                  <Badge
                    component="button"
                    type="button"
                    size="lg"
                    circle
                    variant="filled"
                    color={isCorreta ? 'green' : 'gray'}
                    onClick={() => atualizarCampo('respostaCorreta', letra)}
                    title={isCorreta ? `Alternativa ${letra} (Correta)` : `Marcar alternativa ${letra} como correta`}
                    style={{
                      cursor: 'pointer',
                      border: isCorreta ? '2px solid #15803d' : 'none',
                      transition: 'transform 0.1s ease, background-color 0.15s ease',
                      transform: isCorreta ? 'scale(1.08)' : 'scale(1)'
                    }}
                  >
                    {letra}
                  </Badge>
                  <TextInput
                    style={{ flex: 1 }}
                    value={opcaoTexto}
                    onChange={(e) => atualizarOpcao(letra, e.target.value)}
                    placeholder={`Opção ${letra}`}
                    required
                  />
                  <Button
                    color="red"
                    variant="subtle"
                    type="button"
                    onClick={() => removerOpcao(letra)}
                  >
                    X
                  </Button>
                </Group>
              );
            })}

            <Button
              type="button"
              variant="light"
              color="gray"
              onClick={adicionarOpcao}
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

        <Group mt="sm" gap="sm">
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
          <Button
            type="submit"
            color="green"
            style={{ flex: 1 }}
            loading={carregando}
          >
            {textoBotaoSalvar}
          </Button>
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
    </form>
  );
}

export default memo(FormularioQuestao);