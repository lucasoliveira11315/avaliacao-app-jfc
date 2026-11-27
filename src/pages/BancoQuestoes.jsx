import { useCallback, useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection, query, where, getDocs,
  doc, deleteDoc, updateDoc, addDoc, writeBatch
} from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import FormularioQuestao from '../components/FormularioQuestao';
import {
  formatarConteudoQuestao,
  formatarQuestaoParaBanco
} from '../utils/questoes';
import ModalCompartilhar from '../components/ModalCompartilhar';
import ModalImportarBanco from '../components/ModalImportarBanco';
import ModalEnviarParaAvaliacao from '../components/ModalEnviarParaAvaliacao';
import CardQuestao from '../components/CardQuestao';

function BancoQuestoes() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();
  const professorId = usuario?.uid;


  const [avaliacoes, setAvaliacaoes] = useState([]);
  const [filtroAtual, setFiltroAtual] = useState(null);
  const [questoes, setQuestoes] = useState([]);
  const [carregando, setCarregando] = useState(false);

  const [termoBusca, setTermoBusca] = useState('');
  const [buscaAvaliacao, setBuscaAvaliacao] = useState('');

  const [editandoId, setEditandoId] = useState(null);
  const [selecionadas, setSelecionadas] = useState([]);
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

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUsuario(user);
        buscarAvaliacoes(user.uid);
      } else {
        navigate('/');
      }
    });
    return () => cancelar();
  }, [navigate]);

  const buscarAvaliacoes = async (uid) => {
    try {
      const q = query(collection(db, "avaliacoes"), where("professorId", "==", uid));
      const querySnapshot = await getDocs(q);
      const listaAvaliacoes = [];
      querySnapshot.forEach((docItem) => {
        listaAvaliacoes.push({ id: docItem.id, ...docItem.data() });
      });
      listaAvaliacoes.sort((a, b) => b.dataCriacao.toMillis() - a.dataCriacao.toMillis());
      setAvaliacaoes(listaAvaliacoes);
    } catch (erro) {
      console.error("Erro ao buscar avaliações:", erro);
    }
  };

  const carregarQuestoes = async (tipo, avaliacao = null) => {
    setCarregando(true);
    setQuestoes([]);
    setTermoBusca('');
    setEditandoId(null);
    setSelecionadas([]);
    setExibindoFormNova(false);

    if (tipo === 'avaliacao') setFiltroAtual({ tipo: 'avaliacao', ...avaliacao });
    else if (tipo === 'todas') setFiltroAtual({ tipo: 'todas', id: 'todas', nome: 'Todas as Questões' });
    else if (tipo === 'avulsas') setFiltroAtual({ tipo: 'avulsas', id: 'avulsas', nome: 'Questões Avulsas' });

    try {
      let q = (tipo === 'avaliacao')
        ? query(collection(db, "questoes"), where("avaliacaoId", "==", avaliacao.id))
        : query(collection(db, "questoes"), where("professorId", "==", usuario.uid));

      const querySnapshot = await getDocs(q);
      let listaQuestoes = [];
      querySnapshot.forEach((docItem) => {
        listaQuestoes.push({ id: docItem.id, ...docItem.data() });
      });

      if (tipo === 'avulsas') listaQuestoes = listaQuestoes.filter(q => !q.avaliacaoId);

      listaQuestoes.sort((a, b) => a.dataCriacao.toMillis() - b.dataCriacao.toMillis());
      setQuestoes(listaQuestoes);
    } catch (erro) {
      console.error(erro);
    } finally {
      setCarregando(false);
    }
  };

  const abrirModalCompartilhar = () => {
    if (filtroAtual?.tipo === 'avaliacao') {
      setModalCompartilhar(true);
    }
  };

  const salvarConfiguracoesAvaliacao = async (
    avaliacaoId,
    dadosAtualizados
  ) => {
    await updateDoc(
      doc(db, 'avaliacoes', avaliacaoId),
      dadosAtualizados
    );

    setAvaliacaoes((atuais) =>
      atuais.map((avaliacao) =>
        avaliacao.id === avaliacaoId
          ? { ...avaliacao, ...dadosAtualizados }
          : avaliacao
      )
    );

    setFiltroAtual((atual) =>
      atual?.tipo === 'avaliacao' && atual.id === avaliacaoId
        ? { ...atual, ...dadosAtualizados }
        : atual
    );
  };

  const excluirAvaliacaoAtual = async () => {
    if (filtroAtual?.tipo !== 'avaliacao') return;
    if (!window.confirm(`Tem certeza que deseja excluir a avaliação "${filtroAtual.nome}"?`)) return;
    const apagarQuestoesJunto = window.confirm("Excluir também TODAS as questões vinculadas?\n\n[OK] = Apagar as questões.\n[Cancelar] = Preservar as questões como Avulsas.");
    try {
      await deleteDoc(doc(db, "avaliacoes", filtroAtual.id));
      if (apagarQuestoesJunto) {
        for (const q of questoes) await deleteDoc(doc(db, "questoes", q.id));
      } else {
        for (const q of questoes) await updateDoc(doc(db, "questoes", q.id), { avaliacaoId: null, avaliacaoNome: null });
      }
      setFiltroAtual(null);
      buscarAvaliacoes(usuario.uid);
    } catch (erro) { console.error(erro); }
  };

    const excluirQuestao = useCallback(async (idQuestao) => {
    if (!window.confirm('Excluir esta questão?')) return;

    await deleteDoc(doc(db, 'questoes', idQuestao));

    setQuestoes((atuais) =>
      atuais.filter((questao) => questao.id !== idQuestao)
    );

    setSelecionadas((atuais) =>
      atuais.filter((id) => id !== idQuestao)
    );
  }, []);

  const iniciarEdicao = useCallback((questao) => {
    setExibindoFormNova(false);
    setEditandoId(questao.id);
  }, []);

  const salvarEdicao = async (questaoId, dados) => {
    const conteudo = formatarConteudoQuestao(dados);

    await updateDoc(doc(db, 'questoes', questaoId), conteudo);

    setQuestoes((atuais) =>
      atuais.map((questao) =>
        questao.id === questaoId
          ? { ...questao, ...conteudo }
          : questao
      )
    );

    setEditandoId(null);
  };

  const salvarNovaQuestao = async (dados) => {
    if (!professorId) {
      throw new Error('Usuário não autenticado.');
    }

    const referencia = await addDoc(collection(db, 'questoes'), dados);
    const questaoSalva = { ...dados, id: referencia.id };

    const pertenceAoFiltro =
      filtroAtual?.tipo === 'todas' ||
      (filtroAtual?.tipo === 'avaliacao' &&
        filtroAtual.id === questaoSalva.avaliacaoId) ||
      (filtroAtual?.tipo === 'avulsas' && !questaoSalva.avaliacaoId);

    if (pertenceAoFiltro) {
      setQuestoes((atuais) => [questaoSalva, ...atuais]);
    }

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
    if (!window.confirm(`Excluir as ${selecionadas.length} questões permanentemente?`)) return;
    try {
      for (const id of selecionadas) await deleteDoc(doc(db, "questoes", id));
      setQuestoes(questoes.filter(q => !selecionadas.includes(q.id))); setSelecionadas([]);
    } catch (erro) { console.error(erro); }
  };

  const criarAvaliacaoDasSelecionadas = async () => {
    const nome = prompt("Nome para a NOVA Avaliação:"); if (!nome) return;
    try {
      const docRefAv = await addDoc(collection(db, "avaliacoes"), { nome: nome, professorId: usuario.uid, dataCriacao: new Date() });
      const questoesParaCopiar = questoes.filter(q => selecionadas.includes(q.id));
      for (const q of questoesParaCopiar) {
        await addDoc(collection(db, "questoes"), {
          tipo: q.tipo || 'multipla',
          enunciado: q.enunciado,
          opcoes: q.opcoes || null,
          respostaCorreta: q.respostaCorreta || null,
          espelhoResposta: q.espelhoResposta || '',
          avaliacaoId: docRefAv.id,
          avaliacaoNome: nome,
          professorId: usuario.uid,
          dataCriacao: new Date(),
          origem: 'copia_banco'
        });
      }
      setSelecionadas([]); buscarAvaliacoes(usuario.uid);
    } catch (erro) { console.error(erro); }
  };

  const abrirModalImportarDoBanco = () => {
    if (filtroAtual?.tipo === 'avaliacao') {
      setModalImportarBanco(true);
    }
  };

  const buscarQuestoesParaImportar = useCallback(async (avaliacaoId) => {
    if (!professorId) {
      throw new Error('Usuário não autenticado.');
    }

    const consulta = query(
      collection(db, 'questoes'),
      where('professorId', '==', professorId)
    );

    const resultado = await getDocs(consulta);

    const obterTempo = (q) =>
      q.dataCriacao?.toMillis?.() ??
      new Date(q.dataCriacao || 0).getTime();

    return resultado.docs
      .map((item) => ({ ...item.data(), id: item.id }))
      .filter((q) => q.avaliacaoId !== avaliacaoId)
      .sort((a, b) => obterTempo(b) - obterTempo(a));
  }, [professorId]);

  const copiarQuestoesParaAvaliacao = async (destino, escolhidas) => {
    if (!professorId || !destino?.id || !escolhidas.length) {
      throw new Error('Cópia inválida.');
    }

    const lote = writeBatch(db);
    const tempoBase = Date.now();

    const novasSalvas = escolhidas.map((questao, indice) => {
      const referencia = doc(collection(db, 'questoes'));

      const dados = {
        ...formatarQuestaoParaBanco(questao, {
          professorId,
          avaliacaoId: destino.id,
          avaliacaoNome: destino.nome,
          origem: 'copia_banco',
          dataCriacao: new Date(tempoBase + indice * 50)
        }),
        questaoOrigemId: questao.id
      };

      lote.set(referencia, dados);

      return { ...dados, id: referencia.id };
    });

    await lote.commit();

    return novasSalvas;
  };

  const confirmarImportacaoDoBanco = async (destino, escolhidas) => {
    const novasSalvas = await copiarQuestoesParaAvaliacao(
      destino,
      escolhidas
    );

    setQuestoes((atuais) => [...atuais, ...novasSalvas]);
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

    await copiarQuestoesParaAvaliacao(destino, escolhidas);

    setSelecionadas([]);
  };

  const avaliacoesFiltradas = avaliacoes.filter(av => av.nome.toLowerCase().includes(buscaAvaliacao.toLowerCase()));
  const questoesFiltradas = questoes.filter(q => q.enunciado.toLowerCase().includes(termoBusca.toLowerCase()));
  const idsSelecionados = new Set(selecionadas);
  const estiloBotaoFiltro = (idDoBotao) => ({ width: '100%', textAlign: 'left', padding: '12px', borderRadius: '6px', cursor: 'pointer', border: 'none', marginBottom: '8px', backgroundColor: filtroAtual?.id === idDoBotao ? '#eef2ff' : '#fff', color: filtroAtual?.id === idDoBotao ? '#4f46e5' : '#333', fontWeight: filtroAtual?.id === idDoBotao ? 'bold' : 'normal', borderLeft: filtroAtual?.id === idDoBotao ? '4px solid #4f46e5' : '1px solid #ddd', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' });

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1200px', margin: '0 auto', position: 'relative' }}>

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

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1>📚 Banco de Questões</h1>
        <button onClick={() => navigate('/dashboard')} style={{ padding: '10px 20px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          ⬅ Voltar para o Dashboard
        </button>
      </div>
      <hr style={{ margin: '0 0 20px 0' }} />

      {usuario ? (
        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>

          <div style={{ width: '300px', backgroundColor: '#f9f9f9', padding: '15px', borderRadius: '8px', border: '1px solid #ddd' }}>
            <h2 style={{ fontSize: '16px', marginTop: 0, color: '#666' }}>Filtros Globais</h2>
            <button onClick={() => carregarQuestoes('todas')} style={estiloBotaoFiltro('todas')}>🌐 Todas as Questões</button>
            <button onClick={() => carregarQuestoes('avulsas')} style={estiloBotaoFiltro('avulsas')}>📌 Questões Avulsas</button>

            <hr style={{ margin: '15px 0', border: 'none', borderTop: '1px solid #ccc' }} />
            <h2 style={{ fontSize: '16px', color: '#666' }}>Por Avaliação</h2>
            <input type="text" placeholder="🔍 Buscar avaliação..." value={buscaAvaliacao} onChange={(e) => setBuscaAvaliacao(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', marginBottom: '10px', boxSizing: 'border-box' }} />
            {avaliacoesFiltradas.map((av) => (<button key={av.id} onClick={() => carregarQuestoes('avaliacao', av)} style={estiloBotaoFiltro(av.id)}>{av.nome}</button>))}
          </div>

          <div style={{ flex: 1, backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ddd', minHeight: '500px' }}>
            {!filtroAtual ? (
              <div style={{ textAlign: 'center', color: '#888', marginTop: '100px' }}><h2>Selecione uma pasta ao lado</h2></div>
            ) : carregando ? (
              <p>Carregando questões...</p>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '20px' }}>
                  <h2 style={{ margin: 0, color: '#333', wordBreak: 'break-word' }}>
                    {filtroAtual.nome}
                  </h2>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'nowrap', overflowX: 'auto', alignItems: 'center', width: '100%' }}>
                    {filtroAtual.tipo === 'avaliacao' && (
                      <>
                        <button onClick={abrirModalCompartilhar} style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#eff6ff', color: '#3b82f6', border: '1px solid #bfdbfe', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', flexShrink: 0 }}>⚙️ Configurações / Link</button>
                        <button onClick={() => navigate(`/resultados/${filtroAtual.id}`)} style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', flexShrink: 0 }}>📊 Ver Resultados / Provas</button>
                      </>
                    )}

                    <button onClick={() => { setEditandoId(null); setExibindoFormNova(true); }} disabled={exibindoFormNova} style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px', flexShrink: 0 }}>
                      ➕ Nova Questão Manual
                    </button>

                    {filtroAtual.tipo === 'avaliacao' && (
                      <button onClick={abrirModalImportarDoBanco} style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #a5b4fc', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px', flexShrink: 0 }}>
                        📥 Importar do Banco
                      </button>
                    )}

                    {filtroAtual.tipo === 'avaliacao' && (
                      <button onClick={excluirAvaliacaoAtual} style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', flexShrink: 0 }}>🗑️ Excluir Avaliação</button>
                    )}
                  </div>
                </div>

                {/* FORMULÁRIO DE NOVA QUESTÃO */}
                {exibindoFormNova && (
                  <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #34d399', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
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
                )}

                <input type="text" placeholder="🔍 Buscar palavra no enunciado..." value={termoBusca} onChange={(e) => setTermoBusca(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', marginBottom: '20px', boxSizing: 'border-box' }} />

                {selecionadas.length > 0 && (
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button onClick={abrirModalEnviarParaAvaliacao} style={{ padding: '8px 16px', backgroundColor: '#0ea5e9', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                      📥 Enviar para Avaliação Existente
                    </button>
                    <button onClick={criarAvaliacaoDasSelecionadas} style={{ padding: '8px 16px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                      📑 Criar Avaliação com Selecionadas
                    </button>
                    <button onClick={excluirSelecionadasLote} style={{ padding: '8px 16px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                      🗑️ Excluir Selecionadas
                    </button>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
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
      ) : (
        <p>Verificando acesso...</p>
      )}
    </div>
  );
}

export default BancoQuestoes;