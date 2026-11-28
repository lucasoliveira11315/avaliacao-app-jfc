import { Button, Group, Menu, Stack, Title } from '@mantine/core';
import {
  IconChartBar, IconChevronDown, IconDownload,
  IconPlus, IconSettings, IconTrash
} from '@tabler/icons-react';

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
  return (
    <Stack gap="md" mb="md">
      <Title order={2} size="h3" style={{ overflowWrap: 'anywhere' }}>
        {filtroAtual.nome}
      </Title>

      <Group gap="xs" wrap="nowrap">
        <Button
          h={44}
          leftSection={<IconPlus size={18} />}
          disabled={exibindoFormNova}
          onClick={onNovaQuestao}
        >
          Nova questão
        </Button>

        {filtroAtual.tipo === 'avaliacao' && (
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
                rightSection={<IconChevronDown size={16} />}
                disabled={processandoLote}
                loading={excluindoAvaliacao}
                aria-busy={excluindoAvaliacao}
              >
                Mais
              </Button>
            </Menu.Target>

            <Menu.Dropdown>
              <Menu.Item
                leftSection={<IconChartBar size={16} />}
                onClick={onVerResultados}
              >
                Resultados
              </Menu.Item>

              <Menu.Item
                leftSection={<IconDownload size={16} />}
                onClick={onImportar}
              >
                Importar questões
              </Menu.Item>

              <Menu.Item
                leftSection={<IconSettings size={16} />}
                onClick={onCompartilhar}
              >
                Configurações e link
              </Menu.Item>

              <Menu.Divider />

              <Menu.Item
                color="red"
                disabled={processandoLote}
                leftSection={<IconTrash size={16} />}
                onClick={onExcluirAvaliacao}
              >
                Excluir avaliação
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        )}
      </Group>
    </Stack>
  );
}