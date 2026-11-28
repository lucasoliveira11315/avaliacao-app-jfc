import { useRef, useState } from 'react';
import { useMediaQuery } from '@mantine/hooks';
import {
  ActionIcon, Button, Group, Indicator, Modal, Portal, Stack
} from '@mantine/core';
import { IconChecks, IconPlus, IconX } from '@tabler/icons-react';
import classes from './AcoesFlutuantesBanco.module.css';

export default function AcoesFlutuantesBanco({
  acoesGerais,
  acoesSelecionadas,
  quantidade,
  bloqueado = false,
  suspenso = false
}) {
  const [menu, setMenu] = useState({ tipo: null, aberto: false });
  const pendente = useRef(null);
  const desktop = useMediaQuery('(min-width: 62em)');

  const aberto = menu.aberto && !desktop && !suspenso &&
    (menu.tipo !== 'selecionadas' || quantidade > 0);

  const acoes = menu.tipo === 'selecionadas'
    ? acoesSelecionadas
    : acoesGerais;

  const fechar = () =>
    setMenu((atual) => ({ ...atual, aberto: false }));

  const executar = (acao) => {
    if (bloqueado || acao.desabilitada) return;

    pendente.current = acao.executar;
    fechar();
  };

  const concluirFechamento = () => {
    setMenu({ tipo: null, aberto: false });

    const acao = pendente.current;
    pendente.current = null;
    acao?.();
  };

  return (
    <>
      <Portal>
        <div className={classes.flutuantes} hidden={suspenso}>
          {quantidade > 0 && (
            <Indicator label={quantidade} size={24} color="indigo">
              <ActionIcon
                size={60}
                radius="xl"
                variant="light"
                disabled={bloqueado}
                loading={acoesSelecionadas.some((acao) => acao.carregando)}
                aria-label={`Ações de ${quantidade} questões selecionadas`}
                aria-haspopup="dialog"
                aria-expanded={aberto && menu.tipo === 'selecionadas'}
                onClick={() =>
                  setMenu({ tipo: 'selecionadas', aberto: true })
                }
              >
                <IconChecks size={28} />
              </ActionIcon>
            </Indicator>
          )}

          <ActionIcon
            size={60}
            radius="xl"
            disabled={bloqueado}
            loading={acoesGerais.some((acao) => acao.carregando)}
            aria-label="Ações gerais"
            aria-haspopup="dialog"
            aria-expanded={aberto && menu.tipo === 'gerais'}
            onClick={() => setMenu({ tipo: 'gerais', aberto: true })}
          >
            <IconPlus size={30} />
          </ActionIcon>
        </div>
      </Portal>

      <Modal
        opened={aberto}
        onClose={fechar}
        onExitTransitionEnd={concluirFechamento}
        title={menu.tipo === 'selecionadas'
          ? `Ações de ${quantidade} selecionadas`
          : 'Ações gerais'}
        withCloseButton={false}
        yOffset={0}
        xOffset={0}
        padding={0}
        overlayProps={{ backgroundOpacity: 0.55 }}
        classNames={{
          inner: classes.interno,
          content: classes.conteudo,
          header: classes.cabecalho,
          body: classes.corpo
        }}
      >
        <Stack gap="xs">
          {acoes.map((acao) => {
            const Icone = acao.icone;

            return (
              <Button
                key={acao.id}
                fullWidth
                radius="xl"
                color={acao.cor || 'indigo'}
                disabled={bloqueado || acao.desabilitada}
                loading={acao.carregando}
                leftSection={<Icone size={22} />}
                classNames={{
                  root: classes.acao,
                  label: classes.rotulo
                }}
                onClick={() => executar(acao)}
              >
                {acao.rotulo}
              </Button>
            );
          })}

          <Group justify="flex-end">
            <ActionIcon
              size={60}
              radius="xl"
              aria-label="Fechar ações"
              onClick={fechar}
            >
              <IconX size={28} />
            </ActionIcon>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}