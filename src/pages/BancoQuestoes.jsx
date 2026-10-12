import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, getDocs, doc, deleteDoc, updateDoc, addDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

function BancoQuestoes() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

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
  const [novaQuestao, setNovaQuestao] = useState({
    enunciado: '', opcoes: { A: '', B: '', C: '', D: '' }, respostaCorreta: 'A', avaliacaoId: ''
  });

  // ESTADOS DE CONFIGURAÇÃO E SEGURANÇA DA AVALIAÇÃO
  const [modalCompartilhar, setModalCompartilhar] = useState(false);
  const [modoAcessoConfig, setModoAcessoConfig] = useState('livre');
  const [limiteAlertasConfig, setLimiteAlertasConfig] = useState(3);
  const [tempoLimiteConfig, setTempoLimiteConfig] = useState(0); // Em minutos (0 = ilimitado)
  const [dataInicioConfig, setDataInicioConfig] = useState('');
  const [dataFimConfig, setDataFimConfig] = useState('');
  const [embaralharQuestoesConfig, setEmbaralharQuestoesConfig] = useState(false);
  const [embaralharOpcoesConfig, setEmbaralharOpcoesConfig] = useState(false);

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
      
      listaQuestoes.sort((a, b) => b.dataCriacao.toMillis() - a.dataCriacao.toMillis());
      setQuestoes(listaQuestoes);
    } catch (erro) {
      console.error(erro);
    } finally {
      setCarregando(false);
    }
  };

  const abrirModalCompartilhar = () => {
    setModoAcessoConfig(filtroAtual.modoAcesso || 'livre');
    setLimiteAlertasConfig(filtroAtual.limiteAlertas || 3);
    setTempoLimiteConfig(filtroAtual.tempoLimite || 0);
    setDataInicioConfig(filtroAtual.dataInicio || '');
    setDataFimConfig(filtroAtual.dataFim || '');
    setEmbaralharQuestoesConfig(!!filtroAtual.embaralharQuestoes);
    setEmbaralharOpcoesConfig(!!filtroAtual.embaralharOpcoes);
    setModalCompartilhar(true);
  };

  const salvarModoAcesso = async () => {
    try {
      const dadosAtualizados = {
        modoAcesso: modoAcessoConfig,
        limiteAlertas: Number(limiteAlertasConfig),
        tempoLimite: Number(tempoLimiteConfig),
        dataInicio: dataInicioConfig,
        dataFim: dataFimConfig,
        embaralharQuestoes: embaralharQuestoesConfig,
        embaralharOpcoes: embaralharOpcoesConfig
      };

      await updateDoc(doc(db, "avaliacoes", filtroAtual.id), dadosAtualizados);
      
      setFiltroAtual({ ...filtroAtual, ...dadosAtualizados });
      buscarAvaliacoes(usuario.uid);
      alert("Configurações salvas com sucesso!");
      setModalCompartilhar(false);
    } catch (erro) {
      console.error(erro);
      alert("Erro ao salvar configurações.");
    }
  };

  const copiarLink = () => {
    const link = `${window.location.origin}/prova/${filtroAtual.id}`;
    navigator.clipboard.writeText(link);
    alert("Link copiado para a área de transferência!");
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
      await updateDoc(doc(db, "questoes", questaoEditada.id), { enunciado: questaoEditada.enunciado, opcoes: questaoEditada.opcoes, respostaCorreta: questaoEditada.respostaCorreta });
      setQuestoes(questoes.map(q => q.id === questaoEditada.id ? questaoEditada : q));
      setEditandoId(null);
    } catch (erro) { console.error(erro); }
  };

  const adicionarOpcao = (estado, setEstado) => {
    const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; const qtdAtual = Object.keys(estado.opcoes).length;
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
      const docRef = await addDoc(collection(db, "questoes"), {
        enunciado: novaQuestao.enunciado, opcoes: novaQuestao.opcoes, respostaCorreta: novaQuestao.respostaCorreta,
        avaliacaoId: novaQuestao.avaliacaoId || null, avaliacaoNome: avaliacaoSelecionadaObj ? avaliacaoSelecionadaObj.nome : null, professorId: usuario.uid, dataCriacao: new Date(), origem: 'manual_banco'
      });
      const questaoSalva = { id: docRef.id, ...novaQuestao, avaliacaoId: novaQuestao.avaliacaoId || null, avaliacaoNome: avaliacaoSelecionadaObj ? avaliacaoSelecionadaObj.nome : null };
      if (filtroAtual?.id === 'todas' || filtroAtual?.id === questaoSalva.avaliacaoId || (!questaoSalva.avaliacaoId && filtroAtual?.id === 'avulsas')) setQuestoes([questaoSalva, ...questoes]);
      setExibindoFormNova(false); setNovaQuestao({ enunciado: '', opcoes: { A: '', B: '', C: '', D: '' }, respostaCorreta: 'A', avaliacaoId: '' });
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
        await addDoc(collection(db, "questoes"), { enunciado: q.enunciado, opcoes: q.opcoes, respostaCorreta: q.respostaCorreta, avaliacaoId: docRefAv.id, avaliacaoNome: nome, professorId: usuario.uid, dataCriacao: new Date(), origem: 'copia_banco' });
      }
      setSelecionadas([]); buscarAvaliacoes(usuario.uid); 
    } catch (erro) { console.error(erro); }
  };

  const avaliacoesFiltradas = avaliacoes.filter(av => av.nome.toLowerCase().includes(buscaAvaliacao.toLowerCase()));
  const questoesFiltradas = questoes.filter(q => q.enunciado.toLowerCase().includes(termoBusca.toLowerCase()));
  const estiloBotaoFiltro = (idDoBotao) => ({ width: '100%', textAlign: 'left', padding: '12px', borderRadius: '6px', cursor: 'pointer', border: 'none', marginBottom: '8px', backgroundColor: filtroAtual?.id === idDoBotao ? '#eef2ff' : '#fff', color: filtroAtual?.id === idDoBotao ? '#4f46e5' : '#333', fontWeight: filtroAtual?.id === idDoBotao ? 'bold' : 'normal', borderLeft: filtroAtual?.id === idDoBotao ? '4px solid #4f46e5' : '1px solid #ddd', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' });

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1200px', margin: '0 auto', position: 'relative' }}>
      
      {/* MODAL COMPLETO DE CONFIGURAÇÃO DA AVALIAÇÃO */}
      {modalCompartilhar && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '15px' }}>
          <div style={{ backgroundColor: 'white', padding: '25px', borderRadius: '12px', width: '560px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>
            <h2 style={{ marginTop: 0, color: '#1e293b', fontSize: '20px' }}>⚙️ Configurações & Compartilhamento</h2>
            
            {/* MODO DE ACESSO */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
              <strong style={{ color: '#334155', fontSize: '14px' }}>Como os alunos acessarão esta prova?</strong>
              <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '12px', border: '1px solid', borderColor: modoAcessoConfig === 'livre' ? '#4f46e5' : '#e2e8f0', borderRadius: '8px', cursor: 'pointer', backgroundColor: modoAcessoConfig === 'livre' ? '#f5f7ff' : '#fff' }}>
                <input type="radio" name="modoAcesso" value="livre" checked={modoAcessoConfig === 'livre'} onChange={(e) => setModoAcessoConfig(e.target.value)} style={{ marginTop: '4px' }} />
                <div>
                  <strong style={{ display: 'block', color: '#1e293b', fontSize: '14px' }}>Acesso Livre (Nome Completo)</strong>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>O aluno digita o nome e faz a prova. Ideal para simulados rápidos.</span>
                </div>
              </label>

              <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '12px', border: '1px solid', borderColor: modoAcessoConfig === 'restrito' ? '#4f46e5' : '#e2e8f0', borderRadius: '8px', cursor: 'pointer', backgroundColor: modoAcessoConfig === 'restrito' ? '#f5f7ff' : '#fff' }}>
                <input type="radio" name="modoAcesso" value="restrito" checked={modoAcessoConfig === 'restrito'} onChange={(e) => setModoAcessoConfig(e.target.value)} style={{ marginTop: '4px' }} />
                <div>
                  <strong style={{ display: 'block', color: '#1e293b', fontSize: '14px' }}>Acesso Restrito (Login e Senha)</strong>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>O aluno deve logar com e-mail cadastrado. Garante a identidade.</span>
                </div>
              </label>
            </div>

            {/* TEMPO LIMITE E ANTI-COLA */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
              <div style={{ backgroundColor: '#eff6ff', padding: '12px', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '4px', color: '#1e40af', fontSize: '13px' }}>
                  ⏱️ Tempo Limite (Minutos)
                </label>
                <input 
                  type="number" 
                  min="0" 
                  max="300"
                  value={tempoLimiteConfig}
                  onChange={(e) => setTempoLimiteConfig(e.target.value)}
                  placeholder="0 = Ilimitado"
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #93c5fd', fontSize: '14px', boxSizing: 'border-box' }}
                />
                <span style={{ fontSize: '11px', color: '#3b82f6', marginTop: '4px', display: 'block' }}>0 = Sem cronômetro</span>
              </div>

              <div style={{ backgroundColor: '#fef2f2', padding: '12px', borderRadius: '8px', border: '1px solid #fca5a5' }}>
                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '4px', color: '#991b1b', fontSize: '13px' }}>
                  🛡️ Limite Alertas Anti-Cola
                </label>
                <input 
                  type="number" 
                  min="1" 
                  max="20"
                  value={limiteAlertasConfig}
                  onChange={(e) => setLimiteAlertasConfig(e.target.value)}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #f87171', fontSize: '14px', boxSizing: 'border-box' }}
                />
                <span style={{ fontSize: '11px', color: '#ef4444', marginTop: '4px', display: 'block' }}>Trocas de aba/saídas de tela</span>
              </div>
            </div>

            {/* AGENDAMENTO DE DATA E HORA */}
            <div style={{ backgroundColor: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
              <strong style={{ display: 'block', color: '#334155', fontSize: '13px', marginBottom: '8px' }}>📅 Agendamento da Prova (Opcional):</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Data/Hora Início:</span>
                  <input 
                    type="datetime-local" 
                    value={dataInicioConfig} 
                    onChange={(e) => setDataInicioConfig(e.target.value)}
                    style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                  />
                </div>
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Data/Hora Fim:</span>
                  <input 
                    type="datetime-local" 
                    value={dataFimConfig} 
                    onChange={(e) => setDataFimConfig(e.target.value)}
                    style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                  />
                </div>
              </div>
            </div>

            {/* EMBARALHAMENTO */}
            <div style={{ backgroundColor: '#f0fdf4', padding: '12px', borderRadius: '8px', border: '1px solid #bbf7d0', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <strong style={{ color: '#166534', fontSize: '13px' }}>🔀 Opções de Embaralhamento:</strong>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#15803d', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={embaralharQuestoesConfig} 
                  onChange={(e) => setEmbaralharQuestoesConfig(e.target.checked)}
                />
                Embaralhar a ordem das Questões para cada aluno
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#15803d', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={embaralharOpcoesConfig} 
                  onChange={(e) => setEmbaralharOpcoesConfig(e.target.checked)}
                />
                Embaralhar as alternativas (A, B, C, D) de cada questão
              </label>
            </div>

            {/* LINK DA PROVA */}
            <div style={{ backgroundColor: '#f9f9f9', padding: '12px', borderRadius: '8px', marginBottom: '20px', border: '1px dashed #ccc' }}>
              <strong style={{ display: 'block', marginBottom: '6px', fontSize: '12px', color: '#555' }}>Link Direto da Prova:</strong>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input type="text" readOnly value={`${window.location.origin}/prova/${filtroAtual.id}`} style={{ flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid #ccc', backgroundColor: '#fff', color: '#555', fontSize: '12px' }} />
                <button onClick={copiarLink} style={{ padding: '8px 14px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' }}>Copiar</button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button onClick={() => setModalCompartilhar(false)} style={{ padding: '10px 18px', borderRadius: '6px', border: '1px solid #ccc', backgroundColor: 'transparent', cursor: 'pointer', fontSize: '14px' }}>Cancelar</button>
              <button onClick={salvarModoAcesso} style={{ padding: '10px 18px', borderRadius: '6px', border: 'none', backgroundColor: '#10b981', color: 'white', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px' }}>💾 Salvar Configurações</button>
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
      <hr style={{ margin: '0 0 20px 0' }}/>

      {usuario ? (
        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
          
          <div style={{ width: '300px', backgroundColor: '#f9f9f9', padding: '15px', borderRadius: '8px', border: '1px solid #ddd' }}>
            <h2 style={{ fontSize: '16px', marginTop: 0, color: '#666' }}>Filtros Globais</h2>
            <button onClick={() => carregarQuestoes('todas')} style={estiloBotaoFiltro('todas')}>🌐 Todas as Questões</button>
            <button onClick={() => carregarQuestoes('avulsas')} style={estiloBotaoFiltro('avulsas')}>📌 Questões Avulsas</button>
            
            <hr style={{ margin: '15px 0', border: 'none', borderTop: '1px solid #ccc' }}/>
            <h2 style={{ fontSize: '16px', color: '#666' }}>Por Avaliação</h2>
            <input type="text" placeholder="🔍 Buscar avaliação..." value={buscaAvaliacao} onChange={(e) => setBuscaAvaliacao(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', marginBottom: '10px', boxSizing: 'border-box' }} />
            {avaliacoesFiltradas.map((av) => ( <button key={av.id} onClick={() => carregarQuestoes('avaliacao', av)} style={estiloBotaoFiltro(av.id)}>{av.nome}</button> ))}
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
                        <button 
                          onClick={abrirModalCompartilhar} 
                          style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#eff6ff', color: '#3b82f6', border: '1px solid #bfdbfe', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', flexShrink: 0 }}
                        >
                          ⚙️ Configurações / Link
                        </button>

                        <button 
                          onClick={() => navigate(`/resultados/${filtroAtual.id}`)} 
                          style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', flexShrink: 0 }}
                        >
                          📊 Ver Resultados / Provas
                        </button>
                      </>
                    )}

                    <button 
                      onClick={() => setExibindoFormNova(!exibindoFormNova)} 
                      style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px', flexShrink: 0 }}
                    >
                      {exibindoFormNova ? 'Cancelar' : '➕ Nova Questão Manual'}
                    </button>

                    {filtroAtual.tipo === 'avaliacao' && (
                      <button 
                        onClick={excluirAvaliacaoAtual} 
                        style={{ whiteSpace: 'nowrap', padding: '8px 12px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', flexShrink: 0 }}
                      >
                        🗑️ Excluir Avaliação
                      </button>
                    )}
                  </div>
                </div>

                {exibindoFormNova && (
                  <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #34d399', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
                    <h3 style={{ marginTop: 0, color: '#065f46' }}>Criar Questão</h3>
                    <div style={{ backgroundColor: 'white', marginBottom: '15px' }}><ReactQuill theme="snow" value={novaQuestao.enunciado} onChange={(val) => setNovaQuestao({...novaQuestao, enunciado: val})} /></div>
                    {Object.keys(novaQuestao.opcoes).map((letra) => (
                      <div key={letra} style={{ display: 'flex', gap: '10px', marginBottom: '8px', alignItems: 'center' }}>
                        <strong>{letra})</strong>
                        <input type="text" value={novaQuestao.opcoes[letra]} onChange={(e) => setNovaQuestao({...novaQuestao, opcoes: { ...novaQuestao.opcoes, [letra]: e.target.value }})} style={{ flex: 1, padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} />
                        {Object.keys(novaQuestao.opcoes).length > 2 && <button onClick={() => removerOpcaoEspecifica(letra, novaQuestao, setNovaQuestao)} style={{ padding: '8px 12px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>X</button>}
                      </div>
                    ))}
                    <button onClick={() => adicionarOpcao(novaQuestao, setNovaQuestao)} style={{ padding: '6px 12px', backgroundColor: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', marginTop: '10px', marginBottom: '20px' }}>+ Adicionar Alternativa</button>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <strong>Correta: </strong>
                        <select value={novaQuestao.respostaCorreta} onChange={(e) => setNovaQuestao({...novaQuestao, respostaCorreta: e.target.value})} style={{ padding: '6px', marginLeft: '10px', marginRight: '20px' }}>{Object.keys(novaQuestao.opcoes).map(letra => <option key={letra} value={letra}>{letra}</option>)}</select>
                        <strong>Vincular à Avaliação: </strong>
                        <select value={novaQuestao.avaliacaoId} onChange={(e) => setNovaQuestao({...novaQuestao, avaliacaoId: e.target.value})} style={{ padding: '6px', marginLeft: '10px' }}>
                          <option value="">-- Nenhuma (Avulsa) --</option>{avaliacoes.map(av => <option key={av.id} value={av.id}>{av.nome}</option>)}
                        </select>
                      </div>
                      <button onClick={salvarNovaQuestao} style={{ padding: '10px 20px', backgroundColor: '#059669', color: 'white', fontWeight: 'bold', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>💾 Salvar Questão</button>
                    </div>
                  </div>
                )}

                <input type="text" placeholder="🔍 Buscar palavra no enunciado..." value={termoBusca} onChange={(e) => setTermoBusca(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', marginBottom: '20px', boxSizing: 'border-box' }}/>

                {questoesFiltradas.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', padding: '10px', backgroundColor: '#f3f4f6', borderRadius: '6px' }}>
                    <div>
                      <input type="checkbox" id="selecionarTodas" checked={selecionadas.length === questoesFiltradas.length && questoesFiltradas.length > 0} onChange={alternarSelecionarTodas} style={{ marginRight: '10px', transform: 'scale(1.2)' }} />
                      <label htmlFor="selecionarTodas" style={{ fontWeight: 'bold', cursor: 'pointer' }}>Selecionar Todas</label>
                      <span style={{ marginLeft: '15px', color: '#555' }}>({selecionadas.length})</span>
                    </div>
                    {selecionadas.length > 0 && (
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button onClick={criarAvaliacaoDasSelecionadas} style={{ padding: '8px 16px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>📑 Criar Avaliação com Selecionadas</button>
                        <button onClick={excluirSelecionadasLote} style={{ padding: '8px 16px', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>🗑️ Excluir Selecionadas</button>
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {questoesFiltradas.map((q, index) => (
                    <div key={q.id} style={{ border: '1px solid', borderColor: selecionadas.includes(q.id) ? '#4f46e5' : '#eee', padding: '20px', borderRadius: '8px', backgroundColor: selecionadas.includes(q.id) ? '#f5f7ff' : '#fafafa' }}>
                      {editandoId === q.id ? (
                        <div style={{ backgroundColor: 'white', padding: '15px', border: '2px solid #4f46e5', borderRadius: '8px' }}>
                          <div style={{ marginBottom: '15px' }}><ReactQuill theme="snow" value={questaoEditada.enunciado} onChange={(val) => setQuestaoEditada({...questaoEditada, enunciado: val})} /></div>
                          {Object.keys(questaoEditada.opcoes).map((letra) => (
                            <div key={letra} style={{ display: 'flex', gap: '10px', marginBottom: '8px', alignItems: 'center' }}>
                              <strong>{letra})</strong>
                              <input type="text" value={questaoEditada.opcoes[letra]} onChange={(e) => setQuestaoEditada({...questaoEditada, opcoes: { ...questaoEditada.opcoes, [letra]: e.target.value }})} style={{ flex: 1, padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} />
                              {Object.keys(questaoEditada.opcoes).length > 2 && <button onClick={() => removerOpcaoEspecifica(letra, questaoEditada, setQuestaoEditada)} style={{ padding: '8px 12px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>X</button>}
                            </div>
                          ))}
                          <button onClick={() => adicionarOpcao(questaoEditada, setQuestaoEditada)} style={{ padding: '6px 12px', backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #a5b4fc', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', marginTop: '10px', marginBottom: '15px' }}>+ Adicionar Alternativa</button>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div>
                              <strong>Correta: </strong>
                              <select value={questaoEditada.respostaCorreta} onChange={(e) => setQuestaoEditada({...questaoEditada, respostaCorreta: e.target.value})} style={{ padding: '6px', marginLeft: '10px' }}>{Object.keys(questaoEditada.opcoes).map(letra => <option key={letra} value={letra}>{letra}</option>)}</select>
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
                              <span style={{ fontWeight: 'bold', color: '#555' }}>Questão {index + 1} {filtroAtual.tipo === 'todas' && q.avaliacaoNome && <span style={{ fontWeight: 'normal', fontSize: '12px', color: '#888', marginLeft: '10px' }}>(Origem: {q.avaliacaoNome})</span>}</span>
                            </div>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <button onClick={() => iniciarEdicao(q)} style={{ backgroundColor: '#eef2ff', border: '1px solid #a5b4fc', color: '#4f46e5', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>✏️ Editar</button>
                              <button onClick={() => excluirQuestao(q.id)} style={{ backgroundColor: '#fee2e2', border: '1px solid #fca5a5', color: '#dc2626', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>🗑️ Excluir</button>
                            </div>
                          </div>
                          <div className="quill-content" style={{ marginBottom: '15px', fontSize: '16px', maxWidth: '100%' }} dangerouslySetInnerHTML={{ __html: q.enunciado }} />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {Object.entries(q.opcoes).map(([letra, texto]) => {
                              const isCorreta = q.respostaCorreta === letra;
                              return (
                                <div key={letra} style={{ padding: '10px', borderRadius: '4px', border: '1px solid', borderColor: isCorreta ? '#34d399' : '#e5e7eb', backgroundColor: isCorreta ? '#ecfdf5' : '#fff', display: 'flex', gap: '10px' }}>
                                  <strong style={{ color: isCorreta ? '#059669' : '#374151' }}>{letra})</strong>
                                  <span style={{ color: isCorreta ? '#065f46' : '#111827' }}>{texto}</span>
                                  {isCorreta && <span style={{ marginLeft: 'auto' }}>✅</span>}
                                </div>
                              );
                            })}
                          </div>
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