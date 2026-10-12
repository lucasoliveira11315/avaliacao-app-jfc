import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, getDocs, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

function BancoQuestoes() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  const [avaliacoes, setAvaliacoes] = useState([]);
  const [filtroAtual, setFiltroAtual] = useState(null);
  const [questoes, setQuestoes] = useState([]);
  const [carregando, setCarregando] = useState(false);

  // NOVOS ESTADOS: Busca e Edição
  const [termoBusca, setTermoBusca] = useState('');
  const [editandoId, setEditandoId] = useState(null);
  const [questaoEditada, setQuestaoEditada] = useState(null);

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
      setAvaliacoes(listaAvaliacoes);
    } catch (erro) {
      console.error("Erro ao buscar avaliações:", erro);
    }
  };

  const carregarQuestoes = async (tipo, avaliacao = null) => {
    setCarregando(true);
    setQuestoes([]);
    setTermoBusca(''); // Limpa a busca ao trocar de pasta
    setEditandoId(null);
    
    if (tipo === 'avaliacao') setFiltroAtual({ tipo: 'avaliacao', id: avaliacao.id, nome: avaliacao.nome });
    else if (tipo === 'todas') setFiltroAtual({ tipo: 'todas', id: 'todas', nome: 'Todas as Questões' });
    else if (tipo === 'avulsas') setFiltroAtual({ tipo: 'avulsas', id: 'avulsas', nome: 'Questões Avulsas (Sem Avaliação)' });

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

  // --- NOVA FUNÇÃO: Excluir Avaliação (Com ou Sem as Questões) ---
  const excluirAvaliacaoAtual = async () => {
    if (filtroAtual?.tipo !== 'avaliacao') return;

    const confirma1 = window.confirm(`Tem certeza que deseja excluir a avaliação "${filtroAtual.nome}"?`);
    if (!confirma1) return;

    const apagarQuestoesJunto = window.confirm(
      "Deseja excluir também TODAS as questões vinculadas a ela?\n\n" +
      "[OK] = Excluir a avaliação E APAGAR as questões.\n" +
      "[Cancelar] = Excluir apenas a avaliação (as questões ficarão 'Avulsas')."
    );

    try {
      // 1. Apaga a avaliação em si
      await deleteDoc(doc(db, "avaliacoes", filtroAtual.id));

      // 2. Lida com as questões
      if (apagarQuestoesJunto) {
        for (const q of questoes) {
          await deleteDoc(doc(db, "questoes", q.id));
        }
      } else {
        for (const q of questoes) {
          await updateDoc(doc(db, "questoes", q.id), { avaliacaoId: null, avaliacaoNome: null });
        }
      }

      alert("Avaliação excluída com sucesso!");
      setFiltroAtual(null);
      buscarAvaliacoes(usuario.uid);
    } catch (erro) {
      console.error(erro);
      alert("Erro ao excluir avaliação.");
    }
  };

  // --- FUNÇÕES DE QUESTÃO (Excluir e Editar) ---
  const excluirQuestao = async (idQuestao) => {
    if (!window.confirm("Tem certeza que deseja excluir esta questão?")) return;
    try {
      await deleteDoc(doc(db, "questoes", idQuestao));
      setQuestoes(questoes.filter(q => q.id !== idQuestao));
    } catch (erro) {
      console.error(erro);
    }
  };

  const iniciarEdicao = (questao) => {
    setEditandoId(questao.id);
    setQuestaoEditada(JSON.parse(JSON.stringify(questao))); // Cria uma cópia profunda
  };

  const salvarEdicao = async () => {
    try {
      await updateDoc(doc(db, "questoes", questaoEditada.id), {
        enunciado: questaoEditada.enunciado,
        opcoes: questaoEditada.opcoes,
        respostaCorreta: questaoEditada.respostaCorreta
      });
      // Atualiza a tela
      setQuestoes(questoes.map(q => q.id === questaoEditada.id ? questaoEditada : q));
      setEditandoId(null);
      alert("Questão atualizada!");
    } catch (erro) {
      console.error(erro);
      alert("Erro ao salvar edição.");
    }
  };

  const estiloBotaoFiltro = (idDoBotao) => ({
    width: '100%', textAlign: 'left', padding: '12px', borderRadius: '6px', cursor: 'pointer', border: 'none', marginBottom: '8px',
    backgroundColor: filtroAtual?.id === idDoBotao ? '#eef2ff' : '#fff',
    color: filtroAtual?.id === idDoBotao ? '#4f46e5' : '#333',
    fontWeight: filtroAtual?.id === idDoBotao ? 'bold' : 'normal',
    borderLeft: filtroAtual?.id === idDoBotao ? '4px solid #4f46e5' : '1px solid #ddd',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  });

  // Aplica o filtro de busca textual
  const questoesFiltradas = questoes.filter(q => 
    q.enunciado.toLowerCase().includes(termoBusca.toLowerCase())
  );

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1200px', margin: '0 auto' }}>
      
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
            {avaliacoes.map((av) => (
              <button key={av.id} onClick={() => carregarQuestoes('avaliacao', av)} style={estiloBotaoFiltro(av.id)}>{av.nome}</button>
            ))}
          </div>

          <div style={{ flex: 1, backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ddd', minHeight: '500px' }}>
            
            {!filtroAtual ? (
              <div style={{ textAlign: 'center', color: '#888', marginTop: '100px' }}>
                <h2>Selecione uma pasta ao lado</h2>
              </div>
            ) : carregando ? (
              <p>Carregando questões...</p>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <div>
                    <h2 style={{ margin: 0, color: '#333', display: 'flex', alignItems: 'center', gap: '15px' }}>
                      {filtroAtual.nome}
                      {filtroAtual.tipo === 'avaliacao' && (
                        <button onClick={excluirAvaliacaoAtual} style={{ padding: '6px 12px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                          🗑️ Excluir Avaliação
                        </button>
                      )}
                    </h2>
                  </div>
                  <span style={{ backgroundColor: '#eef2ff', color: '#4f46e5', padding: '5px 10px', borderRadius: '20px', fontSize: '14px', fontWeight: 'bold' }}>
                    {questoesFiltradas.length} questões
                  </span>
                </div>

                {/* NOVO: Barra de Busca */}
                <input 
                  type="text" 
                  placeholder="🔍 Buscar palavra no enunciado..." 
                  value={termoBusca}
                  onChange={(e) => setTermoBusca(e.target.value)}
                  style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', marginBottom: '20px', fontSize: '15px', boxSizing: 'border-box' }}
                />

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {questoesFiltradas.map((q, index) => (
                    <div key={q.id} style={{ border: '1px solid #eee', padding: '20px', borderRadius: '8px', backgroundColor: '#fafafa' }}>
                      
                      {/* SE ESTIVER EM MODO DE EDIÇÃO */}
                      {editandoId === q.id ? (
                        <div style={{ backgroundColor: 'white', padding: '15px', border: '2px solid #4f46e5', borderRadius: '8px' }}>
                          <div style={{ marginBottom: '15px' }}>
                            <ReactQuill theme="snow" value={questaoEditada.enunciado} onChange={(val) => setQuestaoEditada({...questaoEditada, enunciado: val})} />
                          </div>
                          
                          {Object.keys(questaoEditada.opcoes).map((letra) => (
                            <div key={letra} style={{ display: 'flex', gap: '10px', marginBottom: '8px', alignItems: 'center' }}>
                              <strong>{letra})</strong>
                              <input 
                                type="text" 
                                value={questaoEditada.opcoes[letra]} 
                                onChange={(e) => setQuestaoEditada({
                                  ...questaoEditada, 
                                  opcoes: { ...questaoEditada.opcoes, [letra]: e.target.value }
                                })} 
                                style={{ flex: 1, padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} 
                              />
                            </div>
                          ))}

                          <div style={{ marginTop: '15px', display: 'flex', justifyContent: 'space-between' }}>
                            <div>
                              <strong>Correta: </strong>
                              <select 
                                value={questaoEditada.respostaCorreta} 
                                onChange={(e) => setQuestaoEditada({...questaoEditada, respostaCorreta: e.target.value})}
                                style={{ padding: '6px', marginLeft: '10px' }}
                              >
                                {Object.keys(questaoEditada.opcoes).map(letra => <option key={letra} value={letra}>{letra}</option>)}
                              </select>
                            </div>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <button onClick={() => setEditandoId(null)} style={{ padding: '8px 16px', borderRadius: '4px', border: '1px solid #ccc', cursor: 'pointer' }}>Cancelar</button>
                              <button onClick={salvarEdicao} style={{ padding: '8px 16px', borderRadius: '4px', border: 'none', backgroundColor: '#10b981', color: 'white', fontWeight: 'bold', cursor: 'pointer' }}>💾 Salvar</button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* MODO DE VISUALIZAÇÃO NORMAL */
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <span style={{ fontWeight: 'bold', color: '#555' }}>
                              Questão {index + 1} 
                              {filtroAtual.tipo === 'todas' && q.avaliacaoNome && <span style={{ fontWeight: 'normal', fontSize: '12px', color: '#888', marginLeft: '10px' }}>(Origem: {q.avaliacaoNome})</span>}
                            </span>
                            
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <button onClick={() => iniciarEdicao(q)} style={{ backgroundColor: '#eef2ff', border: '1px solid #a5b4fc', color: '#4f46e5', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>
                                ✏️ Editar
                              </button>
                              <button onClick={() => excluirQuestao(q.id)} style={{ backgroundColor: '#fee2e2', border: '1px solid #fca5a5', color: '#dc2626', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}>
                                🗑️ Excluir
                              </button>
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
                  {questoesFiltradas.length === 0 && <p style={{ color: '#777' }}>Nenhuma questão encontrada para esta busca.</p>}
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