import { useState } from 'react';
import {
  Divider, NavLink, Paper, Stack, Text, TextInput
} from '@mantine/core';

const filtrosGlobais = [
  { tipo: 'todas', nome: '🌐 Todas as Questões' },
  { tipo: 'avulsas', nome: '📌 Questões Avulsas' }
];

export default function BarraLateralBanco({
  avaliacoes,
  filtroAtual,
  onSelecionar,
  bloqueada = false
}) {
  const [busca, setBusca] = useState('');

  const avaliacoesFiltradas = avaliacoes.filter((avaliacao) =>
    avaliacao.nome.toLowerCase().includes(busca.toLowerCase())
  );

  return (
    <Paper
      component="aside"
      aria-label="Filtros do banco de questões"
      withBorder
      p="md"
      radius="md"
      bg="gray.0"
      w={300}
    >
      <Stack gap="sm">
        <Text component="h2" size="sm" fw={600} c="dimmed" m={0}>
          Filtros Globais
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
            onClick={() => onSelecionar(filtro.tipo)}
          />
        ))}

        <Divider my="xs" />

        <Text component="h2" size="sm" fw={600} c="dimmed" m={0}>
          Por Avaliação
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
            onClick={() => onSelecionar('avaliacao', avaliacao)}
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
    </Paper>
  );
}