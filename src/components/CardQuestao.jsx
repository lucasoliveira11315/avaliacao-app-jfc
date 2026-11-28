import { memo, useState } from 'react';
import {
    Alert, Badge, Button, Checkbox, Paper, Stack, Text, VisuallyHidden
} from '@mantine/core';
import classes from './CardQuestao.module.css';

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
      className={classes.cartao}
      radius="md"
      bg={selecionada ? 'indigo.0' : 'gray.0'}
      style={{
        borderColor: selecionada
          ? 'var(--mantine-color-indigo-6)'
          : undefined
      }}
    >
      <Stack gap="md">
        <div className={classes.cabecalho}>
          <div className={classes.identificacao}>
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
          </div>

          <div className={classes.acoes}>
            <Button
              type="button"
              aria-label={`Editar questão ${numero}`}
              variant="light"
              size="xs"
              onClick={() => onEditar(questao)}
              disabled={excluindo}
            >
              Editar
            </Button>

            <Button
              type="button"
              aria-label={`Excluir questão ${numero}`}
              color="red"
              variant="light"
              size="xs"
              onClick={excluir}
              loading={excluindo}
            >
              Excluir
            </Button>
          </div>
        </div>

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

            <Text size="sm" className={classes.espelho}>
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
                    <div className={classes.alternativa}>
                      <Text component="span" fw={700}>
                        {letra})
                      </Text>

                      <div
                        className="quill-content opcao-conteudo"
                        dangerouslySetInnerHTML={{
                          __html: texto || ''
                        }}
                      />

                      {correta && (
                        <VisuallyHidden>Alternativa correta</VisuallyHidden>
                      )}
                    </div>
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