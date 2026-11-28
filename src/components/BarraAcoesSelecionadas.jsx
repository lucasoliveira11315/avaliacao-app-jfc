import { Button, Group, Menu, Paper, Text } from '@mantine/core';
import {
  IconChevronDown, IconCopy, IconSend, IconTrash
} from '@tabler/icons-react';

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
    <Paper withBorder p="sm" radius="md" my="md" bg="indigo.0">
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Text size="sm" fw={500} style={{ minWidth: 0 }}>
          {quantidade} {quantidade === 1 ? 'selecionada' : 'selecionadas'}
        </Text>

        <Menu
          width={230}
          position="bottom-end"
          shadow="md"
          withinPortal={false}
        >
          <Menu.Target>
            <Button
              h={44}
              variant="default"
              disabled={processandoLote}
              loading={criandoAvaliacao || excluindoSelecionadas}
              aria-busy={criandoAvaliacao || excluindoSelecionadas}
              rightSection={<IconChevronDown size={16} />}
            >
              {criandoAvaliacao
                ? 'Criando...'
                : excluindoSelecionadas ? 'Excluindo...' : 'Ações'}
            </Button>
          </Menu.Target>

          <Menu.Dropdown>
            <Menu.Item
              disabled={processandoLote}
              leftSection={<IconSend size={16} />}
              onClick={onEnviar}
            >
              Enviar para avaliação
            </Menu.Item>

            <Menu.Item
              disabled={processandoLote}
              leftSection={<IconCopy size={16} />}
              onClick={onCriarAvaliacao}
            >
              Criar avaliação
            </Menu.Item>

            <Menu.Divider />

            <Menu.Item
              disabled={processandoLote}
              color="red"
              leftSection={<IconTrash size={16} />}
              onClick={onExcluir}
            >
              Excluir selecionadas
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>
    </Paper>
  );
}