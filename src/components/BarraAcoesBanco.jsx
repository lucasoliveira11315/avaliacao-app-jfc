import { Box, Stack, Title } from '@mantine/core';
import BotoesAcoesBanco from './BotoesAcoesBanco';

export default function BarraAcoesBanco({
  filtroAtual,
  acoes,
  bloqueado
}) {
  return (
    <Stack gap="md" mb="md">
      <Title order={2} size="h3" style={{ overflowWrap: 'anywhere' }}>
        {filtroAtual.nome}
      </Title>

      <Box visibleFrom="md">
        <BotoesAcoesBanco acoes={acoes} bloqueado={bloqueado} />
      </Box>
    </Stack>
  );
}