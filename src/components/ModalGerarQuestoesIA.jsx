import { useEffect, useRef, useState } from 'react';
import {
  Accordion,
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  useMantineTheme
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  criarPromptQuestoes,
  gerarQuestoesComIA,
  validarQuestoesGeradas
} from '../services/geracaoQuestoesService';
import classes from './ModalGerarQuestoesIA.module.css';

const DISCIPLINAS = [
  'Língua Portuguesa',
  'Matemática',
  'História',
  'Geografia',
  'Biologia',
  'Física',
  'Química',
  'Filosofia',
  'Sociologia',
  'Arte',
  'Educação Física',
  'Língua Inglesa',
  'Língua Espanhola',
  'Redação'
];

export default function ModalGerarQuestoesIA({
  opened,
  onClose,
  modelos,
  modelo,
  onModeloChange,
  onReceberQuestoes
}) {
  const theme = useMantineTheme();
  const telaCheia = useMediaQuery(`(width < ${theme.breakpoints.sm})`);

  const [parametros, setParametros] = useState({
    publico: 'ENEM',
    disciplina: 'Matemática',
    conteudo: '',
    dificuldade: 'Médio',
    quantidade: 1,
    formato: 'multipla5',
    finalidade: '',
    calculos: false,
    usarLatex: false,
    visual: 'texto'
  });

  const [processando, setProcessando] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const [status, setStatus] = useState('');
  const [jsonExterno, setJsonExterno] = useState('');
  const [promptManual, setPromptManual] = useState('');

  const requisicaoRef = useRef(false);
  const ativoRef = useRef(true);

  useEffect(() => {
    ativoRef.current = true;

    return () => {
      ativoRef.current = false;
    };
  }, []);

  const alterar = (campo, valor) => {
    setParametros((p) => ({ ...p, [campo]: valor }));
    setMensagem(null);
    setPromptManual('');
  };

  const copiarPrompt = async () => {
    let prompt;

    try {
      prompt = criarPromptQuestoes(parametros);
      await navigator.clipboard.writeText(prompt);

      setMensagem({
        cor: 'green',
        texto: 'Prompt copiado. Cole na IA de sua preferência.'
      });
    } catch (erro) {
      if (prompt) setPromptManual(prompt);

      setMensagem({
        cor: 'red',
        texto: prompt
          ? 'A cópia automática falhou. Selecione e copie o prompt abaixo.'
          : erro.message
      });
    }
  };

  const enviarParaRevisao = (questoes) => {
    onReceberQuestoes(questoes, parametros.conteudo.trim());
    onClose();
  };

  const gerar = async () => {
    if (requisicaoRef.current || !modelo) return;

    requisicaoRef.current = true;
    setProcessando(true);
    setMensagem(null);

    try {
      const questoes = await gerarQuestoesComIA({
        parametros,
        modelo,
        onStatus: (texto) => {
          if (ativoRef.current) setStatus(texto);
        }
      });

      if (ativoRef.current) enviarParaRevisao(questoes);
    } catch (erro) {
      if (ativoRef.current) {
        setMensagem({
          cor: 'red',
          texto: erro.message || 'Falha ao gerar questões.'
        });
      }
    } finally {
      requisicaoRef.current = false;

      if (ativoRef.current) {
        setProcessando(false);
        setStatus('');
      }
    }
  };

  const importarJson = () => {
    try {
      enviarParaRevisao(
        validarQuestoesGeradas(jsonExterno, parametros)
      );
    } catch (erro) {
      setMensagem({
        cor: 'red',
        texto: erro.message || 'JSON inválido.'
      });
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={() => {
        if (!requisicaoRef.current) onClose();
      }}
      title="✨ Criar questões com IA"
      size="lg"
      fullScreen={telaCheia}
      closeOnClickOutside={!processando}
      closeOnEscape={!processando}
      withCloseButton={!processando}
    >
      <Stack gap="sm" className={classes.formulario}>
        <Text size="sm" c="dimmed">
          Defina a proposta e envie as questões para revisão antes de salvar.
        </Text>

        <Box
          component="fieldset"
          disabled={processando}
          className={classes.campos}
        >
          <Stack gap="sm">
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              <Select
                label="Público-alvo / exame"
                value={parametros.publico}
                data={[
                  'ENEM',
                  'SPAECE',
                  'SAEB',
                  'UECE',
                  'UVA',
                  'OBMEP',
                  'Ensino Fundamental',
                  'Ensino Médio'
                ]}
                allowDeselect={false}
                onChange={(v) => alterar('publico', v)}
              />

              <Autocomplete
                label="Disciplina"
                required
                data={DISCIPLINAS}
                value={parametros.disciplina}
                maxLength={100}
                onChange={(v) => alterar('disciplina', v)}
              />
            </SimpleGrid>

            <TextInput
              label="Conteúdo ou habilidade"
              required
              placeholder="Ex.: área de triângulos / habilidade a desenvolver"
              value={parametros.conteudo}
              maxLength={500}
              onChange={(e) => alterar('conteudo', e.currentTarget.value)}
            />

            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
              <Select
                label="Dificuldade"
                value={parametros.dificuldade}
                data={['Fácil', 'Médio', 'Difícil', 'Avançado']}
                allowDeselect={false}
                onChange={(v) => alterar('dificuldade', v)}
              />

              <NumberInput
                label="Quantidade"
                min={1}
                max={20}
                allowDecimal={false}
                value={parametros.quantidade}
                onChange={(v) => alterar('quantidade', v)}
              />

              <Select
                label="Formato"
                value={parametros.formato}
                allowDeselect={false}
                data={[
                  { value: 'multipla5', label: '5 alternativas' },
                  { value: 'multipla4', label: '4 alternativas' },
                  { value: 'discursiva', label: 'Discursiva' }
                ]}
                onChange={(v) => alterar('formato', v)}
              />
            </SimpleGrid>

            <Accordion variant="contained" multiple>
              <Accordion.Item value="avancadas">
                <Accordion.Control>
                  Opções avançadas
                </Accordion.Control>

                <Accordion.Panel>
                  <Stack gap="sm">
                    <Textarea
                      label="Contexto e finalidade pedagógica"
                      autosize
                      minRows={2}
                      maxRows={5}
                      placeholder="Ex.: recomposição das aprendizagens; linguagem mais direta"
                      maxLength={3000}
                      value={parametros.finalidade}
                      onChange={(e) => alterar(
                        'finalidade',
                        e.currentTarget.value
                      )}
                    />

                    <Select
                      label="Recurso de apoio"
                      value={parametros.visual}
                      allowDeselect={false}
                      data={[
                        { value: 'texto', label: 'Somente texto' },
                        { value: 'tabela', label: 'Tabela de dados' }
                      ]}
                      onChange={(v) => alterar('visual', v)}
                    />

                    <Checkbox
                      label="A resolução exige cálculos"
                      checked={parametros.calculos}
                      onChange={(e) => alterar(
                        'calculos',
                        e.currentTarget.checked
                      )}
                    />

                    <Checkbox
                      label="Renderizar fórmulas com LaTeX / KaTeX"
                      checked={parametros.usarLatex}
                      onChange={(e) => alterar(
                        'usarLatex',
                        e.currentTarget.checked
                      )}
                    />
                  </Stack>
                </Accordion.Panel>
              </Accordion.Item>

              <Accordion.Item value="externa">
                <Accordion.Control>
                  Usou outra IA? Importar JSON
                </Accordion.Control>

                <Accordion.Panel>
                  <Stack gap="sm">
                    <Textarea
                      label="JSON retornado pela IA"
                      autosize
                      minRows={4}
                      maxRows={10}
                      description="Mantenha a quantidade e o formato usados para copiar o prompt."
                      value={jsonExterno}
                      maxLength={1_000_000}
                      onChange={(e) => setJsonExterno(
                        e.currentTarget.value
                      )}
                    />

                    <Button
                      variant="light"
                      disabled={!jsonExterno.trim()}
                      onClick={importarJson}
                    >
                      Enviar JSON para revisão
                    </Button>
                  </Stack>
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion>

            <Select
              label="Modelo Gemini"
              data={modelos}
              value={modelo || null}
              placeholder="Gemini indisponível"
              allowDeselect={false}
              disabled={modelos.length === 0}
              onChange={(v) => onModeloChange(v || '')}
            />

            {modelos.length === 0 && (
              <Text size="xs" c="dimmed">
                Você pode copiar o prompt e importar o JSON mesmo sem
                Gemini configurado.
              </Text>
            )}

            <SimpleGrid
              cols={{ base: 1, sm: 2 }}
              spacing="sm"
              className={classes.acoes}
            >
              <Button variant="outline" onClick={copiarPrompt}>
                Copiar prompt
              </Button>

              <Button
                color="grape"
                onClick={gerar}
                loading={processando}
                disabled={!modelo}
              >
                Gerar com Gemini
              </Button>
            </SimpleGrid>
          </Stack>
        </Box>

        {processando && (
          <Text size="sm" role="status" aria-live="polite">
            {status || 'Preparando geração...'}
          </Text>
        )}

        {mensagem && (
          <Alert color={mensagem.cor} role="status">
            {mensagem.texto}
          </Alert>
        )}

        {promptManual && (
          <Textarea
            label="Prompt para cópia manual"
            readOnly
            value={promptManual}
            minRows={5}
          />
        )}
      </Stack>
    </Modal>
  );
}