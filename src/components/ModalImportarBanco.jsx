import { useEffect, useState } from 'react';
import {
  Alert, Badge, Button, Checkbox, Group, Modal, NativeSelect,
  Paper, SimpleGrid, Stack, Text, TextInput
} from '@mantine/core';
import classes from './ModaisBanco.module.css';

export default function ModalImportarBanco({
  avaliacao,
  avaliacoes,
  questoesAtuais,
  onCarregar,
  onImportar,
  onFechar
}) {
  const [questoesBanco, setQuestoesBanco] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState('');
  const [filtroOrigem, setFiltroOrigem] = useState('todas');
  const [selecionadas, setSelecionadas] = useState([]);
  const [importando, setImportando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const lista = await onCarregar(avaliacao.id);
        if (ativo) setQuestoesBanco(lista);
      } catch (falha) {
        console.error('Erro ao carregar banco:', falha);
        if (ativo) {
          setErro(
            'Não foi possível carregar as questões. Feche e tente novamente.'
          );
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregar();
    return () => { ativo = false; };
  }, [avaliacao.id, onCarregar]);

  const origensExistentes = new Set(
    questoesAtuais.map((q) => q.questaoOrigemId)
  );

  const enunciadosExistentes = new Set(
    questoesAtuais.map((q) => (q.enunciado || '').trim())
  );

  const idsSelecionados = new Set(selecionadas);

  const jaEstaNaAvaliacao = (q) =>
    origensExistentes.has(q.id) ||
    enunciadosExistentes.has((q.enunciado || '').trim());

  const termo = busca.toLowerCase();

  const questoesFiltradas = questoesBanco.filter((q) => {
    if (!(q.enunciado || '').toLowerCase().includes(termo)) return false;
    if (filtroOrigem === 'avulsas') return !q.avaliacaoId;
    return filtroOrigem === 'todas' || q.avaliacaoId === filtroOrigem;
  });

  const alternarSelecao = (id) => {
    if (importando) return;

    setSelecionadas((atuais) =>
      atuais.includes(id)
        ? atuais.filter((item) => item !== id)
        : [...atuais, id]
    );
  };

  const fechar = () => {
    if (!importando) onFechar();
  };

  const importar = async () => {
    if (carregando || importando) return;

    const escolhidas = questoesBanco.filter(
      (q) => idsSelecionados.has(q.id) && !jaEstaNaAvaliacao(q)
    );

    if (!escolhidas.length) {
      setErro('Selecione pelo menos uma questão disponível.');
      return;
    }

    setErro('');
    setImportando(true);

    try {
      await onImportar(avaliacao, escolhidas);
      onFechar();
    } catch (falha) {
      console.error('Erro ao importar questões:', falha);
      setErro(
        'Não foi possível copiar as questões. Sua seleção foi preservada.'
      );
    } finally {
      setImportando(false);
    }
  };

  return (
    <Modal
      opened
      onClose={fechar}
      title={`Importar questões para "${avaliacao.nome}"`}
      size="xl"
      centered
      withCloseButton={!importando}
      closeOnEscape={!importando}
      closeOnClickOutside={false}
      classNames={{
        content: classes.janelaImportacao,
        header: classes.cabecalhoImportacao,
        body: `${classes.corpo} ${classes.corpoImportacao}`,
        title: classes.titulo,
        close: `${classes.fechar} ${classes.fecharImportacao}`
      }}
      closeButtonProps={{
        'aria-label': 'Fechar importação',
        title: 'Fechar sem importar',
        disabled: importando
      }}
    >
      <Stack gap="md" className={classes.estruturaImportacao}>
        <SimpleGrid
          cols={{ base: 1, xs: 2 }}
          spacing="xs"
          className={classes.filtrosImportacao}
        >
          <TextInput
            label="Buscar no enunciado"
            placeholder="Digite uma palavra..."
            value={busca}
            onChange={(evento) => setBusca(evento.currentTarget.value)}
            disabled={carregando || importando}
          />

          <NativeSelect
            label="Origem das questões"
            value={filtroOrigem}
            onChange={(evento) => setFiltroOrigem(evento.currentTarget.value)}
            disabled={carregando || importando}
            data={[
              { value: 'todas', label: 'Todas do banco' },
              { value: 'avulsas', label: 'Apenas avulsas' },
              ...avaliacoes
                .filter((av) => av.id !== avaliacao.id)
                .map((av) => ({ value: av.id, label: av.nome }))
            ]}
          />
        </SimpleGrid>
        {erro && (
          <Alert color="red" role="alert">
            {erro}
          </Alert>
        )}


        <div
          className={classes.rolagemImportacao}
          role="region"
          aria-label="Questões disponíveis para importar"
          tabIndex={0}
        >
          <Stack gap="sm">
            {carregando ? (
              <Text ta="center" role="status">
                Carregando questões do banco...
              </Text>
            ) : questoesFiltradas.length === 0 ? (
              <Text ta="center" c="dimmed">
                Nenhuma questão encontrada com este filtro.
              </Text>
            ) : (
              <Stack gap="sm">
                {questoesFiltradas.map((q, indice) => {
                  const jaAdicionada = jaEstaNaAvaliacao(q);
                  const selecionada = idsSelecionados.has(q.id);
                  const bloqueada = jaAdicionada || importando;

                  return (
                    <Paper
                      key={q.id}
                      withBorder
                      p="md"
                      radius="md"
                      bg={selecionada ? 'indigo.0' : undefined}
                      style={{
                        cursor: bloqueada ? 'default' : 'pointer',
                        opacity: jaAdicionada ? 0.65 : 1
                      }}
                      onClick={() => {
                        if (!bloqueada) alternarSelecao(q.id);
                      }}
                    >
                      <Group gap="sm" mb="sm">
                        <Checkbox
                          aria-label={`Selecionar questão ${indice + 1}`}
                          checked={selecionada}
                          disabled={bloqueada}
                          onClick={(evento) => evento.stopPropagation()}
                          onChange={() => alternarSelecao(q.id)}
                        />

                        <Badge
                          color={q.tipo === 'discursiva' ? 'yellow' : 'indigo'}
                        >
                          {q.tipo === 'discursiva'
                            ? 'Discursiva'
                            : 'Múltipla escolha'}
                        </Badge>

                        <Text size="xs" c="dimmed" className={classes.origem}>
                          {q.avaliacaoNome || 'Avulsa'}
                        </Text>

                        {jaAdicionada && (
                          <Text size="xs" c="green">
                            Já está nesta avaliação
                          </Text>
                        )}
                      </Group>

                      <div
                        className="quill-content"
                        dangerouslySetInnerHTML={{
                          __html: q.enunciado || ''
                        }}
                      />
                    </Paper>
                  );
                })}
              </Stack>
            )}
          </Stack>
        </div>

        <Group
          justify="space-between"
          className={`${classes.rodape} ${classes.rodapeImportacao}`}
        >
          <Text size="sm" role="status">
            {selecionadas.length} questão(ões) selecionada(s)
          </Text>

          <Group className={classes.acoes}>
            <Button
              variant="default"
              onClick={fechar}
              disabled={importando}
            >
              Cancelar
            </Button>

            <Button
              onClick={importar}
              loading={importando}
              disabled={carregando || selecionadas.length === 0}
            >
              Copiar para avaliação
            </Button>
          </Group>
        </Group>
      </Stack >
    </Modal >
  );
}