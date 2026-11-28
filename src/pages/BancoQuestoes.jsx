import { useCallback, useRef, useState } from 'react';
import useBancoQuestoes from '../hooks/useBancoQuestoes';
import { useNavigate, useOutletContext } from 'react-router-dom';
import FormularioQuestao from '../components/FormularioQuestao';
import ModalCompartilhar from '../components/ModalCompartilhar';
import ModalImportarBanco from '../components/ModalImportarBanco';
import ModalEnviarParaAvaliacao from '../components/ModalEnviarParaAvaliacao';
import CardQuestao from '../components/CardQuestao';
import BarraLateralBanco from '../components/BarraLateralBanco';
import BarraAcoesBanco from '../components/BarraAcoesBanco';
import BarraAcoesSelecionadas from '../components/BarraAcoesSelecionadas';
import { Button } from '@mantine/core';
import {
  IconArrowLeft, IconChartBar, IconCopy, IconDownload,
  IconPlus, IconSend, IconSettings, IconTrash
} from '@tabler/icons-react';
import classes from './BancoQuestoes.module.css';
import AcoesFlutuantesBanco from '../components/AcoesFlutuantesBanco';

function BancoQuestoes() {
  const { usuario } = useOutletContext();
  const navigate = useNavigate();
  const professorId = usuario.uid;
  const {
    avaliacoes,
    filtroAtual,
    questoes,
    carregando,
    erroCarregamento,
    carregarQuestoes: carregarQuestoesDoFiltro,
    salvarConfiguracoesAvaliacao,
    salvarEdicaoQuestao,
    criarQuestao,
    removerQuestao,
    removerQuestoes,
    removerAvaliacao,
    buscarQuestoesParaImportar,
    importarQuestoes: confirmarImportacaoDoBanco,
    enviarQuestoesParaAvaliacao,
    criarAvaliacao
  } = useBancoQuestoes(professorId);

  const [termoBusca, setTermoBusca] = useState('');
  const [editandoId, setEditandoId] = useState(null);
  const [selecionadas, setSelecionadas] = useState([]);
  const [operacaoEmLote, setOperacaoEmLote] = useState(null);
  const operacaoEmLoteRef = useRef(null);

  const criandoAvaliacao = operacaoEmLote === 'criacao';
  const excluindoSelecionadas = operacaoEmLote === 'exclusaoSelecionadas';
  const excluindoAvaliacao = operacaoEmLote === 'exclusaoAvaliacao';

  const processandoLote = operacaoEmLote !== null;
  const [exibindoFormNova, setExibindoFormNova] = useState(false);


  // CONFIGURAÇÕES DA AVALIAÇÃO
  const [modalCompartilhar, setModalCompartilhar] = useState(false);
  // ESTADOS: IMPORTAR QUESTÕES DO BANCO GLOBAL PARA A AVALIAÇÃO ATUAL
  const [modalImportarBanco, setModalImportarBanco] = useState(false);
  // ESTADOS: ENVIAR QUESTÕES SELECIONADAS PARA UMA AVALIAÇÃO EXISTENTE
  const [modalEnviarParaAvaliacao, setModalEnviarParaAvaliacao] = useState(false);
  const avaliacoesDestino = avaliacoes.filter(
    (avaliacao) => avaliacao.id !== filtroAtual?.id
  );

  const carregarQuestoes = async (tipo, avaliacao = null) => {
    if (operacaoEmLoteRef.current === 'exclusaoAvaliacao') return;

    setTermoBusca('');
    setEditandoId(null);
    setSelecionadas([]);
    setExibindoFormNova(false);

    await carregarQuestoesDoFiltro(tipo, avaliacao);
  };

  const abrirModalCompartilhar = () => {
    if (filtroAtual?.tipo === 'avaliacao') {
      setModalCompartilhar(true);
    }
  };

  const excluirAvaliacaoAtual = async () => {
    if (operacaoEmLoteRef.current || carregando) return;
    if (filtroAtual?.tipo !== 'avaliacao') return;

    if (
      editandoId ||
      exibindoFormNova ||
      modalCompartilhar ||
      modalImportarBanco ||
      modalEnviarParaAvaliacao
    ) {
      window.alert(
        'Conclua ou cancele o formulário ou modal aberto antes de excluir.'
      );
      return;
    }

    const avaliacao = filtroAtual;

    if (!window.confirm(
      `Tem certeza que deseja excluir a avaliação "${avaliacao.nome}"?`
    )) return;

    const apagarQuestoesJunto = window.confirm(
      'Excluir também TODAS as questões vinculadas?\n\n' +
      '[OK] = Apagar as questões.\n' +
      '[Cancelar] = Preservar as questões como Avulsas.'
    );

    operacaoEmLoteRef.current = 'exclusaoAvaliacao';
    setOperacaoEmLote('exclusaoAvaliacao');

    try {
      await removerAvaliacao(avaliacao.id, apagarQuestoesJunto);
      setSelecionadas([]);
      setEditandoId(null);
      setExibindoFormNova(false);
      setTermoBusca('');
    } catch (erro) {
      console.error('Erro ao excluir avaliação:', erro);

      window.alert(
        'Não foi possível concluir a exclusão. ' +
        'A avaliação e as questões foram mantidas. Tente novamente.'
      );
    } finally {
      operacaoEmLoteRef.current = null;
      setOperacaoEmLote(null);
    }
  };

  const excluirQuestao = useCallback(async (idQuestao) => {
    if (!window.confirm('Excluir esta questão?')) return;

    await removerQuestao(idQuestao);

    setSelecionadas((atuais) =>
      atuais.filter((id) => id !== idQuestao)
    );
  }, [removerQuestao]);

  const iniciarEdicao = useCallback((questao) => {
    setExibindoFormNova(false);
    setEditandoId(questao.id);
  }, []);

  const salvarEdicao = async (questaoId, dados) => {
    await salvarEdicaoQuestao(questaoId, dados);
    setEditandoId(null);
  };

  const salvarNovaQuestao = async (dados) => {
    await criarQuestao(dados);
    setExibindoFormNova(false);
  };
  const alternarSelecao = useCallback((idQuestao) => {
    setSelecionadas((atuais) =>
      atuais.includes(idQuestao)
        ? atuais.filter((id) => id !== idQuestao)
        : [...atuais, idQuestao]
    );
  }, []);

  const excluirSelecionadasLote = async () => {
    if (operacaoEmLoteRef.current) return;

    const idsParaExcluir = new Set(selecionadas);
    if (idsParaExcluir.size === 0) return;

    const confirmou = window.confirm(
      `Excluir as ${idsParaExcluir.size} questões permanentemente?`
    );

    if (!confirmou) return;

    operacaoEmLoteRef.current = 'exclusaoSelecionadas';
    setOperacaoEmLote('exclusaoSelecionadas');

    try {
      await removerQuestoes(idsParaExcluir);

      setSelecionadas((atuais) =>
        atuais.filter((id) => !idsParaExcluir.has(id))
      );

      setEditandoId((atual) =>
        idsParaExcluir.has(atual) ? null : atual
      );
    } catch (erro) {
      console.error('Erro ao excluir questões selecionadas:', erro);

      window.alert(
        'Não foi possível excluir as questões. Sua seleção foi preservada.'
      );
    } finally {
      operacaoEmLoteRef.current = null;
      setOperacaoEmLote(null);
    }
  };

  const criarAvaliacaoDasSelecionadas = async () => {
    if (operacaoEmLoteRef.current) return;
    const idsParaCopiar = new Set(selecionadas);

    const escolhidas = questoes.filter((questao) =>
      idsParaCopiar.has(questao.id)
    );

    if (!escolhidas.length) {
      window.alert('Selecione pelo menos uma questão.');
      return;
    }

    const nomeInformado = window.prompt('Nome para a nova avaliação:');
    if (nomeInformado === null) return;

    const nome = nomeInformado.trim();

    if (!nome) {
      window.alert('Informe um nome para a avaliação.');
      return;
    }

    operacaoEmLoteRef.current = 'criacao';
    setOperacaoEmLote('criacao');

    try {
      await criarAvaliacao(nome, escolhidas);

      setSelecionadas((atuais) =>
        atuais.filter((id) => !idsParaCopiar.has(id))
      );
    } catch (erro) {
      console.error('Erro ao criar avaliação:', erro);

      window.alert(
        'Não foi possível criar a avaliação. Sua seleção foi preservada.'
      );
    } finally {
      operacaoEmLoteRef.current = null;
      setOperacaoEmLote(null);
    }
  };

  const abrirModalImportarDoBanco = () => {
    if (filtroAtual?.tipo === 'avaliacao') {
      setModalImportarBanco(true);
    }
  };

  const abrirModalEnviarParaAvaliacao = () => {
    if (selecionadas.length === 0) return;

    if (avaliacoesDestino.length === 0) {
      alert('Você ainda não possui outra avaliação para receber as questões.');
      return;
    }

    setModalEnviarParaAvaliacao(true);
  };

  const confirmarEnvioParaAvaliacaoExistente = async (destinoId) => {
    const destino = avaliacoesDestino.find(
      (avaliacao) => avaliacao.id === destinoId
    );

    const idsSelecionados = new Set(selecionadas);

    const escolhidas = questoes.filter(
      (questao) => idsSelecionados.has(questao.id)
    );

    if (!destino || escolhidas.length === 0) {
      throw new Error('Selecione questões e uma avaliação de destino válida.');
    }

    await enviarQuestoesParaAvaliacao(destino, escolhidas);

    setSelecionadas([]);
  };
  const questoesFiltradas = questoes.filter(q => q.enunciado.toLowerCase().includes(termoBusca.toLowerCase()));
  const idsSelecionados = new Set(selecionadas);

  const acoesGerais = [
    {
      id: 'nova',
      rotulo: 'Adicionar questão',
      icone: IconPlus,
      variante: 'filled',
      desabilitada: exibindoFormNova,
      executar: () => {
        if (operacaoEmLoteRef.current) return;

        setEditandoId(null);
        setExibindoFormNova(true);
      }
    },
    ...(filtroAtual?.tipo === 'avaliacao' ? [
      {
        id: 'configuracoes',
        rotulo: 'Configurações',
        icone: IconSettings,
        executar: abrirModalCompartilhar
      },
      {
        id: 'resultados',
        rotulo: 'Ver resultados',
        curto: 'Resultados',
        icone: IconChartBar,
        executar: () => navigate(`/resultados/${filtroAtual.id}`)
      },
      {
        id: 'importar',
        rotulo: 'Importar do banco',
        curto: 'Importar',
        icone: IconDownload,
        executar: abrirModalImportarDoBanco
      },
      {
        id: 'excluir',
        rotulo: 'Excluir avaliação',
        icone: IconTrash,
        cor: 'red',
        carregando: excluindoAvaliacao,
        executar: excluirAvaliacaoAtual
      }
    ] : [])
  ];

  const acoesSelecionadas = [
    {
      id: 'enviar',
      rotulo: 'Enviar para avaliação existente',
      curto: 'Enviar para avaliação',
      icone: IconSend,
      executar: abrirModalEnviarParaAvaliacao
    },
    {
      id: 'criar',
      rotulo: 'Criar avaliação com selecionadas',
      curto: 'Criar avaliação',
      icone: IconCopy,
      carregando: criandoAvaliacao,
      executar: criarAvaliacaoDasSelecionadas
    },
    {
      id: 'excluir',
      rotulo: 'Excluir selecionadas',
      icone: IconTrash,
      cor: 'red',
      carregando: excluindoSelecionadas,
      executar: excluirSelecionadasLote
    }
  ];

  const formularioNovaQuestao = exibindoFormNova && (
    <div
      style={{
        backgroundColor: '#f0fdf4',
        border: '1px solid #34d399',
        padding: 20,
        borderRadius: 8,
        marginBottom: 20
      }}
    >
      <FormularioQuestao
        professorId={professorId}
        avaliacoesLista={avaliacoes}
        permitirSelecaoAvaliacao
        origem="manual_banco"
        titulo="Criar questão"
        textoBotaoSalvar="Salvar questão"
        onSalvar={salvarNovaQuestao}
        onCancelar={() => setExibindoFormNova(false)}
        limparAposSalvar={false}
      />
    </div>
  );

  return (
    <div className={classes.pagina}>

      {/* MODAL CONFIGURAÇÃO DA AVALIAÇÃO */}
      {modalCompartilhar && filtroAtual?.tipo === 'avaliacao' && (
        <ModalCompartilhar
          key={filtroAtual.id}
          avaliacao={filtroAtual}
          onSalvar={salvarConfiguracoesAvaliacao}
          onFechar={() => setModalCompartilhar(false)}
        />
      )}

      {/* MODAL 1: IMPORTAR QUESTÕES DO BANCO GLOBAL PARA A AVALIAÇÃO ATUAL */}
      {modalImportarBanco && usuario && filtroAtual?.tipo === 'avaliacao' && (
        <ModalImportarBanco
          key={`${usuario.uid}:${filtroAtual.id}`}
          avaliacao={filtroAtual}
          avaliacoes={avaliacoes}
          questoesAtuais={questoes}
          onCarregar={buscarQuestoesParaImportar}
          onImportar={confirmarImportacaoDoBanco}
          onFechar={() => setModalImportarBanco(false)}
        />
      )}

      {/* ENVIAR QUESTÕES PARA UMA AVALIAÇÃO EXISTENTE */}
      {modalEnviarParaAvaliacao && (
        <ModalEnviarParaAvaliacao
          avaliacoesDestino={avaliacoesDestino}
          quantidadeSelecionada={selecionadas.length}
          onEnviar={confirmarEnvioParaAvaliacaoExistente}
          onFechar={() => setModalEnviarParaAvaliacao(false)}
        />
      )}

      <style>{`
        .quill-content { overflow-wrap: break-word; word-break: break-word; max-width: 100%; overflow-x: hidden; }
        .quill-content img { max-width: 100%; height: auto; display: block; margin-top: 10px; }
      `}</style>

      <header className={classes.cabecalho}>
        <h1 className={classes.titulo}>Banco de questões</h1>

        <Button
          variant="subtle"
          leftSection={<IconArrowLeft size={16} />}
          disabled={excluindoAvaliacao}
          onClick={() => navigate('/dashboard')}
        >
          Voltar
        </Button>
      </header>
      {excluindoAvaliacao && (
        <p role="status">
          Excluindo avaliação e processando as questões vinculadas...
        </p>
      )}
      <div
        className={classes.layout}
        inert={excluindoAvaliacao}
        aria-busy={excluindoAvaliacao}
      >

        <BarraLateralBanco
          avaliacoes={avaliacoes}
          filtroAtual={filtroAtual}
          onSelecionar={carregarQuestoes}
          bloqueada={excluindoAvaliacao}
        />

        <div className={classes.painel}>
          {!filtroAtual ? (
            exibindoFormNova ? formularioNovaQuestao : (
              <div className={classes.vazio}>
                <h2>Escolha uma pasta</h2>
                <p>Selecione Todas, Avulsas ou uma avaliação para ver as questões.</p>
              </div>
            )
          ) : carregando ? (
            <p>Carregando questões...</p>
          ) : erroCarregamento ? (
            <p role="alert">{erroCarregamento}</p>
          ) : (
            <>
              <BarraAcoesBanco
                filtroAtual={filtroAtual}
                acoes={acoesGerais}
                bloqueado={processandoLote}
              />

              {/* FORMULÁRIO DE NOVA QUESTÃO */}
              {formularioNovaQuestao}

              <input type="text" placeholder="🔍 Buscar palavra no enunciado..." value={termoBusca} onChange={(e) => setTermoBusca(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', marginBottom: '20px', boxSizing: 'border-box' }} />

              <BarraAcoesSelecionadas
                quantidade={selecionadas.length}
                acoes={acoesSelecionadas}
                bloqueado={processandoLote}
              />

              <div
                inert={excluindoSelecionadas}
                aria-busy={excluindoSelecionadas}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '20px'
                }}
              >
                {questoesFiltradas.map((q, index) => (
                  editandoId === q.id ? (
                    <div
                      key={q.id}
                      style={{
                        padding: '20px',
                        border: '1px solid #4f46e5',
                        borderRadius: '8px'
                      }}
                    >
                      <FormularioQuestao
                        questaoId={q.id}
                        professorId={professorId}
                        dadosIniciais={q}
                        titulo="Editar questão"
                        textoBotaoSalvar="Salvar alterações"
                        onSalvar={(dados) => salvarEdicao(q.id, dados)}
                        onCancelar={() => setEditandoId(null)}
                        limparAposSalvar={false}
                      />
                    </div>
                  ) : (
                    <CardQuestao
                      key={q.id}
                      questao={q}
                      numero={index + 1}
                      selecionada={idsSelecionados.has(q.id)}
                      onSelecionar={alternarSelecao}
                      onEditar={iniciarEdicao}
                      onExcluir={excluirQuestao}
                    />
                  )
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <AcoesFlutuantesBanco
        acoesGerais={acoesGerais}
        acoesSelecionadas={acoesSelecionadas}
        quantidade={selecionadas.length}
        bloqueado={carregando || processandoLote}
        suspenso={
          modalCompartilhar ||
          modalImportarBanco ||
          modalEnviarParaAvaliacao
        }
      />
    </div>
  );
}

export default BancoQuestoes;