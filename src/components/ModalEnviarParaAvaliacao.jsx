import { useState } from 'react';
import {
  Alert, Button, Group, Modal, NativeSelect, Stack, Text
} from '@mantine/core';
import classes from './ModaisBanco.module.css';

export default function ModalEnviarParaAvaliacao({
  avaliacoesDestino,
  quantidadeSelecionada,
  onEnviar,
  onFechar
}) {
  const [avaliacaoDestinoId, setAvaliacaoDestinoId] = useState(
    () => avaliacoesDestino[0]?.id || ''
  );
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  const destinoValido = avaliacoesDestino.some(
    (avaliacao) => avaliacao.id === avaliacaoDestinoId
  );

  const fechar = () => {
    if (!enviando) onFechar();
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    if (enviando) return;

    if (!destinoValido || quantidadeSelecionada === 0) {
      setErro('Selecione questões e uma avaliação de destino válida.');
      return;
    }

    setErro('');
    setEnviando(true);

    try {
      await onEnviar(avaliacaoDestinoId);
      onFechar();
    } catch (falha) {
      console.error('Erro ao enviar questões:', falha);
      setErro(
        'Não foi possível copiar. O destino e a seleção foram preservados.'
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal
      opened
      onClose={fechar}
      title="Enviar para avaliação existente"
      centered
      withCloseButton={!enviando}
      closeOnEscape={!enviando}
      closeOnClickOutside={false}
      classNames={{
        body: classes.corpo,
        title: classes.titulo,
        close: classes.fechar
      }}
      closeButtonProps={{ 'aria-label': 'Fechar janela' }}
    >
      <form onSubmit={enviar}>
        <fieldset
          disabled={enviando}
          style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
        >
          <Stack gap="md">
            <Text size="sm">
              Serão criadas cópias independentes de {quantidadeSelecionada}
              {' '}questão(ões) na avaliação escolhida.
            </Text>

            <NativeSelect
              label="Avaliação de destino"
              value={avaliacaoDestinoId}
              onChange={(evento) =>
                setAvaliacaoDestinoId(evento.currentTarget.value)
              }
              data={avaliacoesDestino.map((avaliacao) => ({
                value: avaliacao.id,
                label: avaliacao.nome
              }))}
              required
            />

            {erro && (
              <Alert color="red" role="alert">
                {erro}
              </Alert>
            )}

            <Group justify="flex-end" className={classes.acoes}>
              <Button
                type="button"
                variant="default"
                onClick={fechar}
              >
                Cancelar
              </Button>

              <Button
                type="submit"
                loading={enviando}
                disabled={!destinoValido || quantidadeSelecionada === 0}
              >
                Confirmar cópia
              </Button>
            </Group>
          </Stack>
        </fieldset>
      </form>
    </Modal>
  );
}