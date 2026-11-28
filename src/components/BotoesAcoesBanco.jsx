import { Button, Group } from '@mantine/core';

export default function BotoesAcoesBanco({ acoes, bloqueado = false }) {
  return (
    <Group gap="xs" wrap="nowrap">
      {acoes.map((acao) => (
        <Button
          key={acao.id}
          h={40}
          color={acao.cor || 'indigo'}
          variant={acao.variante || 'light'}
          disabled={bloqueado || acao.desabilitada}
          loading={acao.carregando}
          onClick={acao.executar}
        >
          {acao.curto || acao.rotulo}
        </Button>
      ))}
    </Group>
  );
}