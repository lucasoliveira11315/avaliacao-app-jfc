import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  MultiSelect,
  Paper,
  Stack,
  Switch,
  Text
} from '@mantine/core';
import {
  collection,
  getDoc,
  getDocs,
  query,
  where
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  configuracaoConvidadosRef,
  limparDadosConvidados,
  salvarConfiguracaoConvidados
} from '../services/convidadosService';

export default function ConfiguracaoConvidados({ usuario }) {
  const [avaliacoes, setAvaliacoes] = useState([]);
  const [selecionadas, setSelecionadas] = useState([]);
  const [habilitado, setHabilitado] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const [lista, configuracao] = await Promise.all([
          getDocs(query(
            collection(db, 'avaliacoes'),
            where('professorId', '==', usuario.uid)
          )),
          getDoc(configuracaoConvidadosRef)
        ]);

        if (!ativo) return;

        const opcoes = lista.docs.map((documento) => ({
          value: documento.id,
          label: documento.data().nome || 'Sem nome'
        }));

        opcoes.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));

        const dados = configuracao.data();

        setAvaliacoes(opcoes);
        setHabilitado(dados?.ativo === true);
        setSelecionadas(
          dados?.professorId === usuario.uid
            ? (dados.avaliacaoIds || []).filter(
              (id) => opcoes.some((opcao) => opcao.value === id)
            )
            : []
        );
      } catch (falha) {
        console.error(falha);

        if (ativo) {
          setErro('Não foi possível carregar a configuração.');
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregar();
    return () => { ativo = false; };
  }, [usuario.uid]);

  async function salvar(novoEstado) {
    if (ocupado || carregando) return;

    setOcupado(true);
    setErro('');
    setMensagem('');

    try {
      const resultado = await salvarConfiguracaoConvidados({
        ativo: novoEstado,
        avaliacaoIds: selecionadas
      });

      setHabilitado(resultado.ativo);
      setMensagem(
        resultado.ativo
          ? 'Modo convidado habilitado com as avaliações selecionadas.'
          : 'Modo convidado desabilitado.'
      );
    } catch (falha) {
      console.error(falha);
      setErro(falha.message || 'Não foi possível salvar.');
    } finally {
      setOcupado(false);
    }
  }

  async function limpar() {
    if (ocupado || carregando) return;

    setOcupado(true);
    setErro('');
    setMensagem('');

    try {
      const total = await limparDadosConvidados();
      setMensagem(`Dados de ${total} sessão(ões) encerrada(s) removidos.`);
    } catch (falha) {
      console.error(falha);
      setErro('Não foi possível concluir a limpeza. Você pode tentar novamente.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Paper withBorder p="md" mb="xl">
      <Stack gap="md">
        <Text fw={700}>Acesso de convidados</Text>

        <Switch
          label="Habilitar modo convidado"
          checked={habilitado}
          disabled={carregando || ocupado}
          onChange={(evento) => salvar(evento.currentTarget.checked)}
        />

        <MultiSelect
          label="Avaliações para demonstração"
          description="Até 5 avaliações e 300 questões no total."
          placeholder={carregando ? 'Carregando...' : 'Escolha as avaliações'}
          data={avaliacoes}
          value={selecionadas}
          onChange={(valores) => setSelecionadas(valores.slice(0, 5))}
          disabled={carregando || ocupado}
          searchable
          clearable
          nothingFoundMessage="Nenhuma avaliação encontrada"
        />

        <Text size="sm" c="dimmed">
          Cada visitante recebe cópias individuais. Salvar ou alternar
          o modo encerra as sessões anteriores.
        </Text>

        <Button
          onClick={() => salvar(habilitado)}
          disabled={carregando || ocupado}
        >
          Salvar seleção
        </Button>

        <Button
          variant="light"
          color="red"
          onClick={limpar}
          disabled={carregando || ocupado}
        >
          Limpar dados de sessões encerradas
        </Button>

        <Text size="sm" c="dimmed">
          Para limpar toda a demonstração, desabilite o modo e depois
          execute a limpeza. Contas anônimas são gerenciadas no console
          do Firebase Authentication.
        </Text>

        {ocupado && <Text size="sm" role="status">Processando...</Text>}
        {erro && <Alert color="red" role="alert">{erro}</Alert>}
        {mensagem && <Alert color="green" role="status">{mensagem}</Alert>}
      </Stack>
    </Paper>
  );
}