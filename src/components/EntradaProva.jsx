import {
  Alert, Badge, Button, NativeSelect, Paper,
  Stack, Text, TextInput, Title
} from '@mantine/core';
import {
  IconBrandGoogle, IconClock, IconMaximize
} from '@tabler/icons-react';
import classes from './EntradaProva.module.css';

const estilosBotao = {
  root: classes.botao,
  label: classes.rotuloBotao
};

export default function EntradaProva({
  avaliacao,
  turmas,
  turmaSelecionada,
  onTurmaChange,
  alunoNome,
  onNomeChange,
  modoAcessoLogin,
  usuarioLogado,
  onLogin,
  onTrocarConta,
  onSubmit
}) {
  return (
    <main className={classes.pagina}>
      <Paper
        component="section"
        aria-labelledby="titulo-prova"
        className={classes.painel}
        withBorder
        radius="lg"
        shadow="xs"
      >
        <Stack gap="lg">
          <header>
            <Badge
              variant="light"
              color={modoAcessoLogin ? 'violet' : 'teal'}
            >
              {modoAcessoLogin ? 'Acesso com Google' : 'Acesso livre'}
            </Badge>

            <Title
              id="titulo-prova"
              order={1}
              fz="clamp(1.5rem, 3vw, 2rem)"
              mt="sm"
            >
              {avaliacao.nome}
            </Title>

            <Text c="dimmed" mt="xs">
              Identifique-se para começar a avaliação.
            </Text>
          </header>

          <form onSubmit={onSubmit}>
            <Stack gap="md">
              {turmas.length > 0 ? (
                <NativeSelect
                  label="Sua turma"
                  required
                  value={turmaSelecionada}
                  onChange={(event) =>
                    onTurmaChange(event.currentTarget.value)
                  }
                  classNames={{ input: classes.campo }}
                >
                  <option value="">Selecione sua turma</option>

                  {turmas.map((turma) => (
                    <option key={turma.id} value={turma.nome}>
                      {turma.nome}
                    </option>
                  ))}
                </NativeSelect>
              ) : (
                <TextInput
                  label="Sua turma"
                  placeholder="Ex.: 3º Ano A"
                  required
                  value={turmaSelecionada}
                  onChange={(event) =>
                    onTurmaChange(event.currentTarget.value)
                  }
                  classNames={{ input: classes.campo }}
                />
              )}

              {modoAcessoLogin ? (
                usuarioLogado ? (
                  <Paper withBorder radius="md" p="md" bg="gray.0">
                    <Stack gap="xs">
                      <Text size="sm" c="teal" fw={600}>
                        Conta Google conectada
                      </Text>

                      <Text fw={600}>
                        {usuarioLogado.displayName || usuarioLogado.email}
                      </Text>

                      {usuarioLogado.displayName && usuarioLogado.email && (
                        <Text size="sm" c="dimmed">
                          {usuarioLogado.email}
                        </Text>
                      )}

                      <Button
                        type="button"
                        variant="subtle"
                        color="red"
                        onClick={onTrocarConta}
                        classNames={estilosBotao}
                      >
                        Trocar conta
                      </Button>
                    </Stack>
                  </Paper>
                ) : (
                  <Button
                    type="button"
                    variant="default"
                    leftSection={
                      <IconBrandGoogle size={18} aria-hidden="true" />
                    }
                    onClick={onLogin}
                    classNames={estilosBotao}
                    fullWidth
                  >
                    Entrar com Google
                  </Button>
                )
              ) : (
                <TextInput
                  label="Nome completo"
                  placeholder="Digite seu nome completo"
                  autoComplete="name"
                  required
                  value={alunoNome}
                  onChange={(event) =>
                    onNomeChange(event.currentTarget.value)
                  }
                  classNames={{ input: classes.campo }}
                />
              )}

              {avaliacao.tempoLimite > 0 && (
                <Alert
                  color="blue"
                  icon={<IconClock size={18} />}
                  title="Tempo de prova"
                >
                  Você terá <strong>{avaliacao.tempoLimite} minutos</strong>{' '}
                  após iniciar.
                </Alert>
              )}

              <Alert
                color="yellow"
                icon={<IconMaximize size={18} />}
                title="Antes de começar"
              >
                A realização da prova exige tela cheia. Evite trocar de aba
                ou sair dessa tela durante a avaliação.
              </Alert>

              <Button
                type="submit"
                disabled={modoAcessoLogin && !usuarioLogado}
                classNames={estilosBotao}
                fullWidth
              >
                Entrar em tela cheia e iniciar
              </Button>
            </Stack>
          </form>
        </Stack>
      </Paper>
    </main>
  );
}