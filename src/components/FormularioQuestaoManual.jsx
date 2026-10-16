import { useState } from 'react';
import { db } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { Paper, Title, Stack, Radio, Group, Badge, TextInput, Button, Select, Textarea, Text } from '@mantine/core';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

export default function FormularioQuestaoManual({
    professorId,
    avaliacaoId = null,
    avaliacaoNome = null,
    avaliacoesLista = [],
    permitirSelecaoAvaliacao = false,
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

    // --- FUNÇÕES AUXILIARES DE ALTERNATIVAS ---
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

    // --- SALVAR NO FIRESTORE ---
    const salvarQuestaoManual = async (e) => {
        e.preventDefault();
        if (!enunciado.trim()) return alert('Digite o enunciado da questão.');

        setStatusManual('Salvando...');
        setCarregando(true);

        const isDiscursiva = tipoManual === 'discursiva';
        const opcoesObjeto = isDiscursiva
            ? null
            : opcoes.reduce((acc, texto, index) => {
                acc[String.fromCharCode(65 + index)] = texto;
                return acc;
            }, {});

        // Determina a avaliação vinculada (se houver)
        const idFinalAvaliacao = avaliacaoId || avaliacaoIdSelecionada || null;
        const objAvaliacao = avaliacoesLista.find((a) => a.id === idFinalAvaliacao);
        const nomeFinalAvaliacao = avaliacaoNome || (objAvaliacao ? objAvaliacao.nome : null);

        try {
            await addDoc(collection(db, 'questoes'), {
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
            });

            setStatusManual('Questão salva com sucesso!');

            // Limpa os campos do formulário
            setEnunciado('');
            setOpcoes(['', '', '', '']);
            setIndiceCorreta(0);
            setEspelhoResposta('');

            if (onSucesso) onSucesso();
        } catch (erro) {
            console.error(erro);
            setStatusManual('Erro ao salvar.');
        } finally {
            setCarregando(false);
        }
    };

    return (
        <Paper p="xl" radius="md" withBorder bg="gray.0">
            {titulo && <Title order={2} size="h4" mb="md">{titulo}</Title>}

            <form onSubmit={salvarQuestaoManual}>
                <Stack gap="sm">
                    {/* TIPO DE QUESTÃO */}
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

                    {/* EDITOR DE ENUNCIADO */}
                    <Paper withBorder p="xs" bg="white" radius="sm">
                        <ReactQuill
                            theme="snow"
                            value={enunciado}
                            onChange={setEnunciado}
                            placeholder="Enunciado (Cole imagens aqui com Ctrl+V)"
                        />
                    </Paper>

                    {/* ALTERNATIVAS OU ESPELHO DE RESPOSTA */}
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
                            label="Espelho de Resposta / Critérios de Correção (Visível para o Professor)"
                            placeholder="Instruções ou pontos essenciais esperados na resposta..."
                            rows={3}
                            value={espelhoResposta}
                            onChange={(e) => setEspelhoResposta(e.target.value)}
                        />
                    )}

                    {/* SELETOR OPCIONAL DE AVALIAÇÃO (USADO NO BANCO DE QUESTÕES) */}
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
                        Salvar Questão
                    </Button>

                    {statusManual && (
                        <Text
                            size="sm"
                            ta="center"
                            fw={500}
                            c={statusManual.includes('sucesso') ? 'green' : 'red'}
                        >
                            {statusManual}
                        </Text>
                    )}
                </Stack>
            </form>
        </Paper>
    );
}