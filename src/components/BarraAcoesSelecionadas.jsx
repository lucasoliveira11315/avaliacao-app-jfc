import { Button, Group, Text } from '@mantine/core';

export default function BarraAcoesSelecionadas({
  quantidade,
  processandoLote,
  criandoAvaliacao,
  excluindoSelecionadas,
  onEnviar,
  onCriarAvaliacao,
  onExcluir
}) {
  if (quantidade === 0) return null;

  return (
    <Group gap="sm" wrap="wrap" my="md">
      <Text size="sm" fw={500}>
        {quantidade} {quantidade === 1
          ? 'questão selecionada'
          : 'questões selecionadas'}
      </Text>

      <Button
        color="cyan"
        disabled={processandoLote}
        onClick={onEnviar}
      >
        📥 Enviar para Avaliação Existente
      </Button>

      <Button
        color="indigo"
        disabled={processandoLote}
        loading={criandoAvaliacao}
        aria-busy={criandoAvaliacao}
        onClick={onCriarAvaliacao}
      >
        {criandoAvaliacao
          ? 'Criando avaliação...'
          : '📑 Criar Avaliação com Selecionadas'}
      </Button>

      <Button
        color="red"
        disabled={processandoLote}
        loading={excluindoSelecionadas}
        aria-busy={excluindoSelecionadas}
        onClick={onExcluir}
      >
        {excluindoSelecionadas
          ? 'Excluindo questões...'
          : '🗑️ Excluir Selecionadas'}
      </Button>
    </Group>
  );
}