import { useState } from 'react';
import { useMediaQuery } from '@mantine/hooks';
import {
  Box, Button, Divider, Drawer, NavLink, Paper, Stack, Text, TextInput
} from '@mantine/core';
import { IconFolders } from '@tabler/icons-react';

const filtrosGlobais = [
  { tipo: 'todas', nome: 'Todas as questões' },
  { tipo: 'avulsas', nome: 'Questões avulsas' }
];

export default function BarraLateralBanco({
  avaliacoes,
  filtroAtual,
  onSelecionar,
  bloqueada = false
}) {
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState(false);
  const desktop = useMediaQuery('(min-width: 62em)');

  const avaliacoesFiltradas = avaliacoes.filter((avaliacao) =>
    avaliacao.nome.toLowerCase().includes(busca.toLowerCase())
  );

  const selecionar = (tipo, avaliacao) => {
    if (bloqueada) return;

    setAberta(false);
    return onSelecionar(tipo, avaliacao);
  };

  const conteudo = (
    <Stack gap="sm">
      <Text component="h2" size="sm" fw={600} c="dimmed" m={0}>
        Filtros globais
      </Text>

      {filtrosGlobais.map((filtro) => (
        <NavLink
          key={filtro.tipo}
          component="button"
          type="button"
          label={filtro.nome}
          active={filtroAtual?.tipo === filtro.tipo}
          aria-current={
            filtroAtual?.tipo === filtro.tipo ? 'page' : undefined
          }
          color="indigo"
          disabled={bloqueada}
          onClick={() => selecionar(filtro.tipo)}
        />
      ))}

      <Divider my="xs" />

      <Text component="h2" size="sm" fw={600} c="dimmed" m={0}>
        Por avaliação
      </Text>

      <TextInput
        label="Buscar avaliação"
        placeholder="Digite o nome..."
        value={busca}
        onChange={(evento) => setBusca(evento.currentTarget.value)}
        disabled={bloqueada}
      />

      {avaliacoesFiltradas.map((avaliacao) => (
        <NavLink
          key={avaliacao.id}
          component="button"
          type="button"
          label={avaliacao.nome}
          active={
            filtroAtual?.tipo === 'avaliacao' &&
            filtroAtual.id === avaliacao.id
          }
          aria-current={
            filtroAtual?.tipo === 'avaliacao' &&
            filtroAtual.id === avaliacao.id
              ? 'page'
              : undefined
          }
          color="indigo"
          disabled={bloqueada}
          onClick={() => selecionar('avaliacao', avaliacao)}
        />
      ))}

      {avaliacoesFiltradas.length === 0 && (
        <Text size="sm" c="dimmed">
          {avaliacoes.length === 0
            ? 'Nenhuma avaliação disponível.'
            : 'Nenhuma avaliação encontrada.'}
        </Text>
      )}
    </Stack>
  );

  return (
    <>
      <Paper
        component="aside"
        aria-label="Filtros do banco de questões"
        visibleFrom="md"
        withBorder
        p="md"
        radius="md"
        bg="gray.0"
      >
        {conteudo}
      </Paper>

      <Box hiddenFrom="md">
        <Button
          fullWidth
          h={44}
          variant="default"
          leftSection={<IconFolders size={18} />}
          disabled={bloqueada}
          onClick={() => setAberta(true)}
        >
          Pastas e avaliações
        </Button>

        <Drawer
          opened={aberta && !desktop}
          onClose={() => setAberta(false)}
          onExitTransitionEnd={() => setAberta(false)}
          title="Pastas e avaliações"
          size="min(360px, 100vw)"
          keepMounted
        >
          {conteudo}
        </Drawer>
      </Box>
    </>
  );
}