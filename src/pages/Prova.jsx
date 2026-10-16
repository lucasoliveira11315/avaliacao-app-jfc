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

      setQuestoesOriginais(listaQuestoes);

      if (dadosAvaliacao.embaralharQuestoes) {
        listaQuestoes = embaralharArray(listaQuestoes);
      }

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

  const fazerLoginComGoogle = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Erro no login Google:", error);
      alert("Falha ao realizar login com a Conta Google. Tente novamente.");
    }
  };

  const fazerLogout = async () => {
    try {
      await signOut(auth);
      setAlunoNome('');
    } catch (error) {
      console.error("Erro no logout:", error);
    }
  };

  const registrarInfracao = (tipo, detalhes) => {
    if (provaFinalizadaRef.current) return;

    const novoEvento = {
      id: Date.now(),
      horario: new Date().toLocaleTimeString('pt-BR'),
      tipo,
      detalhes
    };

    setEventosAntiCola(prev => [...prev, novoEvento]);

    setAlertas(prevAlertas => {
      const proximoAlerta = prevAlertas + 1;
      const limite = avaliacao?.limiteAlertas || 3;

      if (proximoAlerta >= limite) {
        setTelaBloqueada(true);
        telaBloqueadaRef.current = true;
        setToast(`🚨 Bloqueio por excesso de infrações! Você atingiu ${proximoAlerta}/${limite} alertas.`);
      } else {
        setToast(`⚠️ Alerta (${proximoAlerta}/${limite}): ${detalhes}`);
      }

      return proximoAlerta;
    });

    setTimeout(() => setToast(null), 5000);
  };

  useEffect(() => {
    if (etapa !== 'prova') return;

    const tratarMudancaVisibilidade = () => {
      if (document.hidden) {
        registrarInfracao("Saída de Aba/Janela", "O estudante trocou de aba ou minimizou o navegador.");
      }
    };

    const tratarPerdaFoco = () => {
      if (!telaBloqueadaRef.current) {
        registrarInfracao("Perda de Foco", "O estudante clicou fora da janela do teste.");
      }
    };

    const tratarMudancaTelaCheia = () => {
      if (!document.fullscreenElement && !telaBloqueadaRef.current) {
        registrarInfracao("Saída da Tela Cheia", "O estudante saiu do modo de tela cheia obrigatório.");
      }
    };

    const bloquearTeclasComando = (e) => {
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) ||
        (e.ctrlKey && (e.key === 'u' || e.key === 'c' || e.key === 'v' || e.key === 'a'))
      ) {
        e.preventDefault();
        registrarInfracao("Atalho Bloqueado", `Tentativa de utilizar atalho do teclado (${e.key}).`);
      }
    };

    const bloquearMenuContexto = (e) => {
      e.preventDefault();
      registrarInfracao("Clique Direito", "Tentativa de abrir menu suspenso do botão direito.");
    };

    document.addEventListener("visibilitychange", tratarMudancaVisibilidade);
    window.addEventListener("blur", tratarPerdaFoco);
    document.addEventListener("fullscreenchange", tratarMudancaTelaCheia);
    window.addEventListener("keydown", bloquearTeclasComando);
    document.addEventListener("contextmenu", bloquearMenuContexto);

    return () => {
      document.removeEventListener("visibilitychange", tratarMudancaVisibilidade);
      window.removeEventListener("blur", tratarPerdaFoco);
      document.removeEventListener("fullscreenchange", tratarMudancaTelaCheia);
      window.removeEventListener("keydown", bloquearTeclasComando);
      document.removeEventListener("contextmenu", bloquearMenuContexto);
    };
  }, [etapa, avaliacao]);

  useEffect(() => {
    if (etapa !== 'prova' || !tempoRestante) return;

    if (tempoRestante <= 0) {
      alert("⏰ O tempo limite esgotou! Suas respostas serão enviadas automaticamente.");
      finalizarProva();
      return;
    }

    const timer = setInterval(() => {
      setTempoRestante(prev => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [etapa, tempoRestante]);

  const obterChaveRascunho = () => `rascunho_prova_${id}_${alunoNome.trim().toLowerCase()}`;

  useEffect(() => {
    if (etapa === 'prova' && Object.keys(respostasAluno).length > 0) {
      const chave = obterChaveRascunho();
      localStorage.setItem(chave, JSON.stringify(respostasAluno));
      setStatusRascunho('🟢 Progresso salvo automaticamente');
      const t = setTimeout(() => setStatusRascunho(''), 3000);
      return () => clearTimeout(t);
    }
  }, [respostasAluno, etapa]);

  const tentarEntrarEmTelaCheia = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (e) {
      console.warn("Não foi possível solicitar tela cheia automaticamente:", e);
    }
  };

  const iniciarProva = async () => {
    const nomeFinal = usuarioLogado ? (usuarioLogado.displayName || usuarioLogado.email) : alunoNome.trim();

    if (!nomeFinal) {
      alert("Por favor, digite seu nome completo ou faça login.");
      return;
    }

    if (turmas.length > 0 && !turmaSelecionada) {
      alert("Por favor, selecione a sua turma antes de continuar.");
      return;
    }

    await tentarEntrarEmTelaCheia();

    const chave = `rascunho_prova_${id}_${nomeFinal.toLowerCase()}`;
    const rascunhoSalvo = localStorage.getItem(chave);
    if (rascunhoSalvo) {
      try {
        const respostas = JSON.parse(rascunhoSalvo);
        if (respostas && typeof respostas === 'object' && Object.keys(respostas).length > 0) {
          setRespostasAluno(respostas);
        }
      } catch (e) {
        console.error("Erro ao carregar rascunho:", e);
      }
    }

    if (avaliacao.tempoLimite) {
      setTempoRestante(avaliacao.tempoLimite * 60);
    }

    setEtapa('prova');
  };

  const marcarResposta = (questaoId, letraExibida, questaoObj) => {
    let valorParaSalvar = letraExibida;
    if (questaoObj.tipo !== 'discursiva' && questaoObj.mapaExibicaoParaOriginal) {
      valorParaSalvar = questaoObj.mapaExibicaoParaOriginal[letraExibida] || letraExibida;
    }

    setRespostasAluno(prev => ({
      ...prev,
      [questaoId]: valorParaSalvar
    }));
  };

  const finalizarProva = async () => {
    provaFinalizadaRef.current = true;
    const qtdRespondidas = Object.keys(respostasAluno).length;
    
    if (qtdRespondidas < questoes.length && !telaBloqueada) {
      const confirma = window.confirm(`Você respondeu ${qtdRespondidas} de ${questoes.length} questões. Deseja finalizar e enviar mesmo assim?`);
      if (!confirma) {
        provaFinalizadaRef.current = false;
        return;
      }
    }

    setCarregando(true);

    try {
      let acertosCount = 0;
      let temDiscursiva = false;

      questoesOriginais.forEach(q => {
        if (q.tipo === 'discursiva') {
          temDiscursiva = true;
        } else {
          const resp = respostasAluno[q.id];
          if (resp === q.respostaCorreta) {
            acertosCount++;
          }
        }
      });

      const totalQuestoesCount = questoesOriginais.length;
      const pesoPorQuestao = 10 / totalQuestoesCount;
      const notaCalculada = Number((acertosCount * pesoPorQuestao).toFixed(1));

      const nomeFinal = usuarioLogado ? (usuarioLogado.displayName || usuarioLogado.email) : alunoNome.trim();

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
        totalQuestoes: questoesOriginais.length,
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

      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }

      setEtapa('finalizado');
    } catch (err) {
      console.error(err);
      alert("Erro ao enviar suas respostas. Verifique a conexão.");
      provaFinalizadaRef.current = false;
    } finally {
      setCarregando(false);
    }
  };

  const formatarTempo = (segundos) => {
    const mins = Math.floor(segundos / 60);
    const segs = segundos % 60;
    return `${mins}:${segs < 10 ? '0' : ''}${segs}`;
  };

  if (carregando) {
    return (
      <div style={{ textAlign: 'center', marginTop: '100px', fontFamily: 'sans-serif' }}>
        <h2>⏳ Carregando prova...</h2>
      </div>
    );
  }

  if (erro) {
    return (
      <div style={{ textAlign: 'center', marginTop: '80px', color: '#dc2626', padding: '20px', fontFamily: 'sans-serif' }}>
        <h2>{erro}</h2>
      </div>
    );
  }

  if (etapa === 'acesso') {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', fontFamily: 'sans-serif' }}>
        <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', maxWidth: '500px', width: '100%' }}>
          <h2 style={{ color: '#111827', marginTop: 0, fontSize: '22px' }}>{avaliacao.nome}</h2>
          
          <div style={{ backgroundColor: '#eff6ff', borderLeft: '4px solid #3b82f6', padding: '12px 16px', borderRadius: '4px', marginBottom: '20px' }}>
            <p style={{ margin: 0, fontSize: '14px', color: '#1e40af' }}>
              <strong>📋 Informações da Avaliação:</strong><br/>
              • Total de Questões: {questoes.length}<br/>
              {avaliacao.tempoLimite ? `• Tempo Máximo: ${avaliacao.tempoLimite} minutos\n` : ''}
              • Monitoramento Ativo: Mantenha em tela cheia durante todo o exame.
            </p>
          </div>

          {!usuarioLogado ? (
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold', fontSize: '14px', color: '#374151' }}>
                Digite seu Nome Completo:
              </label>
              <input 
                type="text" 
                placeholder="Ex: João da Silva" 
                value={alunoNome} 
                onChange={(e) => setAlunoNome(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '15px', boxSizing: 'border-box' }}
              />
              
              <div style={{ textAlign: 'center', margin: '15px 0', color: '#9ca3af', fontSize: '13px' }}>— OU —</div>

              <button 
                onClick={fazerLoginComGoogle}
                style={{ width: '100%', padding: '10px', backgroundColor: 'white', color: '#374151', border: '1px solid #d1d5db', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" style={{ width: '18px' }} />
                Entrar com Conta Google
              </button>
            </div>
          ) : (
            <div style={{ marginBottom: '20px', backgroundColor: '#f9fafb', padding: '12px', borderRadius: '6px', border: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '12px', color: '#6b7280', display: 'block' }}>Identificado como:</span>
                <strong style={{ color: '#111827', fontSize: '14px' }}>{usuarioLogado.displayName || usuarioLogado.email}</strong>
              </div>
              <button onClick={fazerLogout} style={{ backgroundColor: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>Trocar</button>
            </div>
          )}

          {turmas.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: 'bold', fontSize: '14px', color: '#374151' }}>
                Selecione a sua Turma:
              </label>
              <select 
                value={turmaSelecionada}
                onChange={(e) => setTurmaSelecionada(e.target.value)}
                style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '14px', backgroundColor: 'white' }}
              >
                <option value="">-- Clique para escolher --</option>
                {turmas.map(t => <option key={t.id} value={t.nome}>{t.nome}</option>)}
              </select>
            </div>
          )}

          <button 
            onClick={iniciarProva}
            style={{ width: '100%', padding: '12px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer' }}
          >
            🚀 Iniciar Avaliação
          </button>
        </div>
      </div>
    );
  }

  if (etapa === 'finalizado') {
    let acertosCalculados = 0;
    questoesOriginais.forEach(q => {
      if (q.tipo !== 'discursiva') {
        const resp = respostasAluno[q.id];
        if (resp === q.respostaCorreta) acertosCalculados++;
      }
    });

    const totalQ = questoesOriginais.length;
    const notaExibida = (acertosCalculados * (10 / totalQ)).toFixed(1);

    const submissaoObjeto = {
      alunoNome: alunoNome || usuarioLogado?.displayName,
      turmaNome: turmaSelecionada || 'Geral',
      respostas: respostasAluno,
      nota: notaExibida,
      acertos: acertosCalculados,
      relatorioAntiCola: {
        totalInfracoes: alertas,
        eventos: eventosAntiCola
      }
    };

    return (
      <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', padding: '30px 20px', fontFamily: 'sans-serif' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0, color: '#1e293b' }}>{avaliacao.nome}</h2>
              <span style={{ fontSize: '13px', color: '#64748b' }}>👤 Aluno(a): {alunoNome || usuarioLogado?.displayName} • Turma: {turmaSelecionada || 'Geral'}</span>
            </div>
            <button onClick={() => window.print()} style={{ padding: '8px 16px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
              🖨️ Imprimir Relatório
            </button>
          </div>

          <div style={{ backgroundColor: 'white', padding: '30px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '25px' }}>
            <RelatorioSubmissao
              submissao={submissaoObjeto}
              questoes={questoesOriginais}
              avaliacao={avaliacao}
              modo="aluno"
            />
          </div>

        </div>
      </div>
    );
  }

  const questaoAtiva = questoes[questaoAtual];

  return (
    <div style={{ backgroundColor: '#f3f4f6', minHeight: '100vh', padding: '15px', fontFamily: 'sans-serif', userSelect: 'none' }}>
      
      {toast && (
        <div style={{ position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)', backgroundColor: '#dc2626', color: 'white', padding: '12px 24px', borderRadius: '8px', fontWeight: 'bold', boxShadow: '0 4px 12px rgba(0,0,0,0.2)', zIndex: 9999 }}>
          {toast}
        </div>
      )}

      {telaBloqueada && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.95)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 10000, color: 'white', padding: '20px', textAlign: 'center' }}>
          <h1 style={{ fontSize: '36px', color: '#ef4444', marginBottom: '10px' }}>⛔ Acesso Bloqueado</h1>
          <p style={{ fontSize: '18px', maxWidth: '600px', color: '#cbd5e1', marginBottom: '30px' }}>
            Sua prova foi bloqueada temporariamente porque você excedeu o limite máximo de {avaliacao.limiteAlertas} alertas de monitoramento anti-cola.
          </p>
          <button 
            onClick={finalizarProva}
            style={{ padding: '14px 28px', backgroundColor: '#dc2626', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer' }}
          >
            📤 Entregar Prova Agora
          </button>
        </div>
      )}

      <div style={{ maxWidth: '1000px', margin: '0 auto 15px auto', backgroundColor: 'white', padding: '15px 20px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h3 style={{ margin: 0, color: '#111827' }}>{avaliacao.nome}</h3>
          <span style={{ fontSize: '13px', color: '#6b7280' }}>Aluno: {alunoNome || usuarioLogado?.displayName}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          {statusRascunho && <span style={{ fontSize: '12px', color: '#059669', fontWeight: 'bold' }}>{statusRascunho}</span>}

          {tempoRestante !== null && (
            <div style={{ backgroundColor: tempoRestante < 300 ? '#fee2e2' : '#f3f4f6', color: tempoRestante < 300 ? '#dc2626' : '#1f2937', padding: '6px 12px', borderRadius: '6px', fontWeight: 'bold', fontSize: '14px' }}>
              ⏱️ {formatarTempo(tempoRestante)}
            </div>
          )}

          <div style={{ backgroundColor: alertas > 0 ? '#fef2f2' : '#f0fdf4', color: alertas > 0 ? '#991b1b' : '#166534', padding: '6px 12px', borderRadius: '6px', fontWeight: 'bold', fontSize: '13px', border: '1px solid', borderColor: alertas > 0 ? '#fca5a5' : '#bbf7d0' }}>
            🛡️ Alertas: {alertas}/{avaliacao.limiteAlertas}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 260px', gap: '15px' }}>
        
        <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
          {questaoAtiva && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', borderBottom: '1px solid #e5e7eb', paddingBottom: '10px' }}>
                <span style={{ fontWeight: 'bold', color: '#2563eb', fontSize: '15px' }}>
                  Questão {questaoAtual + 1} de {questoes.length}
                </span>
                <span style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '4px', backgroundColor: questaoAtiva.tipo === 'discursiva' ? '#fef3c7' : '#e0e7ff', color: questaoAtiva.tipo === 'discursiva' ? '#92400e' : '#3730a3', fontWeight: 'bold' }}>
                  {questaoAtiva.tipo === 'discursiva' ? '✏️ Subjetiva' : '🔘 Múltipla Escolha'}
                </span>
              </div>

              <div style={{ fontSize: '16px', color: '#1f2937', marginBottom: '20px', lineHeight: '1.5' }} dangerouslySetInnerHTML={{ __html: questaoAtiva.enunciado }} />

              {questaoAtiva.tipo === 'discursiva' ? (
                <div>
                  <label style={{ display: 'block', fontWeight: 'bold', fontSize: '14px', color: '#374151', marginBottom: '8px' }}>
                    Sua Resposta:
                  </label>
                  <textarea 
                    rows={6}
                    placeholder="Digite aqui a sua resposta completa..."
                    value={respostasAluno[questaoAtiva.id] || ''}
                    onChange={(e) => marcarResposta(questaoAtiva.id, e.target.value, questaoAtiva)}
                    style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '14px', fontFamily: 'sans-serif', boxSizing: 'border-box' }}
                  />
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {Object.entries(questaoAtiva.opcoes || {}).map(([letra, texto]) => {
                    const letraOriginal = questaoAtiva.mapaExibicaoParaOriginal ? questaoAtiva.mapaExibicaoParaOriginal[letra] : letra;
                    const isSelecionada = respostasAluno[questaoAtiva.id] === letraOriginal;

                    return (
                      <label 
                        key={letra}
                        onClick={() => marcarResposta(questaoAtiva.id, letra, questaoAtiva)}
                        style={{ display: 'flex', alignItems: 'center', padding: '12px 15px', borderRadius: '8px', border: '2px solid', borderColor: isSelecionada ? '#2563eb' : '#e5e7eb', backgroundColor: isSelecionada ? '#eff6ff' : 'white', cursor: 'pointer', transition: 'all 0.1s ease' }}
                      >
                        <input 
                          type="radio" 
                          name={`questao-${questaoAtiva.id}`} 
                          value={letraOriginal}
                          checked={isSelecionada}
                          onChange={() => {}} 
                          style={{ marginRight: '12px' }}
                        />
                        <strong style={{ marginRight: '8px', color: isSelecionada ? '#1d4ed8' : '#374151' }}>{letra})</strong>
                        <span style={{ color: '#1f2937', fontSize: '15px' }}>{texto}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '30px', paddingTop: '15px', borderTop: '1px solid #e5e7eb' }}>
                <button 
                  disabled={questaoAtual === 0}
                  onClick={() => setQuestaoAtual(prev => prev - 1)}
                  style={{ padding: '10px 18px', backgroundColor: questaoAtual === 0 ? '#f3f4f6' : '#e5e7eb', color: questaoAtual === 0 ? '#9ca3af' : '#374151', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: questaoAtual === 0 ? 'not-allowed' : 'pointer' }}
                >
                  ⬅ Anterior
                </button>

                {questaoAtual < questoes.length - 1 ? (
                  <button 
                    onClick={() => setQuestaoAtual(prev => prev + 1)}
                    style={{ padding: '10px 18px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    Próxima ➡
                  </button>
                ) : (
                  <button 
                    onClick={finalizarProva}
                    style={{ padding: '10px 20px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}
                  >
                    ✅ Finalizar
                  </button>
                )}
              </div>

            </div>
          )}
        </div>

        <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', height: 'fit-content' }}>
          <h4 style={{ margin: '0 0 12px 0', color: '#111827', fontSize: '14px' }}>🗺️ Navegador de Questões</h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '20px' }}>
            {questoes.map((q, idx) => {
              const isRespondida = !!respostasAluno[q.id];
              const isAtual = idx === questaoAtual;

              let bg = '#f3f4f6';
              let color = '#4b5563';
              let border = '1px solid #d1d5db';

              if (isRespondida) { bg = '#dcfce7'; color = '#15803d'; border = '1px solid #86efac'; }
              if (isAtual) { border = '2px solid #2563eb'; color = '#1d4ed8'; }

              return (
                <button
                  key={q.id}
                  onClick={() => setQuestaoAtual(idx)}
                  style={{ padding: '8px 0', backgroundColor: bg, color, border, borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button 
            onClick={finalizarProva}
            style={{ width: '100%', padding: '10px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '14px', cursor: 'pointer' }}
          >
            ✅ Finalizar e Enviar
          </button>
        </div>

      </div>

    </div>
  );
}

export default Prova;