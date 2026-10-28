import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import RelatorioSubmissao from '../components/RelatorioSubmissao';

function Prova() {
  const { id } = useParams();

  const [avaliacao, setAvaliacao] = useState(null);
  const [questoes, setQuestoes] = useState([]);
  const [questoesOriginais, setQuestoesOriginais] = useState([]);
  const [turmas, setTurmas] = useState([]);
  const [turmaSelecionada, setTurmaSelecionada] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [etapa, setEtapa] = useState('acesso');
  const [alunoNome, setAlunoNome] = useState('');
  const [usuarioLogado, setUsuarioLogado] = useState(null);

  const [respostasAluno, setRespostasAluno] = useState({});
  const [questaoAtual, setQuestaoAtual] = useState(0);
  const [tempoRestante, setTempoRestante] = useState(null);
  const [statusRascunho, setStatusRascunho] = useState('');

  // ESTADOS ANTI-COLA
  const [eventosAntiCola, setEventosAntiCola] = useState([]);
  const [alertas, setAlertas] = useState(0);
  const [toast, setToast] = useState(null);
  const [telaBloqueada, setTelaBloqueada] = useState(false);

  const telaBloqueadaRef = useRef(false);
  const provaFinalizadaRef = useRef(false);

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      setUsuarioLogado(user);
    });
    buscarProva();
    return () => cancelar();
  }, [id]);

  const buscarProva = async () => {
    try {
      const docRef = doc(db, "avaliacoes", id);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        setErro("Prova não encontrada. Verifique o link.");
        setCarregando(false);
        return;
      }

      const dadosAvaliacao = { id: docSnap.id, ...docSnap.data() };
      if (!dadosAvaliacao.limiteAlertas) dadosAvaliacao.limiteAlertas = 3;

      const agora = new Date();
      if (dadosAvaliacao.dataInicio && agora < new Date(dadosAvaliacao.dataInicio)) {
        const dataInicioFmt = new Date(dadosAvaliacao.dataInicio).toLocaleString('pt-BR');
        setErro(`⏳ Esta avaliação ainda não está aberta. Estará disponível em: ${dataInicioFmt}`);
        setCarregando(false);
        return;
      }

      if (dadosAvaliacao.dataFim && agora > new Date(dadosAvaliacao.dataFim)) {
        const dataFimFmt = new Date(dadosAvaliacao.dataFim).toLocaleString('pt-BR');
        setErro(`🔒 Esta avaliação foi encerrada em: ${dataFimFmt}`);
        setCarregando(false);
        return;
      }

      setAvaliacao(dadosAvaliacao);

      const q = query(collection(db, "questoes"), where("avaliacaoId", "==", id));
      const querySnapshot = await getDocs(q);
      let listaQuestoes = [];
      querySnapshot.forEach((d) => listaQuestoes.push({ id: d.id, ...d.data() }));

      listaQuestoes.sort((a, b) => {
        const tA = a.dataCriacao?.toMillis ? a.dataCriacao.toMillis() : new Date(a.dataCriacao || 0).getTime();
        const tB = b.dataCriacao?.toMillis ? b.dataCriacao.toMillis() : new Date(b.dataCriacao || 0).getTime();
        return tA - tB;
      });

      if (dadosAvaliacao.embaralharQuestoes) {
        listaQuestoes = embaralharArray(listaQuestoes);
      }

      setQuestoesOriginais(listaQuestoes);

      if (dadosAvaliacao.embaralharOpcoes) {
        listaQuestoes = listaQuestoes.map(q => q.tipo === 'discursiva' ? q : embaralharOpcoesDaQuestao(q));
      }

      setQuestoes(listaQuestoes);

      if (dadosAvaliacao.professorId) {
        const qTurmas = query(collection(db, "turmas"), where("professorId", "==", dadosAvaliacao.professorId));
        const snapTurmas = await getDocs(qTurmas);
        const listaTurmas = [];
        snapTurmas.forEach((d) => listaTurmas.push({ id: d.id, ...d.data() }));
        setTurmas(listaTurmas);
      }

    } catch (err) {
      console.error(err);
      setErro("Erro ao carregar a prova.");
    } finally {
      setCarregando(false);
    }
  };

  const embaralharArray = (arr) => {
    const copiador = [...arr];
    for (let i = copiador.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copiador[i], copiador[j]] = [copiador[j], copiador[i]];
    }
    return copiador;
  };

  const embaralharOpcoesDaQuestao = (q) => {
    if (!q.opcoes) return q;

    const entradas = Object.entries(q.opcoes);
    const entradasEmbaralhadas = embaralharArray(entradas);

    const letrasDisponiveis = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const novasOpcoes = {};
    const mapaExibicaoParaOriginal = {};

    entradasEmbaralhadas.forEach(([letraOrig, texto], index) => {
      const novaLetra = letrasDisponiveis[index];
      novasOpcoes[novaLetra] = texto;
      mapaExibicaoParaOriginal[novaLetra] = letraOrig;
    });

    return {
      ...q,
      opcoes: novasOpcoes,
      mapaExibicaoParaOriginal
    };
  };

  // --- AUTENTICAÇÃO GOOGLE ---
  const fazerLoginComGoogle = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Erro no login Google:", error);
      alert("Falha ao realizar login com a Conta Google. Tente novamente.");
    }
  };

  const sairDaConta = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Erro ao sair da conta:", error);
    }
  };

  // --- LÓGICA DE RASCUNHO (LOCALSTORAGE) ---
  const obterChaveRascunho = () => {
    const idAluno = usuarioLogado?.uid || alunoNome.trim().toLowerCase().replace(/\s+/g, '_') || 'anonimo';
    return `rascunho_prova_${id}_${idAluno}`;
  };

  useEffect(() => {
    if (etapa === 'prova') {
      const chave = obterChaveRascunho();
      const rascunhoSalvo = localStorage.getItem(chave);
      if (rascunhoSalvo) {
        try {
          const respostas = JSON.parse(rascunhoSalvo);
          if (respostas && typeof respostas === 'object' && Object.keys(respostas).length > 0) {
            setRespostasAluno(respostas);
            mostrarToast("💾 Rascunho anterior recuperado automaticamente!");
            setStatusRascunho('Rascunho recuperado');
          }
        } catch (e) {
          console.error("Erro ao carregar rascunho:", e);
        }
      }
    }
  }, [etapa]);

  useEffect(() => {
    if (etapa === 'prova' && Object.keys(respostasAluno).length > 0) {
      const chave = obterChaveRascunho();
      localStorage.setItem(chave, JSON.stringify(respostasAluno));
      setStatusRascunho('Salvo em rascunho');
      const timer = setTimeout(() => setStatusRascunho(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [respostasAluno, etapa]);

  // --- TEMPORIZADOR ---
  useEffect(() => {
    if (etapa !== 'prova' || !avaliacao?.tempoLimite || avaliacao.tempoLimite <= 0) return;

    if (tempoRestante === null) {
      setTempoRestante(avaliacao.tempoLimite * 60);
      return;
    }

    if (tempoRestante <= 0) {
      alert("⏰ O tempo limite esgotou! Suas respostas serão enviadas automaticamente.");
      finalizarProva();
      return;
    }

    const timer = setInterval(() => { setTempoRestante(prev => prev - 1); }, 1000);
    return () => clearInterval(timer);
  }, [etapa, tempoRestante, avaliacao]);

  const formatarTempo = (segundos) => {
    if (segundos === null || segundos < 0) return '--:--';
    const mins = Math.floor(segundos / 60);
    const segs = segundos % 60;
    return `${mins.toString().padStart(2, '0')}:${segs.toString().padStart(2, '0')}`;
  };

  const mostrarToast = (mensagem) => {
    setToast(mensagem);
    setTimeout(() => setToast(null), 4000);
  };

  // --- MONITORAMENTO ANTI-COLA ---
  useEffect(() => {
    if (etapa !== 'prova') return;

    const registrarInfracao = (tipo, descricao) => {
      if (telaBloqueadaRef.current || provaFinalizadaRef.current) return;

      const limite = avaliacao.limiteAlertas || 3;

      setAlertas(prevAlertas => {
        const novoTotal = prevAlertas + 1;

        setEventosAntiCola(prev => [...prev, {
          tipo, descricao, horario: new Date().toLocaleTimeString(), alertaNumero: novoTotal
        }]);

        mostrarToast(`⚠️ AVISO ${novoTotal}/${limite}: ${tipo}`);

        if (novoTotal >= limite) {
          alert(`Você atingiu o limite de ${limite} infrações. A prova será reiniciada.`);
          window.location.reload();
        } else {
          setTelaBloqueada(true);
          telaBloqueadaRef.current = true;
        }

        return novoTotal;
      });
    };

    const handleVisibility = () => { if (document.hidden) registrarInfracao("Troca de Aba", "O estudante minimizou o navegador ou trocou de aba."); };
    const handleBlur = () => { registrarInfracao("Perda de Foco", "A janela da prova perdeu o foco. Possível uso de outro aplicativo."); };
    const handleFullscreen = () => { if (!document.fullscreenElement && !provaFinalizadaRef.current) registrarInfracao("Saída da Tela Cheia", "O estudante saiu do modo de tela cheia obrigatório."); };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("fullscreenchange", handleFullscreen);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("fullscreenchange", handleFullscreen);
    };
  }, [etapa, avaliacao]);

  const forcarTelaCheiaEIniciar = async () => {
    if (!turmaSelecionada.trim()) {
      alert("Por favor, informe/selecione sua turma para iniciar a prova.");
      return;
    }
    try {
      const elem = document.documentElement;
      if (elem.requestFullscreen) await elem.requestFullscreen();
      else if (elem.webkitRequestFullscreen) await elem.webkitRequestFullscreen();
    } catch (e) {
      console.log("Navegador bloqueou tela cheia.");
    }
    setEtapa('prova');
  };

  const reativarProva = async () => {
    try {
      const elem = document.documentElement;
      if (elem.requestFullscreen) await elem.requestFullscreen();
      else if (elem.webkitRequestFullscreen) await elem.webkitRequestFullscreen();
    } catch (e) { console.log(e); }

    setTelaBloqueada(false);
    telaBloqueadaRef.current = false;
  };

  const submeterIdentificacao = async (e) => {
    e.preventDefault();
    if (!turmaSelecionada.trim()) return alert("Por favor, selecione ou informe sua turma.");

    const modoAcesso = avaliacao.modoAcesso || 'livre';

    if (modoAcesso === 'livre') {
      if (alunoNome.trim().length < 3) return alert("Por favor, digite seu nome completo.");
      forcarTelaCheiaEIniciar();
    } else {
      if (usuarioLogado) {
        forcarTelaCheiaEIniciar();
      } else {
        alert("Por favor, faça login com sua Conta Google antes de iniciar.");
      }
    }
  };

  const marcarResposta = (questaoId, letraExibida) => {
    const qObj = questoes.find(q => q.id === questaoId);
    let valorParaSalvar = letraExibida;
    if (qObj && qObj.tipo !== 'discursiva' && qObj.mapaExibicaoParaOriginal) {
      valorParaSalvar = qObj.mapaExibicaoParaOriginal[letraExibida] || letraExibida;
    }
    setRespostasAluno(prev => ({ ...prev, [questaoId]: valorParaSalvar }));
  };

  const irParaAnterior = () => { if (questaoAtual > 0) setQuestaoAtual(questaoAtual - 1); };
  const irParaProxima = () => { if (questaoAtual < questoes.length - 1) setQuestaoAtual(questaoAtual + 1); };

  const finalizarProva = async () => {
    const qtdRespondidas = Object.keys(respostasAluno).length;
    if (tempoRestante !== null && tempoRestante > 0) {
      if (qtdRespondidas < questoes.length) {
        const confirma = window.confirm(`Você respondeu ${qtdRespondidas} de ${questoes.length} questões. Tem certeza que deseja enviar assim mesmo?`);
        if (!confirma) return;
      } else {
        const confirma = window.confirm("Deseja finalizar e enviar suas respostas?");
        if (!confirma) return;
      }
    }

    try {
      provaFinalizadaRef.current = true;
      setCarregando(true);

      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(e => console.log(e));
      }

      let acertosCount = 0;
      let temDiscursiva = false;

      const listaBase = questoesOriginais.length > 0 ? questoesOriginais : questoes;

      listaBase.forEach((q) => {
        if (q.tipo === 'discursiva') {
          temDiscursiva = true;
        } else if (respostasAluno[q.id] === q.respostaCorreta) {
          acertosCount++;
        }
      });

      const notaCalculada = listaBase.length > 0 ? Number(((acertosCount / listaBase.length) * 10).toFixed(1)) : 0;
      const modoAcesso = avaliacao.modoAcesso || 'livre';
      const nomeFinal = (modoAcesso === 'login' || modoAcesso === 'restrito') ? (usuarioLogado?.displayName || usuarioLogado?.email) : alunoNome;

      await addDoc(collection(db, "submissoes"), {
        avaliacaoId: avaliacao.id,
        avaliacaoNome: avaliacao.nome,
        professorId: avaliacao.professorId,
        alunoNome: nomeFinal,
        alunoEmail: usuarioLogado ? usuarioLogado.email : null,
        alunoId: usuarioLogado ? usuarioLogado.uid : null,
        turmaNome: turmaSelecionada.trim() || 'Geral',
        respostas: respostasAluno,
        acertos: acertosCount,
        totalQuestoes: listaBase.length,
        nota: notaCalculada,
        statusCorrecao: temDiscursiva ? 'pendente' : 'corrigido',
        relatorioAntiCola: {
          totalInfracoes: alertas,
          eventos: eventosAntiCola
        },
        dataEnvio: new Date()
      });

      const chave = obterChaveRascunho();
      localStorage.removeItem(chave);

      setEtapa('finalizada');
    } catch (err) {
      console.error(err);
      alert("Erro ao enviar a prova. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  };

  if (carregando) return <div style={{ textAlign: 'center', marginTop: '50px' }}><h3>Carregando prova...</h3></div>;
  if (erro) return <div style={{ textAlign: 'center', marginTop: '50px', color: '#dc2626', padding: '20px', backgroundColor: '#fef2f2', borderRadius: '8px', maxWidth: '600px', margin: '50px auto' }}><h3>{erro}</h3></div>;

  const questaoAtiva = questoes[questaoAtual];
  const modoAcessoLogin = avaliacao?.modoAcesso === 'login' || avaliacao?.modoAcesso === 'restrito';

  return (
    <div style={{ backgroundColor: '#f3f4f6', minHeight: '100vh', padding: '20px', fontFamily: 'sans-serif', boxSizing: 'border-box' }}>

      {/* BANNER TOAST DE NOTIFICAÇÃO ANTI-COLA */}
      {toast && (
        <div className="btn-no-print" style={{ position: 'fixed', top: '20px', right: '20px', backgroundColor: '#ef4444', color: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.3)', zIndex: 999999, fontWeight: 'bold', borderLeft: '6px solid #991b1b' }}>
          {toast}
        </div>
      )}

      {/* MODAL BLOQUEADOR DE TELA QUANDO SAI DA TELA CHEIA / TROCA DE ABA */}
      {telaBloqueada && (
        <div className="btn-no-print" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.95)', zIndex: 99999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'white', padding: '30px', textAlign: 'center' }}>
          <div style={{ fontSize: '80px', marginBottom: '20px' }}>⚠️</div>
          <h1 style={{ color: '#ef4444', marginBottom: '10px' }}>ATENÇÃO: Ação Bloqueada!</h1>
          <p style={{ fontSize: '20px', marginBottom: '10px' }}>Você saiu da tela cheia ou tirou o foco da aba da prova.</p>
          <p style={{ fontSize: '18px', color: '#fca5a5', marginBottom: '40px' }}>
            Esta é a sua infração <strong>{alertas} de {avaliacao.limiteAlertas}</strong> permitidas.
          </p>
          <button onClick={reativarProva} style={{ padding: '18px 40px', backgroundColor: '#3b82f6', color: 'white', border: 'none', borderRadius: '8px', fontSize: '20px', fontWeight: 'bold', cursor: 'pointer' }}>
            Voltar para a Prova em Tela Cheia
          </button>
        </div>
      )}

      <style>{`
        * { box-sizing: border-box; }
        .quill-content { overflow-wrap: break-word; word-break: break-word; max-width: 100%; overflow-x: hidden; color: #333; }
        .quill-content figure, .quill-content .se-component, .quill-content .se-image-container { max-width: 100% !important; width: auto !important; height: auto !important; margin-left: 0 !important; margin-right: 0 !important; }
        .quill-content img { max-width: 100% !important; height: auto !important; object-fit: contain; display: block; margin-top: 10px; border-radius: 4px; }
        .layout-prova { display: flex; gap: 20px; align-items: flex-start; max-width: 1200px; margin: 0 auto; position: relative; }
        .coluna-mapa { flex: 0 0 280px; background-color: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); position: sticky; top: 20px; }
        .coluna-questao { flex: 1; min-width: 0; background-color: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
        .grid-mapa { display: grid; grid-template-columns: repeat(auto-fill, minmax(45px, 1fr)); gap: 10px; }
        .botoes-navegacao { display: flex; justify-content: space-between; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb; }
        .botao-nav { padding: 12px 24px; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 16px; min-width: 120px; }
        .botao-anterior { background-color: #e5e7eb; color: #374151; }
        .botao-anterior:disabled { background-color: #f3f4f6; color: #9ca3af; cursor: not-allowed; }
        .botao-avancar { background-color: #4f46e5; color: white; }
        .botao-finalizar { background-color: #10b981; color: white; }
        @media (max-width: 768px) {
          body { margin: 0; padding-bottom: 100px; }
          .layout-prova { flex-direction: column; gap: 0; padding-bottom: 90px; }
          .coluna-mapa { flex: none; width: 100%; position: sticky; top: 0; z-index: 100; padding: 10px 15px; border-radius: 0; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
          .grid-mapa { display: flex; overflow-x: auto; padding-bottom: 5px; scrollbar-width: none; }
          .grid-mapa button { flex: 0 0 40px; height: 40px; font-size: 14px; } 
          .legenda-mapa, .botao-enviar-mapa { display: none; }
          .titulo-mapa { font-size: 14px; margin-bottom: 8px !important; }
          .coluna-questao { width: 100%; padding: 20px 15px 110px 15px; border-radius: 0; box-shadow: none; }
          .botoes-navegacao { position: fixed; bottom: 0; left: 0; width: 100%; background: white; padding: 15px; box-shadow: 0 -4px 10px rgba(0,0,0,0.1); z-index: 100; margin-top: 0 !important; border-top: none !important; }
          .botao-nav { padding: 14px; font-size: 16px; flex: 1; margin: 0 5px; min-width: auto; }
        }
      `}</style>

      {/* CABEÇALHO GLOBAL */}
      <div style={{ maxWidth: '1200px', margin: '0 auto 20px auto', backgroundColor: 'white', padding: '15px 20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
        <div>
          <h1 style={{ margin: '0 0 5px 0', color: '#1f2937', fontSize: '20px' }}>{avaliacao.nome}</h1>
          {(etapa === 'prova' || etapa === 'finalizada') && (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ backgroundColor: '#eff6ff', color: '#1e40af', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold' }}>
                👤 Aluno(a): {modoAcessoLogin ? (usuarioLogado?.displayName || usuarioLogado?.email) : alunoNome} {turmaSelecionada && `• Turma: ${turmaSelecionada}`}
              </span>
              {statusRascunho && (
                <span style={{ backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 'bold' }}>
                  💾 {statusRascunho}
                </span>
              )}
            </div>
          )}
        </div>

        {etapa === 'prova' && avaliacao.tempoLimite > 0 && (
          <div style={{ padding: '8px 16px', borderRadius: '8px', backgroundColor: tempoRestante <= 300 ? '#fef2f2' : '#f0fdf4', border: '2px solid', borderColor: tempoRestante <= 300 ? '#ef4444' : '#22c55e', color: tempoRestante <= 300 ? '#b91c1c' : '#15803d', fontWeight: 'bold', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>⏱️ Tempo Restante:</span>
            <span>{formatarTempo(tempoRestante)}</span>
          </div>
        )}
      </div>

      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

        {/* TELA DE IDENTIFICAÇÃO DO ALUNO */}
        {etapa === 'acesso' && (
          <div style={{ maxWidth: '550px', margin: '30px auto', backgroundColor: 'white', padding: '30px', borderRadius: '12px', boxShadow: '0 4px 10px rgba(0,0,0,0.05)', textAlign: 'center' }}>

            <div style={{ display: 'inline-block', padding: '6px 12px', borderRadius: '20px', backgroundColor: modoAcessoLogin ? '#f3e8ff' : '#dcfce7', color: modoAcessoLogin ? '#6b21a8' : '#15803d', fontWeight: 'bold', fontSize: '13px', marginBottom: '15px' }}>
              {modoAcessoLogin ? '🔐 Acesso Exigindo Conta Google' : '🔓 Acesso Livre com Nome Completo'}
            </div>

            <h2 style={{ color: '#4f46e5', margin: '0 0 20px 0' }}>Identificação do Estudante</h2>

            <form onSubmit={submeterIdentificacao} style={{ display: 'flex', flexDirection: 'column', gap: '18px', textAlign: 'left' }}>

              <div>
                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px', color: '#374151', fontSize: '14px' }}>
                  🏫 Sua Turma: <span style={{ color: '#ef4444' }}>*</span>
                </label>

                {turmas.length > 0 ? (
                  <select value={turmaSelecionada} onChange={(e) => setTurmaSelecionada(e.target.value)} required style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '16px', backgroundColor: '#fff', color: '#1f2937' }}>
                    <option value="">-- Selecione sua Turma --</option>
                    {turmas.map(t => <option key={t.id} value={t.nome}>{t.nome}</option>)}
                  </select>
                ) : (
                  <input type="text" placeholder="Digite sua Turma (ex: 3º Ano A)" value={turmaSelecionada} onChange={(e) => setTurmaSelecionada(e.target.value)} required style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '16px', boxSizing: 'border-box' }} />
                )}
              </div>

              {modoAcessoLogin ? (
                <div>
                  <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px', color: '#374151', fontSize: '14px' }}>
                    🔐 Autenticação do Estudante: <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  {usuarioLogado ? (
                    <div style={{ backgroundColor: '#f0fdf4', padding: '15px', borderRadius: '8px', border: '1px solid #bbf7d0', textAlign: 'center' }}>
                      <p style={{ margin: '0 0 4px 0', color: '#166534', fontWeight: 'bold', fontSize: '13px' }}>✅ Autenticado no Google:</p>
                      <p style={{ margin: '0 0 2px 0', color: '#15803d', fontWeight: 'bold', fontSize: '15px' }}>{usuarioLogado.displayName || usuarioLogado.email}</p>
                      <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#166534' }}>{usuarioLogado.email}</p>
                      <button type="button" onClick={sairDaConta} style={{ padding: '6px 12px', backgroundColor: 'transparent', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                        Trocar de Conta Google
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={fazerLoginComGoogle} style={{ width: '100%', padding: '14px', backgroundColor: 'white', color: '#374151', border: '1px solid #d1d5db', borderRadius: '8px', fontWeight: 'bold', fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                      <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google Logo" style={{ width: '20px', height: '20px' }} />
                      Fazer Login com Conta Google
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '6px', color: '#374151', fontSize: '14px' }}>
                    👤 Nome Completo do Aluno: <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input type="text" placeholder="Digite seu Nome Completo" value={alunoNome} onChange={(e) => setAlunoNome(e.target.value)} required style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '16px', boxSizing: 'border-box' }} />
                </div>
              )}

              {avaliacao.tempoLimite > 0 && (
                <div style={{ backgroundColor: '#eff6ff', padding: '12px', borderRadius: '6px', border: '1px solid #bfdbfe', color: '#1e40af', fontSize: '13px' }}>
                  ⏱️ <strong>Atenção:</strong> Esta prova possui tempo limite de <strong>{avaliacao.tempoLimite} minutos</strong>.
                </div>
              )}

              <button type="submit" disabled={modoAcessoLogin && !usuarioLogado} style={{ padding: '14px', backgroundColor: (modoAcessoLogin && !usuarioLogado) ? '#9ca3af' : '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '16px', cursor: (modoAcessoLogin && !usuarioLogado) ? 'not-allowed' : 'pointer', marginTop: '10px' }}>
                Entrar em Tela Cheia e Iniciar Prova
              </button>
            </form>

            <p style={{ color: '#ef4444', fontSize: '13px', marginTop: '15px', fontWeight: 'bold' }}>⚠️ O modo tela cheia é obrigatório.</p>
          </div>
        )}

        {/* TELA DE RESULTADO APÓS ENVIAR A PROVA (USA COMPONENTE REUSÁVEL) */}
        {etapa === 'finalizada' && (() => {
          if (avaliacao.exibirGabarito === false) {
            return (
              <div style={{ maxWidth: '650px', margin: '40px auto', backgroundColor: 'white', padding: '40px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.08)', textAlign: 'center' }}>
                <div style={{ fontSize: '60px', marginBottom: '15px' }}>🎉</div>
                <h2 style={{ color: '#10b981', marginTop: 0, fontSize: '26px' }}>Prova Enviada com Sucesso!</h2>
                <p style={{ color: '#4b5563', fontSize: '16px', lineHeight: '1.6', marginBottom: '25px' }}>
                  Sua avaliação foi registrada no sistema. Por decisão do professor, as notas e a correção detalhada serão disponibilizadas após o encerramento do prazo geral da avaliação.
                </p>
                <div style={{ backgroundColor: '#f3f4f6', padding: '15px', borderRadius: '8px', color: '#6b7280', fontSize: '14px' }}>
                  Você já pode fechar esta página com segurança.
                </div>
              </div>
            );
          }

          const listaBase = questoesOriginais.length > 0 ? questoesOriginais : questoes;
          let acertosCount = 0;
          listaBase.forEach((q) => {
            if (q.tipo !== 'discursiva' && respostasAluno[q.id] === q.respostaCorreta) {
              acertosCount++;
            }
          });

          const notaCalculada = listaBase.length > 0 ? Number(((acertosCount / listaBase.length) * 10).toFixed(1)) : 0;
          const modoAcesso = avaliacao.modoAcesso || 'livre';
          const nomeFinal = (modoAcesso === 'login' || modoAcesso === 'restrito') ? (usuarioLogado?.displayName || usuarioLogado?.email) : alunoNome;

          const submissaoObjeto = {
            alunoNome: nomeFinal,
            turmaNome: turmaSelecionada.trim() || 'Geral',
            respostas: respostasAluno,
            nota: notaCalculada,
            acertos: acertosCount,
            relatorioAntiCola: {
              totalInfracoes: alertas,
              eventos: eventosAntiCola
            }
          };

          return (
            <div style={{ maxWidth: '850px', margin: '0 auto', backgroundColor: 'white', padding: '30px', borderRadius: '12px', boxShadow: '0 4px 10px rgba(0,0,0,0.05)' }}>
              <RelatorioSubmissao
                submissao={submissaoObjeto}
                questoes={listaBase}
                avaliacao={avaliacao}
                modo="aluno"
                onImprimir={() => window.print()}
              />
            </div>
          );
        })()}

        {/* PROVA EM ANDAMENTO */}
        {etapa === 'prova' && questaoAtiva && !telaBloqueada && (
          <div className="layout-prova">

            <div className="coluna-mapa">
              <h3 className="titulo-mapa" style={{ marginTop: 0, color: '#374151', fontSize: '16px', borderBottom: '1px solid #eee', paddingBottom: '10px', marginBottom: '15px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Mapa da Prova</span>
                <span style={{ fontSize: '12px', color: '#666', fontWeight: 'normal' }}>{questoes.length} questões</span>
              </h3>

              <div className="grid-mapa">
                {questoes.map((q, idx) => {
                  const isRespondida = !!respostasAluno[q.id];
                  const isAtual = idx === questaoAtual;
                  let bg = isRespondida ? '#10b981' : '#f3f4f6';
                  let cor = isRespondida ? 'white' : '#4b5563';
                  let borda = isAtual ? '3px solid #4f46e5' : '3px solid transparent';

                  return (
                    <button key={q.id} onClick={() => setQuestaoAtual(idx)} style={{ width: '100%', aspectRatio: '1/1', borderRadius: '50%', backgroundColor: bg, color: cor, border: borda, fontWeight: 'bold', fontSize: '15px', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 0 }}>
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <hr className="legenda-mapa" style={{ margin: '20px 0', borderColor: '#e5e7eb' }} />

              <button onClick={finalizarProva} className="botao-enviar-mapa" style={{ width: '100%', padding: '12px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', fontSize: '15px' }}>
                ✅ Enviar Prova
              </button>
            </div>

            <div className="coluna-questao">

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 style={{ margin: 0, color: '#4f46e5' }}>
                  Questão {questaoAtual + 1}
                  <span style={{ fontSize: '13px', marginLeft: '10px', color: '#6b7280', fontWeight: 'normal' }}>
                    ({questaoAtiva.tipo === 'discursiva' ? '✏️ Questão Subjetiva' : '🔘 Múltipla Escolha'})
                  </span>
                </h2>
              </div>

              <div className="quill-content" style={{ fontSize: '17px', lineHeight: '1.6', marginBottom: '30px' }} dangerouslySetInnerHTML={{ __html: questaoAtiva.enunciado }} />

              {questaoAtiva.tipo === 'discursiva' ? (
                <div>
                  <label style={{ display: 'block', fontWeight: 'bold', color: '#374151', marginBottom: '8px', fontSize: '15px' }}>
                    Sua Resposta:
                  </label>
                  <textarea
                    rows="6"
                    placeholder="Digite aqui a sua resposta completa..."
                    value={respostasAluno[questaoAtiva.id] || ''}
                    onChange={(e) => marcarResposta(questaoAtiva.id, e.target.value)}
                    style={{ width: '100%', padding: '15px', borderRadius: '8px', border: '2px solid #cbd5e1', fontSize: '16px', lineHeight: '1.5', boxSizing: 'border-box', outline: 'none' }}
                  />
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {Object.entries(questaoAtiva.opcoes || {})
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([letra, texto]) => {
                      const letraOriginal = questaoAtiva.mapaExibicaoParaOriginal ? questaoAtiva.mapaExibicaoParaOriginal[letra] : letra;
                      const isSelecionada = respostasAluno[questaoAtiva.id] === letraOriginal;

                      return (
                        <label key={letra} style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '16px', border: '2px solid', borderColor: isSelecionada ? '#4f46e5' : '#e5e7eb', borderRadius: '8px', cursor: 'pointer', backgroundColor: isSelecionada ? '#f5f7ff' : '#fff', transition: 'all 0.2s', wordBreak: 'break-word' }}>
                          <input type="radio" name={`questao-${questaoAtiva.id}`} value={letraOriginal} checked={isSelecionada} onChange={() => marcarResposta(questaoAtiva.id, letra)} style={{ transform: 'scale(1.4)', cursor: 'pointer', margin: 0, flexShrink: 0 }} />
                          <strong style={{ color: isSelecionada ? '#4f46e5' : '#4b5563', fontSize: '16px', whiteSpace: 'nowrap', flexShrink: 0 }}>{letra})</strong>
                          <span className="quill-content opcao-conteudo" style={{ color: '#111827', fontSize: '16px' }} dangerouslySetInnerHTML={{ __html: texto }} />
                        </label>
                      );
                    })}
                </div>
              )}

              <div className="botoes-navegacao">
                <button onClick={irParaAnterior} disabled={questaoAtual === 0} className="botao-nav botao-anterior">⬅ Anterior</button>
                {questaoAtual < questoes.length - 1 ? (
                  <button onClick={irParaProxima} className="botao-nav botao-avancar">Avançar ➡</button>
                ) : (
                  <button onClick={finalizarProva} className="botao-nav botao-finalizar">✅ Finalizar</button>
                )}
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default Prova;