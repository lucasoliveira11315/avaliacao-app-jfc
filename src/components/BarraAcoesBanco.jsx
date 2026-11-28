import { Button, Group, Stack, Title } from '@mantine/core';

export default function BarraAcoesBanco({
  filtroAtual,
  exibindoFormNova,
  processandoLote,
  excluindoAvaliacao,
  onCompartilhar,
  onVerResultados,
  onNovaQuestao,
  onImportar,
  onExcluirAvaliacao
}) {
  const ehAvaliacao = filtroAtual.tipo === 'avaliacao';

  return (
    <Stack gap="md" mb="md">
      <Title order={2} style={{ wordBreak: 'break-word' }}>
        {filtroAtual.nome}
      </Title>

      <Group gap="xs" wrap="wrap">
        {ehAvaliacao && (
          <>
            <Button
              size="xs"
              variant="light"
              color="indigo"
              onClick={onCompartilhar}
            >
              ⚙️ Configurações / Link
            </Button>

            <Button
              size="xs"
              variant="light"
              color="green"
              onClick={onVerResultados}
            >
              📊 Ver Resultados / Provas
            </Button>
          </>
        )}

        <Button
          size="xs"
          color="teal"
          disabled={exibindoFormNova}
          onClick={onNovaQuestao}
        >
          ➕ Nova Questão Manual
        </Button>

        {ehAvaliacao && (
          <>
            <Button
              size="xs"
              variant="light"
              color="indigo"
              onClick={onImportar}
            >
              📥 Importar do Banco
            </Button>

            <Button
              size="xs"
              variant="light"
              color="red"
              disabled={processandoLote}
              loading={excluindoAvaliacao}
              aria-busy={excluindoAvaliacao}
              onClick={onExcluirAvaliacao}
            >
              {excluindoAvaliacao
                ? 'Excluindo avaliação...'
                : '🗑️ Excluir Avaliação'}
            </Button>
          </>
        )}
      </Group>
    </Stack>
  );
}