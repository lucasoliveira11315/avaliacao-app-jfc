import { useState, useEffect, useRef, memo } from 'react';
import { db } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import {
  Title,
  Stack,
  Radio,
  Group,
  Badge,
  TextInput,
  Button,
  Select,
  Textarea,
  Text,
  Paper
} from '@mantine/core';
import SunEditorWrapper from './SunEditorWrapper';

function FormularioQuestaoManual({
  professorId,
  avaliacaoId = null,
  avaliacaoNome = null,
  avaliacoesLista = [],
  permitirSelecaoAvaliacao = false,
  salvarNoBanco = true,
  onChange,
  onSucesso,
  titulo = '✍️ Inserção Manual'
}) {
  const [tipoManual, setTipoManual] = useState('multipla');
  const [enunciado, setEnunciado] = useState('');
  const [opcoes, setOpcoes] = useState(['', '', '', '']);
  const [indiceCorreta, setIndiceCorreta] = useState(0);
  const [espelhoResposta, setEspelhoResposta] = useState('');
  const [avaliacaoIdSelecionada, setAvaliacaoIdSelecionada] = useState(avaliacaoId || '');
  const [statusManual, setStatusManual] = useState('');
  const [carregando, setCarregando] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // DEBOUNCE: Sincroniza com o Dashboard apenas 300ms após o usuário parar de digitar
  useEffect(() => {
    if (!onChange) return;

    const timer = setTimeout(() => {
      const isDiscursiva = tipoManual === 'discursiva';
      const opcoesObjeto = isDiscursiva
        ? null
        : opcoes.reduce((acc, texto, index) => {
          acc[String.fromCharCode(65 + index)] = texto;
          return acc;
        }, {});

      onChonChangeRef.currentange({
        tipo: tipoManual,
        enunciado,
        opcoes: opcoesObjeto,
        respostaCorreta: isDiscursiva ? null : String.fromCharCode(65 + Number(indiceCorreta)),
        espelhoResposta: isDiscursiva ? espelhoResposta : ''
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [tipoManual, enunciado, opcoes, indiceCorreta, espelhoResposta]);

  const atualizarOpcao = (index, valor) => {
    const novasOpcoes = [...opcoes];
    novasOpcoes[index] = valor;
    setOpcoes(novasOpcoes);
  };

  const adicionarOpcao = () => setOpcoes([...opcoes, '']);

  const removerOpcao = (index) => {
    if (opcoes.length <= 2) {
      alert('Mínimo de 2 opções.');
      return;
    }
    setOpcoes(opcoes.filter((_, i) => i !== index));
    if (indiceCorreta === index) setIndiceCorreta(0);
    else if (indiceCorreta > index) setIndiceCorreta(indiceCorreta - 1);
  };

  const salvarQuestaoManual = async (e) => {
    if (e) e.preventDefault();
    if (!enunciado.trim()) return alert('Digite o enunciado da questão.');

    setStatusManual('Processando...');
    setCarregando(true);

    const isDiscursiva = tipoManual === 'discursiva';
    const opcoesObjeto = isDiscursiva
      ? null
      : opcoes.reduce((acc, texto, index) => {
        acc[String.fromCharCode(65 + index)] = texto;
        return acc;
      }, {});

    const idFinalAvaliacao = avaliacaoId || avaliacaoIdSelecionada || null;
    const objAvaliacao = avaliacoesLista.find((a) => a.id === idFinalAvaliacao);
    const nomeFinalAvaliacao = avaliacaoNome || (objAvaliacao ? objAvaliacao.nome : null);

    const novaQuestaoObjeto = {
      tipo: tipoManual,
      enunciado,
      opcoes: opcoesObjeto,
      respostaCorreta: isDiscursiva ? null : String.fromCharCode(65 + Number(indiceCorreta)),
      espelhoResposta: isDiscursiva ? espelhoResposta : '',
      avaliacaoId: idFinalAvaliacao,
      avaliacaoNome: nomeFinalAvaliacao,
      professorId,
      dataCriacao: new Date(),
      origem: 'manual'
    };

    try {
      if (salvarNoBanco) {
        await addDoc(collection(db, 'questoes'), novaQuestaoObjeto);
        setStatusManual('Questão salva com sucesso!');
      }

      setEnunciado('');
      setOpcoes(['', '', '', '']);
      setIndiceCorreta(0);
      setEspelhoResposta('');

      if (onSucesso) onSucesso();
    } catch (erro) {
      console.error(erro);
      setStatusManual('Erro ao processar questão.');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <form onSubmit={salvarQuestaoManual}>
      <Stack gap="sm">
        {titulo && <Title order={2} size="h4" mb="xs">{titulo}</Title>}

        <Radio.Group
          value={tipoManual}
          onChange={setTipoManual}
          label="Tipo de Questão"
        >
          <Group mt="xs">
            <Radio value="multipla" label="🔘 Múltipla Escolha" />
            <Radio value="discursiva" label="✏️ Subjetiva" />
          </Group>
        </Radio.Group>

        <Paper withBorder p="xs" bg="white" radius="sm">
          <SunEditorWrapper
            value={enunciado}
            onChange={setEnunciado}
            placeholder="Enunciado da questão..."
          />
        </Paper>

        {tipoManual === 'multipla' ? (
          <>
            {opcoes.map((opcaoTexto, index) => {
              const letra = String.fromCharCode(65 + index);
              return (
                <Group key={index} gap="xs">
                  <Badge size="lg" variant="filled" color="gray">{letra}</Badge>
                  <TextInput
                    style={{ flex: 1 }}
                    value={opcaoTexto}
                    onChange={(e) => atualizarOpcao(index, e.target.value)}
                    placeholder={`Opção ${letra}`}
                    required
                  />
                  <Button
                    color="red"
                    variant="subtle"
                    type="button"
                    onClick={() => removerOpcao(index)}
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

            <Select
              label="Alternativa Correta"
              value={String(indiceCorreta)}
              onChange={(val) => setIndiceCorreta(Number(val))}
              data={opcoes.map((_, idx) => ({
                value: String(idx),
                label: String.fromCharCode(65 + idx)
              }))}
            />
          </>
        ) : (
          <Textarea
            label="Espelho de Resposta / Critérios de Correção"
            placeholder="Instruções ou pontos essenciais esperados..."
            rows={3}
            value={espelhoResposta}
            onChange={(e) => setEspelhoResposta(e.target.value)}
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

        <Button type="submit" color="green" fullWidth mt="sm" loading={carregando}>
          Salvar Questão Individualmente
        </Button>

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

export default memo(FormularioQuestaoManual);