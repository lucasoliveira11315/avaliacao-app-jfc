import { memo, useState } from 'react';
import {
  Alert, Badge, Button, Checkbox, Group, Paper, Stack, Text
} from '@mantine/core';

function CardQuestao({
  questao,
  numero,
  selecionada,
  onSelecionar,
  onEditar,
  onExcluir
}) {
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState('');
  const discursiva = questao.tipo === 'discursiva';

  const excluir = async () => {
    if (excluindo) return;

    setErro('');
    setExcluindo(true);

    try {
      await onExcluir(questao.id);
    } catch (falha) {
      console.error('Erro ao excluir questão:', falha);
      setErro('Não foi possível excluir a questão. Tente novamente.');
    } finally {
      setExcluindo(false);
    }
  };

  return (
    <Paper
      component="article"
      aria-label={`Questão ${numero}`}
      withBorder
      p="lg"
      radius="md"
      bg={selecionada ? 'indigo.0' : 'gray.0'}
      style={{
        borderColor: selecionada
          ? 'var(--mantine-color-indigo-6)'
          : undefined
      }}
    >
      <Stack gap="md">
        <Group justify="space-between">
          <Group gap="sm">
            <Checkbox
              label={`Questão ${numero}`}
              checked={selecionada}
              onChange={() => onSelecionar(questao.id)}
              disabled={excluindo}
            />

            <Badge
              color={discursiva ? 'yellow' : 'indigo'}
              variant="light"
            >
              {discursiva ? 'Discursiva' : 'Múltipla escolha'}
            </Badge>
          </Group>

          <Group gap="xs">
            <Button
              variant="light"
              size="xs"
              onClick={() => onEditar(questao)}
              disabled={excluindo}
            >
              Editar
            </Button>

            <Button
              color="red"
              variant="light"
              size="xs"
              onClick={excluir}
              loading={excluindo}
            >
              Excluir
            </Button>
          </Group>
        </Group>

        {erro && (
          <Alert color="red" role="alert">
            {erro}
          </Alert>
        )}

        <div
          className="quill-content"
          dangerouslySetInnerHTML={{
            __html: questao.enunciado || ''
          }}
        />

        {discursiva ? (
          <Paper withBorder p="sm" radius="sm" bg="yellow.0">
            <Text size="sm" fw={700} mb="xs">
              Espelho de resposta
            </Text>

            <Text size="sm">
              {questao.espelhoResposta || 'Nenhum critério especificado.'}
            </Text>
          </Paper>
        ) : (
          <Stack gap="xs">
            {Object.entries(questao.opcoes || {})
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([letra, texto]) => {
                const correta = questao.respostaCorreta === letra;

                return (
                  <Paper
                    key={letra}
                    withBorder
                    p="sm"
                    radius="sm"
                    bg={correta ? 'green.0' : 'white'}
                    style={{
                      borderColor: correta
                        ? 'var(--mantine-color-green-4)'
                        : undefined
                    }}
                  >
                    <Group
                      wrap="nowrap"
                      align="flex-start"
                      gap="sm"
                    >
                      <Text component="span" fw={700}>
                        {letra})
                      </Text>

                      <div
                        className="quill-content opcao-conteudo"
                        style={{ flex: 1, minWidth: 0 }}
                        dangerouslySetInnerHTML={{
                          __html: texto || ''
                        }}
                      />

                      {correta && (
                        <Badge color="green" size="xs">
                          Correta
                        </Badge>
                      )}
                    </Group>
                  </Paper>
                );
              })}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

export default memo(CardQuestao);