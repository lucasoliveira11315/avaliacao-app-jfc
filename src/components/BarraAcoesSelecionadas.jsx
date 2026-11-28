import { Group, Paper, Text } from '@mantine/core';
import BotoesAcoesBanco from './BotoesAcoesBanco';

export default function BarraAcoesSelecionadas({
  quantidade,
  acoes,
  bloqueado
}) {
  if (quantidade === 0) return null;

  return (
    <Paper visibleFrom="md" withBorder p="sm" radius="md" my="md">
      <Group gap="md" wrap="nowrap">
        <Text size="sm">
          {quantidade} selecionada{quantidade === 1 ? '' : 's'}
        </Text>

        <BotoesAcoesBanco acoes={acoes} bloqueado={bloqueado} />
      </Group>
    </Paper>
  );
}