import { useCallback, useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection, query, where, getDocs,
  doc, deleteDoc, updateDoc, addDoc, writeBatch
} from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {
  ESTADO_INICIAL_QUESTAO,
  formatarQuestaoParaBanco
} from '../utils/questoes';
import ModalCompartilhar from '../components/ModalCompartilhar';
import ModalImportarBanco from '../components/ModalImportarBanco';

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
  const [questaoEditada, setQuestaoEditada] = useState(null);

  const [selecionadas, setSelecionadas] = useState([]);
  const [exibindoFormNova, setExibindoFormNova] = useState(false);

  // ESTADO DA NOVA QUESTÃO (MÚLTIPLA OU DISCURSIVA)
  const [novaQuestao, setNovaQuestao] = useState(() => ({
    ...ESTADO_INICIAL_QUESTAO,
    opcoes: { ...ESTADO_INICIAL_QUESTAO.opcoes },
    avaliacaoId: ''
  }));

  // CONFIGURAÇÕES DA AVALIAÇÃO
  const [modalCompartilhar, setModalCompartilhar] = useState(false);
  // ESTADOS: IMPORTAR QUESTÕES DO BANCO GLOBAL PARA A AVALIAÇÃO ATUAL
  const [modalImportarBanco, setModalImportarBanco] = useState(false);
  // ESTADOS: ENVIAR QUESTÕES SELECIONADAS PARA UMA AVALIAÇÃO EXISTENTE
  const [modalEnviarParaAvaliacao, setModalEnviarParaAvaliacao] = useState(false);
  const [avaliacaoDestinoId, setAvaliacaoDestinoId] = useState('');
  const [enviandoParaAvaliacao, setEnviandoParaAvaliacao] = useState(false);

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

  const excluirQuestao = async (idQuestao) => {
    if (!window.confirm("Excluir esta questão?")) return;
    try {
      await deleteDoc(doc(db, "questoes", idQuestao));
      setQuestoes(questoes.filter(q => q.id !== idQuestao));
    } catch (erro) { console.error(erro); }
  };

  const iniciarEdicao = (questao) => { setEditandoId(questao.id); setQuestaoEditada(JSON.parse(JSON.stringify(questao))); };

  const salvarEdicao = async () => {
    try {
      const dadosAtualizados = {
        tipo: questaoEditada.tipo || 'multipla',
        enunciado: questaoEditada.enunciado,
        opcoes: questaoEditada.tipo === 'discursiva' ? null : questaoEditada.opcoes,
        respostaCorreta: questaoEditada.tipo === 'discursiva' ? null : questaoEditada.respostaCorreta,
        espelhoResposta: questaoEditada.tipo === 'discursiva' ? (questaoEditada.espelhoResposta || '') : ''
      };

      await updateDoc(doc(db, "questoes", questaoEditada.id), dadosAtualizados);
      setQuestoes(questoes.map(q => q.id === questaoEditada.id ? { ...questaoEditada, ...dadosAtualizados } : q));
      setEditandoId(null);
    } catch (erro) { console.error(erro); }
  };

  const adicionarOpcao = (estado, setEstado) => {
    const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; const qtdAtual = Object.keys(estado.opcoes || {}).length;
    if (qtdAtual < letras.length) { const novaLetra = letras[qtdAtual]; setEstado({ ...estado, opcoes: { ...estado.opcoes, [novaLetra]: '' } }); }
  };

  const removerOpcaoEspecifica = (letraParaRemover, estado, setEstado) => {
    const chaves = Object.keys(estado.opcoes);
    if (chaves.length <= 2) return alert("A questão precisa ter no mínimo 2 alternativas.");
    const opcoesRestantes = Object.entries(estado.opcoes).filter(([key]) => key !== letraParaRemover);
    const novasOpcoes = {}; let novaCorreta = 'A';
    opcoesRestantes.forEach(([oldKey, valor], index) => {
      const novaLetra = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[index];
      novasOpcoes[novaLetra] = valor;
      if (estado.respostaCorreta === oldKey) novaCorreta = novaLetra;
    });
    setEstado({ ...estado, opcoes: novasOpcoes, respostaCorreta: novaCorreta });
  };

  const salvarNovaQuestao = async () => {
    if (!novaQuestao.enunciado) return alert("O enunciado não pode ser vazio.");
    const avaliacaoSelecionadaObj = avaliacoes.find(a => a.id === novaQuestao.avaliacaoId);

    try {
      const dadosSalvar = formatarQuestaoParaBanco(novaQuestao, {
        professorId: usuario.uid,
        avaliacaoId: novaQuestao.avaliacaoId || null,
        avaliacaoNome: avaliacaoSelecionadaObj?.nome ?? null,
        origem: 'manual_banco'
      });

      const docRef = await addDoc(collection(db, "questoes"), dadosSalvar);
      const questaoSalva = { id: docRef.id, ...dadosSalvar };

      if (filtroAtual?.id === 'todas' || filtroAtual?.id === questaoSalva.avaliacaoId || (!questaoSalva.avaliacaoId && filtroAtual?.id === 'avulsas')) {
        setQuestoes([questaoSalva, ...questoes]);
      }

      setExibindoFormNova(false);
      setNovaQuestao({ ...ESTADO_INICIAL_QUESTAO, opcoes: { ...ESTADO_INICIAL_QUESTAO.opcoes }, avaliacaoId: '' });
    } catch (erro) { console.error(erro); }
  };

  const alternarSelecao = (idQuestao) => { selecionadas.includes(idQuestao) ? setSelecionadas(selecionadas.filter(id => id !== idQuestao)) : setSelecionadas([...selecionadas, idQuestao]); };
  const alternarSelecionarTodas = () => { selecionadas.length === questoesFiltradas.length ? setSelecionadas([]) : setSelecionadas(questoesFiltradas.map(q => q.id)); };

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

  const confirmarImportacaoDoBanco = async (destino, escolhidas) => {
    if (!professorId || !escolhidas.length) {
      throw new Error('Importação inválida.');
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

    setQuestoes((atuais) => [...atuais, ...novasSalvas]);
  };

  // 2) Envia (copia) as questões selecionadas na lista atual para uma avaliação já existente
  const abrirModalEnviarParaAvaliacao = () => {
    const opcoesDestino = avaliacoes.filter((av) => av.id !== filtroAtual?.id);
    if (opcoesDestino.length === 0) {
      return alert("Você ainda não possui outra avaliação cadastrada para enviar as questões.");
    }
    setAvaliacaoDestinoId(opcoesDestino[0].id);
    setModalEnviarParaAvaliacao(true);
  };

  const confirmarEnvioParaAvaliacaoExistente = async () => {
    if (!avaliacaoDestinoId) return alert("Selecione uma avaliação de destino.");
    const avDestino = avaliacoes.find((av) => av.id === avaliacaoDestinoId);
    if (!avDestino) return;

    setEnviandoParaAvaliacao(true);
    try {
      const questoesParaCopiar = questoes.filter((q) => selecionadas.includes(q.id));
      const tempoBase = Date.now();

      for (let i = 0; i < questoesParaCopiar.length; i++) {
        const q = questoesParaCopiar[i];
        await addDoc(collection(db, "questoes"), {
          tipo: q.tipo || 'multipla',
          enunciado: q.enunciado,
          opcoes: q.tipo === 'discursiva' ? null : (q.opcoes || null),
          respostaCorreta: q.tipo === 'discursiva' ? null : (q.respostaCorreta || null),
          espelhoResposta: q.espelhoResposta || '',
          avaliacaoId: avDestino.id,
          avaliacaoNome: avDestino.nome,
          professorId: usuario.uid,
          dataCriacao: new Date(tempoBase + i * 50),
          origem: 'copia_banco',
          questaoOrigemId: q.id
        });
      }

      setModalEnviarParaAvaliacao(false);
      setSelecionadas([]);
      alert(`✅ ${questoesParaCopiar.length} questão(ões) copiada(s) para a avaliação "${avDestino.nome}"!`);
    } catch (erro) {
      console.error("Erro ao enviar questões para avaliação:", erro);
      alert("Erro ao copiar questões.");
    } finally {
      setEnviandoParaAvaliacao(false);
    }
  };

  const avaliacoesFiltradas = avaliacoes.filter(av => av.nome.toLowerCase().includes(buscaAvaliacao.toLowerCase()));
  const questoesFiltradas = questoes.filter(q => q.enunciado.toLowerCase().includes(termoBusca.toLowerCase()));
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

      {/* MODAL 2: ENVIAR QUESTÕES SELECIONADAS PARA UMA AVALIAÇÃO EXISTENTE */}
      {modalEnviarParaAvaliacao && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '15px' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '12px', width: '460px', maxWidth: '100%', boxShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>
            <h2 style={{ marginTop: 0, color: '#1e293b', fontSize: '18px' }}>
              📥 Enviar {selecionadas.length} questão(ões) para Avaliação
            </h2>
            <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '15px' }}>
              Será criada uma cópia independente das questões selecionadas dentro da avaliação escolhida:
            </p>

            <select
              value={avaliacaoDestinoId}
              onChange={(e) => setAvaliacaoDestinoId(e.target.value)}
              style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '20px', fontSize: '14px' }}
            >
              {avaliacoes
                .filter((av) => av.id !== filtroAtual?.id)
                .map((av) => (
                  <option key={av.id} value={av.id}>{av.nome}</option>
                ))}
            </select>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                onClick={() => setModalEnviarParaAvaliacao(false)}
                style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: 'white', cursor: 'pointer' }}
              >
                Cancelar
              </button>
              <button
                onClick={confirmarEnvioParaAvaliacaoExistente}
                disabled={enviandoParaAvaliacao}
                style={{ padding: '8px 16px', borderRadius: '6px', border: 'none', backgroundColor: '#4f46e5', color: 'white', fontWeight: 'bold', cursor: 'pointer' }}
              >
                {enviandoParaAvaliacao ? 'Copiando...' : '✅ Confirmar Cópia'}
              </button>
            </div>
          </div>
        </div>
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

                    <button onClick={() => setExibindoFormNova(!exibindoFormNova)} style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px', flexShrink: 0 }}>
                      {exibindoFormNova ? 'Cancelar' : '➕ Nova Questão Manual'}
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
                    <h3 style={{ marginTop: 0, color: '#065f46' }}>Criar Questão</h3>

                    {/* SELETOR DO TIPO DE QUESTÃO */}
                    <div style={{ marginBottom: '15px', display: 'flex', gap: '20px', alignItems: 'center' }}>
                      <strong style={{ color: '#065f46' }}>Tipo da Questão:</strong>
                      <label style={{ cursor: 'pointer', fontWeight: 'bold', color: '#333' }}>
                        <input type="radio" name="tipoQuestao" value="multipla" checked={novaQuestao.tipo === 'multipla'} onChange={() => setNovaQuestao({ ...novaQuestao, tipo: 'multipla' })} style={{ marginRight: '6px' }} />
                        Múltipla Escolha
                      </label>
                      <label style={{ cursor: 'pointer', fontWeight: 'bold', color: '#333' }}>
                        <input type="radio" name="tipoQuestao" value="discursiva" checked={novaQuestao.tipo === 'discursiva'} onChange={() => setNovaQuestao({ ...novaQuestao, tipo: 'discursiva' })} style={{ marginRight: '6px' }} />
                        Discursiva (Texto Aberto)
                      </label>
                    </div>

                    <div style={{ backgroundColor: 'white', marginBottom: '15px' }}>
                      <ReactQuill theme="snow" value={novaQuestao.enunciado} onChange={(val) => setNovaQuestao({ ...novaQuestao, enunciado: val })} />
                    </div>

                    {/* SE FOR MÚLTIPLA ESCOLHA */}
                    {novaQuestao.tipo === 'multipla' ? (
                      <>
                        {Object.keys(novaQuestao.opcoes).map((letra) => (
                          <div key={letra} style={{ display: 'flex', gap: '10px', marginBottom: '8px', alignItems: 'center' }}>
                            <strong>{letra})</strong>
                            <input type="text" value={novaQuestao.opcoes[letra]} onChange={(e) => setNovaQuestao({ ...novaQuestao, opcoes: { ...novaQuestao.opcoes, [letra]: e.target.value } })} style={{ flex: 1, padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} />
                            {Object.keys(novaQuestao.opcoes).length > 2 && <button onClick={() => removerOpcaoEspecifica(letra, novaQuestao, setNovaQuestao)} style={{ padding: '8px 12px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>X</button>}
                          </div>
                        ))}
                        <button onClick={() => adicionarOpcao(novaQuestao, setNovaQuestao)} style={{ padding: '6px 12px', backgroundColor: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', marginTop: '10px', marginBottom: '20px' }}>+ Adicionar Alternativa</button>
                      </>
                    ) : (
                      /* SE FOR DISCURSIVA */
                      <div style={{ marginBottom: '20px' }}>
                        <label style={{ display: 'block', fontWeight: 'bold', color: '#065f46', marginBottom: '6px', fontSize: '14px' }}>
                          📝 Espelho de Resposta / Critérios de Correção (Visível apenas para o Professor):
                        </label>
                        <textarea
                          rows="3"
                          placeholder="Digite aqui o gabarito de orientação ou pontos essenciais esperados na resposta do aluno..."
                          value={novaQuestao.espelhoResposta}
                          onChange={(e) => setNovaQuestao({ ...novaQuestao, espelhoResposta: e.target.value })}
                          style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '14px', boxSizing: 'border-box' }}
                        />
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        {novaQuestao.tipo === 'multipla' && (
                          <>
                            <strong>Correta: </strong>
                            <select value={novaQuestao.respostaCorreta} onChange={(e) => setNovaQuestao({ ...novaQuestao, respostaCorreta: e.target.value })} style={{ padding: '6px', marginLeft: '10px', marginRight: '20px' }}>
                              {Object.keys(novaQuestao.opcoes).map(letra => <option key={letra} value={letra}>{letra}</option>)}
                            </select>
                          </>
                        )}
                        <strong>Vincular à Avaliação: </strong>
                        <select value={novaQuestao.avaliacaoId} onChange={(e) => setNovaQuestao({ ...novaQuestao, avaliacaoId: e.target.value })} style={{ padding: '6px', marginLeft: '10px' }}>
                          <option value="">-- Nenhuma (Avulsa) --</option>
                          {avaliacoes.map(av => <option key={av.id} value={av.id}>{av.nome}</option>)}
                        </select>
                      </div>
                      <button onClick={salvarNovaQuestao} style={{ padding: '10px 20px', backgroundColor: '#059669', color: 'white', fontWeight: 'bold', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>💾 Salvar Questão</button>
                    </div>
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
                    <div key={q.id} style={{ border: '1px solid', borderColor: selecionadas.includes(q.id) ? '#4f46e5' : '#eee', padding: '20px', borderRadius: '8px', backgroundColor: selecionadas.includes(q.id) ? '#f5f7ff' : '#fafafa' }}>
                      {editandoId === q.id ? (
                        <div style={{ backgroundColor: 'white', padding: '15px', border: '2px solid #4f46e5', borderRadius: '8px' }}>

                          <div style={{ marginBottom: '15px', display: 'flex', gap: '20px', alignItems: 'center' }}>
                            <strong>Tipo:</strong>
                            <label><input type="radio" name={`tipoEdit-${q.id}`} value="multipla" checked={(questaoEditada.tipo || 'multipla') === 'multipla'} onChange={() => setQuestaoEditada({ ...questaoEditada, tipo: 'multipla', opcoes: questaoEditada.opcoes || { A: '', B: '' } })} /> Múltipla Escolha</label>
                            <label><input type="radio" name={`tipoEdit-${q.id}`} value="discursiva" checked={questaoEditada.tipo === 'discursiva'} onChange={() => setQuestaoEditada({ ...questaoEditada, tipo: 'discursiva' })} /> Discursiva</label>
                          </div>

                          <div style={{ marginBottom: '15px' }}><ReactQuill theme="snow" value={questaoEditada.enunciado} onChange={(val) => setQuestaoEditada({ ...questaoEditada, enunciado: val })} /></div>

                          {questaoEditada.tipo !== 'discursiva' ? (
                            <>
                              {Object.keys(questaoEditada.opcoes || {}).sort().map((letra) => (
                                <div key={letra} style={{ display: 'flex', gap: '10px', marginBottom: '8px', alignItems: 'center' }}>
                                  <strong>{letra})</strong>
                                  <input type="text" value={questaoEditada.opcoes[letra]} onChange={(e) => setQuestaoEditada({ ...questaoEditada, opcoes: { ...questaoEditada.opcoes, [letra]: e.target.value } })} style={{ flex: 1, padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} />
                                  {Object.keys(questaoEditada.opcoes).length > 2 && <button onClick={() => removerOpcaoEspecifica(letra, questaoEditada, setQuestaoEditada)} style={{ padding: '8px 12px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>X</button>}
                                </div>
                              ))}
                              <button onClick={() => adicionarOpcao(questaoEditada, setQuestaoEditada)} style={{ padding: '6px 12px', backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #a5b4fc', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', marginTop: '10px', marginBottom: '15px' }}>+ Adicionar Alternativa</button>
                            </>
                          ) : (
                            <div style={{ marginBottom: '15px' }}>
                              <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '4px', fontSize: '13px' }}>Espelho de Resposta:</label>
                              <textarea rows="3" value={questaoEditada.espelhoResposta || ''} onChange={(e) => setQuestaoEditada({ ...questaoEditada, espelhoResposta: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }} />
                            </div>
                          )}

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                              {questaoEditada.tipo !== 'discursiva' && (
                                <>
                                  <strong>Correta: </strong>
                                  <select value={questaoEditada.respostaCorreta || 'A'} onChange={(e) => setQuestaoEditada({ ...questaoEditada, respostaCorreta: e.target.value })} style={{ padding: '6px', marginLeft: '10px' }}>
                                    {Object.keys(questaoEditada.opcoes || {}).sort().map(letra => <option key={letra} value={letra}>{letra}</option>)}
                                  </select>
                                </>
                              )}
                            </div>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <button onClick={() => setEditandoId(null)} style={{ padding: '8px 16px', borderRadius: '4px', border: '1px solid #ccc', cursor: 'pointer' }}>Cancelar</button>
                              <button onClick={salvarEdicao} style={{ padding: '8px 16px', borderRadius: '4px', border: 'none', backgroundColor: '#10b981', color: 'white', fontWeight: 'bold', cursor: 'pointer' }}>💾 Salvar</button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <input type="checkbox" checked={selecionadas.includes(q.id)} onChange={() => alternarSelecao(q.id)} style={{ transform: 'scale(1.3)', cursor: 'pointer' }} />
                              <span style={{ fontWeight: 'bold', color: '#555' }}>
                                Questão {index + 1}
                                <span style={{ marginLeft: '10px', fontSize: '12px', padding: '2px 8px', borderRadius: '4px', backgroundColor: q.tipo === 'discursiva' ? '#fef3c7' : '#e0e7ff', color: q.tipo === 'discursiva' ? '#b45309' : '#3730a3', fontWeight: 'bold' }}>
                                  {q.tipo === 'discursiva' ? '✏️ Discursiva' : '🔘 Múltipla Escolha'}
                                </span>
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <button onClick={() => iniciarEdicao(q)} style={{ backgroundColor: '#eef2ff', border: '1px solid #a5b4fc', color: '#4f46e5', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>✏️ Editar</button>
                              <button onClick={() => excluirQuestao(q.id)} style={{ backgroundColor: '#fee2e2', border: '1px solid #fca5a5', color: '#dc2626', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>🗑️ Excluir</button>
                            </div>
                          </div>

                          <div className="quill-content" style={{ marginBottom: '15px', fontSize: '16px', maxWidth: '100%' }} dangerouslySetInnerHTML={{ __html: q.enunciado }} />

                          {q.tipo === 'discursiva' ? (
                            <div style={{ padding: '12px', backgroundColor: '#fefce8', border: '1px solid #fef08a', borderRadius: '6px', fontSize: '14px' }}>
                              <strong style={{ color: '#854d0e', display: 'block', marginBottom: '4px' }}>Espelho de Resposta (Gabarito do Professor):</strong>
                              <span style={{ color: '#713f12' }}>{q.espelhoResposta || 'Nenhum critério especificado.'}</span>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {Object.entries(q.opcoes || {})
                                .sort(([a], [b]) => a.localeCompare(b))
                                .map(([letra, texto]) => {
                                  const isCorreta = q.respostaCorreta === letra;
                                  return (
                                    <div key={letra} style={{ padding: '10px', borderRadius: '4px', border: '1px solid', borderColor: isCorreta ? '#34d399' : '#e5e7eb', backgroundColor: isCorreta ? '#ecfdf5' : '#fff', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                      <strong style={{ color: isCorreta ? '#059669' : '#374151' }}>{letra})</strong>
                                      <span className="quill-content opcao-conteudo" style={{ color: isCorreta ? '#065f46' : '#111827', flex: 1 }} dangerouslySetInnerHTML={{ __html: texto }} />
                                      {isCorreta && <span style={{ marginLeft: 'auto' }}>✅</span>}
                                    </div>
                                  );
                                })}
                            </div>
                          )}
                        </>
                      )}
                    </div>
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