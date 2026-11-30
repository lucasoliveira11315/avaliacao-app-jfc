import { useEffect, useRef, useState } from 'react';
import {
    Accordion,
    Alert,
    Autocomplete,
    Box,
    Button,
    Checkbox,
    FileInput,
    Group,
    NumberInput,
    Select,
    Stack,
    Text,
    Textarea,
    TextInput,
    SegmentedControl
} from '@mantine/core';
import {
    criarPromptQuestoes,
    gerarQuestoesComIA,
    validarQuestoesGeradas
} from '../services/geracaoQuestoesService';
import { lerImagemAnexada } from '../utils/recursosQuestoesIA';
import classes from './FormularioGeracaoIA.module.css';

const DISCIPLINAS = [
    'Língua Portuguesa', 'Matemática', 'História', 'Geografia',
    'Biologia', 'Física', 'Química', 'Filosofia', 'Sociologia',
    'Arte', 'Educação Física', 'Língua Inglesa',
    'Língua Espanhola', 'Redação'
];

export default function FormularioGeracaoIA({
    modelos,
    modelo,
    onModeloChange,
    onReceberQuestoes,
    bloqueado = false,
    onProcessandoChange,
    classNameBotaoGerar
}) {
    const [modo, setModo] = useState('gemini');
    const [p, setP] = useState({
        publico: 'ENEM',
        disciplina: 'Matemática',
        conteudo: '',
        dificuldade: 'Médio',
        quantidade: 1,
        formato: 'multipla5',
        finalidade: '',
        calculos: false,
        usarLatex: false,
        visual: 'texto',
        descricaoImagem: '',
        saidas: ['json']
    });

    const [imagem, setImagem] = useState(null);
    const [json, setJson] = useState('');
    const [processando, setProcessando] = useState(false);
    const [status, setStatus] = useState('');
    const [mensagem, setMensagem] = useState(null);
    const [promptManual, setPromptManual] = useState('');

    const trava = useRef(false);
    const ativo = useRef(true);

    useEffect(() => {
        ativo.current = true;

        return () => {
            ativo.current = false;
        };
    }, []);

    const alterar = (campo, valor) => {
        setP((anterior) => ({ ...anterior, [campo]: valor }));
        setMensagem(null);
        setPromptManual('');
    };

    const copiar = async () => {
        let prompt;

        try {
            prompt = criarPromptQuestoes(p);
            await navigator.clipboard.writeText(prompt);

            setMensagem({
                cor: 'green',
                texto: 'Prompt copiado. Se usar imagem de apoio, anexe-a também na outra IA.'
            });
        } catch (erro) {
            if (prompt) setPromptManual(prompt);

            setMensagem({
                cor: 'red',
                texto: prompt
                    ? 'Selecione e copie manualmente o prompt abaixo.'
                    : erro.message
            });
        }
    };

    const executar = async (gemini) => {
        if (trava.current || bloqueado || (gemini && !modelo)) return;

        trava.current = true;
        setProcessando(true);
        onProcessandoChange(true);
        setMensagem(null);
        setStatus('Preparando questões...');

        try {
            const parametros = {
                ...p,
                imagemAnexada: p.visual === 'anexo'
                    ? await lerImagemAnexada(imagem)
                    : null
            };

            const questoes = gemini
                ? await gerarQuestoesComIA({
                    parametros,
                    modelo,
                    onStatus: (s) => {
                        if (ativo.current) setStatus(s);
                    }
                })
                : await validarQuestoesGeradas(json, parametros);

            if (ativo.current) {
                onReceberQuestoes(questoes, p.conteudo.trim());

                setMensagem({
                    cor: 'green',
                    texto: `${questoes.length} questão(ões) enviada(s) para revisão.`
                });
            }
        } catch (erro) {
            if (ativo.current) {
                setMensagem({
                    cor: 'red',
                    texto: erro.message || 'Não foi possível preparar as questões.'
                });
            }
        } finally {
            trava.current = false;
            onProcessandoChange(false);

            if (ativo.current) {
                setProcessando(false);
                setStatus('');
            }
        }
    };

    const importarArquivo = async (arquivo) => {
        try {
            if (!arquivo) return;

            if (arquivo.size > 8_000_000) {
                throw new Error('Use um arquivo JSON de até 8 MB.');
            }

            setJson(await arquivo.text());
            setMensagem(null);
        } catch (erro) {
            setMensagem({ cor: 'red', texto: erro.message });
        }
    };

    return (
        <Stack gap="sm" className={classes.formulario}>
            <Stack gap={6}>
                <Text size="sm" fw={500}>
                    Como deseja criar as questões?
                </Text>

                <SegmentedControl
                    className={classes.seletorModo}
                    fullWidth
                    aria-label="Forma de criação das questões"
                    value={modo}
                    disabled={processando || bloqueado}
                    data={[
                        { value: 'gemini', label: 'Usar Gemini' },
                        { value: 'externa', label: 'Usar outra IA' }
                    ]}
                    onChange={(valor) => {
                        setModo(valor);
                        setMensagem(null);
                        setPromptManual('');
                    }}
                />

                <Text size="sm" c="dimmed">
                    {modo === 'gemini'
                        ? 'Gere as questões aqui e confira o resultado na revisão.'
                        : 'Copie o prompt, gere os arquivos na outra IA e importe o JSON se quiser revisar aqui.'}
                </Text>
            </Stack>
            {processando && (
                <Text size="sm" role="status">
                    {status}
                </Text>
            )}

            {mensagem && (
                <Alert color={mensagem.cor} role="status">
                    {mensagem.texto}
                </Alert>
            )}
            <Box
                component="fieldset"
                disabled={processando || bloqueado}
                className={classes.campos}
            >
                <Stack gap="sm">
                    <Box className={classes.grade}>
                        <Select
                            label="Público-alvo / exame"
                            value={p.publico}
                            allowDeselect={false}
                            data={[
                                'ENEM', 'SPAECE', 'SAEB', 'UECE', 'UVA', 'OBMEP',
                                'Ensino Fundamental', 'Ensino Médio'
                            ]}
                            onChange={(v) => alterar('publico', v)}
                        />

                        <Autocomplete
                            label="Disciplina"
                            required
                            data={DISCIPLINAS}
                            maxLength={100}
                            value={p.disciplina}
                            onChange={(v) => alterar('disciplina', v)}
                        />
                    </Box>

                    <TextInput
                        label="Conteúdo ou habilidade"
                        required
                        value={p.conteudo}
                        maxLength={500}
                        onChange={(e) => alterar('conteudo', e.currentTarget.value)}
                    />

                    <Box className={classes.grade}>
                        <Select
                            label="Dificuldade"
                            value={p.dificuldade}
                            allowDeselect={false}
                            data={['Fácil', 'Médio', 'Difícil', 'Avançado']}
                            onChange={(v) => alterar('dificuldade', v)}
                        />

                        <NumberInput
                            label="Quantidade"
                            min={1}
                            max={20}
                            allowDecimal={false}
                            value={p.quantidade}
                            onChange={(v) => alterar('quantidade', v)}
                        />
                    </Box>

                    <Select
                        label="Formato das questões"
                        value={p.formato}
                        allowDeselect={false}
                        data={[
                            {
                                value: 'multipla5',
                                label: 'Múltipla escolha — 5 alternativas'
                            },
                            {
                                value: 'multipla4',
                                label: 'Múltipla escolha — 4 alternativas'
                            },
                            {
                                value: 'discursiva',
                                label: 'Discursiva'
                            }
                        ]}
                        onChange={(v) => alterar('formato', v)}
                    />

                    {modo === 'externa' && (
                        <Checkbox.Group
                            label="Arquivos que a outra IA deverá gerar"
                            value={p.saidas}
                            description="Selecione um ou mais formatos."
                            onChange={(v) => alterar('saidas', v)}
                        >
                            <Group gap="md" mt={6}>
                                <Checkbox value="json" label="JSON" />
                                <Checkbox value="html" label="HTML" />
                                <Checkbox value="pdf" label="PDF" />
                            </Group>
                        </Checkbox.Group>
                    )}

                    <Accordion variant="contained" multiple>
                        <Accordion.Item value="avancadas">
                            <Accordion.Control>
                                Opções avançadas e imagens
                            </Accordion.Control>

                            <Accordion.Panel>
                                <Stack gap="sm">
                                    <Textarea
                                        label="Contexto e finalidade pedagógica"
                                        autosize
                                        minRows={2}
                                        maxRows={5}
                                        value={p.finalidade}
                                        maxLength={3000}
                                        onChange={(e) => alterar(
                                            'finalidade',
                                            e.currentTarget.value
                                        )}
                                    />

                                    <Select
                                        label="Recurso de apoio"
                                        value={p.visual}
                                        allowDeselect={false}
                                        data={[
                                            { value: 'texto', label: 'Somente texto' },
                                            { value: 'tabela', label: 'Tabela de dados' },
                                            {
                                                value: 'imagem',
                                                label: 'Ilustração / gráfico gerado pela IA'
                                            },
                                            {
                                                value: 'anexo',
                                                label: 'Usar uma imagem anexada'
                                            }
                                        ]}
                                        onChange={(v) => alterar('visual', v)}
                                    />

                                    {p.visual === 'imagem' && (
                                        <Textarea
                                            label="Descrição da figura"
                                            autosize
                                            minRows={2}
                                            maxRows={4}
                                            description="Figuras geométricas, gráficos e ilustrações em SVG, convertidos para imagem na plataforma."
                                            maxLength={1500}
                                            value={p.descricaoImagem}
                                            onChange={(e) => alterar(
                                                'descricaoImagem',
                                                e.currentTarget.value
                                            )}
                                        />
                                    )}

                                    {p.visual === 'anexo' && (
                                        <FileInput
                                            label="Imagem de apoio"
                                            clearable
                                            description={modo === 'gemini'
                                                ? 'PNG, JPEG ou WebP de até 2 MB.'
                                                : 'PNG, JPEG ou WebP de até 2 MB. Anexe também na conversa com a outra IA.'}
                                            accept="image/png,image/jpeg,image/webp"
                                            value={imagem}
                                            onChange={setImagem}
                                        />
                                    )}

                                    <Checkbox
                                        label="A resolução exige cálculos"
                                        checked={p.calculos}
                                        onChange={(e) => alterar(
                                            'calculos',
                                            e.currentTarget.checked
                                        )}
                                    />

                                    <Checkbox
                                        label="Renderizar fórmulas com LaTeX / KaTeX"
                                        checked={p.usarLatex}
                                        onChange={(e) => alterar(
                                            'usarLatex',
                                            e.currentTarget.checked
                                        )}
                                    />
                                </Stack>
                            </Accordion.Panel>
                        </Accordion.Item>

                    </Accordion>

                    {modo === 'gemini' ? (
                        <Stack gap="sm" className={classes.gemini}>
                            <Select
                                label="Modelo Gemini"
                                data={modelos}
                                value={modelo || null}
                                allowDeselect={false}
                                disabled={modelos.length === 0}
                                placeholder="Gemini indisponível"
                                onChange={(v) => onModeloChange(v || '')}
                            />

                            {modelos.length === 0 && (
                                <Text size="xs" c="dimmed">
                                    O Gemini está indisponível. Você pode selecionar
                                    “Usar outra IA”.
                                </Text>
                            )}

                            <Box className={`${classes.acoes} ${classes.acoesGemini}`}>
                                <Button
                                    className={classNameBotaoGerar}
                                    fullWidth
                                    color="grape"
                                    loading={processando}
                                    disabled={!modelo}
                                    onClick={() => executar(true)}
                                >
                                    Gerar questões com Gemini
                                </Button>
                            </Box>
                        </Stack>
                    ) : (
                        <Stack gap="sm">
                            <Box className={classes.acoes}>
                                <Button fullWidth variant="outline" onClick={copiar}>
                                    Copiar prompt
                                </Button>
                            </Box>

                            <Accordion variant="contained">
                                <Accordion.Item value="externa">
                                    <Accordion.Control>
                                        Já gerou? Importar JSON
                                    </Accordion.Control>

                                    <Accordion.Panel>
                                        <Stack gap="sm">
                                            <Text size="xs" c="dimmed">
                                                Para revisar aqui, solicite também JSON à outra IA.
                                                Os arquivos HTML e PDF podem ser usados diretamente.
                                            </Text>

                                            <FileInput
                                                label="Abrir arquivo .json"
                                                accept=".json,application/json"
                                                onChange={importarArquivo}
                                            />

                                            <Textarea
                                                label="Ou cole o JSON"
                                                autosize
                                                minRows={4}
                                                maxRows={10}
                                                value={json}
                                                maxLength={8_000_000}
                                                description="Use a mesma quantidade, formato e recurso de apoio do prompt."
                                                onChange={(e) => setJson(e.currentTarget.value)}
                                            />

                                            <Button
                                                variant="light"
                                                disabled={!json.trim()}
                                                onClick={() => executar(false)}
                                            >
                                                Enviar JSON para revisão
                                            </Button>
                                        </Stack>
                                    </Accordion.Panel>
                                </Accordion.Item>
                            </Accordion>
                        </Stack>
                    )}
                </Stack>
            </Box>

            {modo === 'externa' && promptManual && (
                <Textarea
                    label="Prompt para cópia manual"
                    readOnly
                    value={promptManual}
                    minRows={5}
                />
            )}
        </Stack>
    );
}