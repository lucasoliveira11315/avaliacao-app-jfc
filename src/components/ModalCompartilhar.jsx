import { useState } from 'react';
import {
    Alert,
    Button,
    Checkbox,
    Divider,
    Group,
    Modal,
    Radio,
    SimpleGrid,
    Stack,
    Text,
    TextInput
} from '@mantine/core';
import { QRCodeSVG } from 'qrcode.react';
import classes from './ModalCompartilhar.module.css';

const OPCOES_EXIBICAO = [
    ['embaralharQuestoes', 'Embaralhar a ordem das questões'],
    ['embaralharOpcoes', 'Embaralhar as alternativas'],
    ['exibirGabarito', 'Exibir nota e gabarito imediatamente após finalizar']
];

export default function ModalCompartilhar({
    avaliacao,
    onSalvar,
    onFechar
}) {
    const [configuracao, setConfiguracao] = useState(() => ({
        modoAcesso: avaliacao.modoAcesso || 'livre',
        limiteAlertas: avaliacao.limiteAlertas || 3,
        tempoLimite: avaliacao.tempoLimite ?? 0,
        dataInicio: avaliacao.dataInicio || '',
        dataFim: avaliacao.dataFim || '',
        embaralharQuestoes: Boolean(avaliacao.embaralharQuestoes),
        embaralharOpcoes: Boolean(avaliacao.embaralharOpcoes),
        exibirGabarito: avaliacao.exibirGabarito !== false
    }));

    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState('');
    const [mensagemLink, setMensagemLink] = useState('');
    const [exibirQrCode, setExibirQrCode] = useState(false);

    const link = new URL(
        `/prova/${encodeURIComponent(avaliacao.id)}`,
        window.location.origin
    ).href;

    const atualizarCampo = (campo, valor) => {
        setConfiguracao((atual) => ({
            ...atual,
            [campo]: valor
        }));
    };

    const fecharModal = () => {
        if (!salvando) onFechar();
    };

    const copiarLink = async () => {
        try {
            await navigator.clipboard.writeText(link);
            setMensagemLink('Link copiado para a área de transferência.');
        } catch (erroCopia) {
            console.error('Erro ao copiar link:', erroCopia);
            setMensagemLink(
                'Não foi possível copiar automaticamente. Selecione e copie o link.'
            );
        }
    };

    const salvar = async (evento) => {
        evento.preventDefault();
        if (salvando) return;

        setErro('');
        setSalvando(true);

        const dadosAtualizados = {
            ...configuracao,
            limiteAlertas: Number(configuracao.limiteAlertas),
            tempoLimite: Number(configuracao.tempoLimite)
        };

        try {
            await onSalvar(avaliacao.id, dadosAtualizados);
            onFechar();
        } catch (erroSalvamento) {
            console.error('Erro ao salvar configurações:', erroSalvamento);
            setErro('Não foi possível salvar. Suas alterações foram preservadas.');
        } finally {
            setSalvando(false);
        }
    };

    return (
        <Modal
            opened
            onClose={fecharModal}
            title={`Configurações — ${avaliacao.nome}`}
            size={exibirQrCode ? '64rem' : 'lg'}
            classNames={{ title: classes.tituloModal }}
            centered
            withCloseButton={!salvando}
            closeOnEscape={!salvando}
            closeOnClickOutside={false}
        >
            <form onSubmit={salvar}>
                <fieldset
                    disabled={salvando}
                    style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
                >
                    <Stack gap="md">
                        <div
                            className={classes.layout}
                            data-qr={exibirQrCode ? 'true' : undefined}
                        >
                            <Stack gap="md" className={classes.configuracoes}>
                                <Radio.Group
                                    label="Como os alunos acessarão esta prova?"
                                    value={configuracao.modoAcesso}
                                    onChange={(valor) => atualizarCampo('modoAcesso', valor)}
                                >
                                    <Stack gap="xs" mt="xs">
                                        <Radio value="livre" label="Acesso livre — identificação pelo nome" />
                                        <Radio value="restrito" label="Acesso com conta Google" />
                                    </Stack>
                                </Radio.Group>

                                <Divider />

                                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                                    <TextInput
                                        label="Tempo limite, em minutos"
                                        description="0 = sem cronômetro"
                                        type="number"
                                        min={0}
                                        max={300}
                                        step={1}
                                        required
                                        value={configuracao.tempoLimite}
                                        onChange={(evento) =>
                                            atualizarCampo('tempoLimite', evento.currentTarget.value)
                                        }
                                    />

                                    <TextInput
                                        label="Limite de alertas"
                                        description="Trocas de aba e saídas de tela"
                                        type="number"
                                        min={1}
                                        max={20}
                                        step={1}
                                        required
                                        value={configuracao.limiteAlertas}
                                        onChange={(evento) =>
                                            atualizarCampo('limiteAlertas', evento.currentTarget.value)
                                        }
                                    />
                                </SimpleGrid>

                                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                                    <TextInput
                                        label="Data e hora de início"
                                        type="datetime-local"
                                        value={configuracao.dataInicio}
                                        onChange={(evento) =>
                                            atualizarCampo('dataInicio', evento.currentTarget.value)
                                        }
                                    />

                                    <TextInput
                                        label="Data e hora de encerramento"
                                        type="datetime-local"
                                        value={configuracao.dataFim}
                                        onChange={(evento) =>
                                            atualizarCampo('dataFim', evento.currentTarget.value)
                                        }
                                    />
                                </SimpleGrid>

                                <Divider />

                                {OPCOES_EXIBICAO.map(([campo, rotulo]) => (
                                    <Checkbox
                                        key={campo}
                                        label={rotulo}
                                        checked={configuracao[campo]}
                                        onChange={(evento) =>
                                            atualizarCampo(campo, evento.currentTarget.checked)
                                        }
                                    />
                                ))}

                                <Divider />

                                <Checkbox
                                    label="Mostrar QR code para compartilhar"
                                    checked={exibirQrCode}
                                    onChange={(evento) =>
                                        setExibirQrCode(evento.currentTarget.checked)
                                    }
                                />
                            </Stack>

                            {exibirQrCode && (
                                <aside
                                    className={classes.qr}
                                    aria-label="QR code da avaliação"
                                >
                                    <Text fw={700}>
                                        Escaneie para abrir a prova
                                    </Text>

                                    <QRCodeSVG
                                        value={link}
                                        size={320}
                                        level="M"
                                        marginSize={4}
                                        title={`Link da avaliação: ${avaliacao.nome}`}
                                        role="img"
                                        className={classes.imagemQr}
                                    />

                                    <Text size="sm" c="dimmed">
                                        Aponte a câmera do celular para acessar esta avaliação.
                                    </Text>
                                </aside>
                            )}

                            <Stack gap="md" className={classes.link}>
                                <Divider />

                                <TextInput label="Link da prova" value={link} readOnly />

                                <Group>
                                    <Button type="button" variant="light" onClick={copiarLink} >
                                        Copiar link
                                    </Button>
                                </Group>

                                {mensagemLink && (
                                    <Text size="sm" role="status">
                                        {mensagemLink}
                                    </Text>
                                )}
                            </Stack>
                        </div>
                        {erro && (
                            <Alert color="red" title="Erro ao salvar" role="alert">
                                {erro}
                            </Alert>
                        )}

                        <Group justify="flex-end">
                            <Button
                                type="button"
                                variant="default"
                                onClick={fecharModal}
                            >
                                Cancelar
                            </Button>

                            <Button
                                type="submit"
                                color="green"
                                loading={salvando}
                            >
                                Salvar configurações
                            </Button>
                        </Group>
                    </Stack>
                </fieldset>
            </form >
        </Modal >
    );
}