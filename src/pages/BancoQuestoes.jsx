import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, getDocs, doc, deleteDoc } from 'firebase/firestore'; // <-- Importações novas aqui
import { useNavigate } from 'react-router-dom';

function BancoQuestoes() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  const [avaliacoes, setAvaliacoes] = useState([]);
  const [filtroAtual, setFiltroAtual] = useState(null); // Pode ser 'todas', 'avulsas' ou o objeto da avaliação
  const [questoes, setQuestoes] = useState([]);
  const [carregando, setCarregando] = useState(false);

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

  // --- NOVA LÓGICA DE BUSCA ABRANGENTE ---
  const carregarQuestoes = async (tipo, avaliacao = null) => {
    setCarregando(true);
    setQuestoes([]);
    
    // Atualiza o estado visual de quem está selecionado
    if (tipo === 'avaliacao') {
      setFiltroAtual({ tipo: 'avaliacao', id: avaliacao.id, nome: avaliacao.nome });
    } else if (tipo === 'todas') {
      setFiltroAtual({ tipo: 'todas', id: 'todas', nome: 'Todas as Questões' });
    } else if (tipo === 'avulsas') {
      setFiltroAtual({ tipo: 'avulsas', id: 'avulsas', nome: 'Questões Avulsas (Sem Avaliação)' });
    }

    try {
      let q;
      // Se for uma avaliação específica, filtramos direto no Firebase
      if (tipo === 'avaliacao') {
        q = query(collection(db, "questoes"), where("avaliacaoId", "==", avaliacao.id));
      } else {
        // Se for 'todas' ou 'avulsas', buscamos todas do professor
        q = query(collection(db, "questoes"), where("professorId", "==", usuario.uid));
      }

      const querySnapshot = await getDocs(q);
      let listaQuestoes = [];
      querySnapshot.forEach((docItem) => {
        listaQuestoes.push({ id: docItem.id, ...docItem.data() });
      });

      // Se o usuário clicou em 'avulsas', filtramos no navegador as que não tem avaliacaoId
      if (tipo === 'avulsas') {
        listaQuestoes = listaQuestoes.filter(q => !q.avaliacaoId);
      }
      
      // Ordena pelas mais recentes
      listaQuestoes.sort((a, b) => b.dataCriacao.toMillis() - a.dataCriacao.toMillis());
      setQuestoes(listaQuestoes);

    } catch (erro) {
      console.error("Erro ao buscar questões:", erro);
    } finally {
      setCarregando(false);
    }
  };

  // --- FUNÇÃO PARA EXCLUIR QUESTÃO ---
  const excluirQuestao = async (idQuestao) => {
    const confirmacao = window.confirm("Tem certeza que deseja excluir esta questão permanentemente?");
    if (!confirmacao) return;

    try {
      await deleteDoc(doc(db, "questoes", idQuestao));
      // Remove da tela imediatamente sem precisar recarregar o banco
      setQuestoes(questoes.filter(q => q.id !== idQuestao));
      alert("Questão excluída com sucesso!");
    } catch (erro) {
      console.error("Erro ao excluir questão:", erro);
      alert("Erro ao excluir. Tente novamente.");
    }
  };

  // Função auxiliar para o visual do botão lateral
  const estiloBotaoFiltro = (idDoBotao) => ({
    width: '100%', textAlign: 'left', padding: '12px', borderRadius: '6px', cursor: 'pointer', border: 'none', marginBottom: '8px',
    backgroundColor: filtroAtual?.id === idDoBotao ? '#eef2ff' : '#fff',
    color: filtroAtual?.id === idDoBotao ? '#4f46e5' : '#333',
    fontWeight: filtroAtual?.id === idDoBotao ? 'bold' : 'normal',
    borderLeft: filtroAtual?.id === idDoBotao ? '4px solid #4f46e5' : '1px solid #ddd',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
  });

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1200px', margin: '0 auto' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1>📚 Banco de Questões</h1>
        <button onClick={() => navigate('/dashboard')} style={{ padding: '10px 20px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          ⬅ Voltar para o Dashboard
        </button>
      </div>
      
      <hr style={{ margin: '0 0 20px 0' }}/>

      {usuario ? (
        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
          
          {/* MENU LATERAL */}
          <div style={{ width: '300px', backgroundColor: '#f9f9f9', padding: '15px', borderRadius: '8px', border: '1px solid #ddd' }}>
            
            <h2 style={{ fontSize: '16px', marginTop: 0, color: '#666' }}>Filtros Globais</h2>
            <button onClick={() => carregarQuestoes('todas')} style={estiloBotaoFiltro('todas')}>
              🌐 Todas as Questões
            </button>
            <button onClick={() => carregarQuestoes('avulsas')} style={estiloBotaoFiltro('avulsas')}>
              📌 Questões Avulsas
            </button>

            <hr style={{ margin: '15px 0', border: 'none', borderTop: '1px solid #ccc' }}/>

            <h2 style={{ fontSize: '16px', color: '#666' }}>Por Avaliação</h2>
            {avaliacoes.length === 0 ? (
              <p style={{ color: '#777', fontSize: '14px' }}>Nenhuma avaliação encontrada.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {avaliacoes.map((av) => (
                  <li key={av.id}>
                    <button onClick={() => carregarQuestoes('avaliacao', av)} style={estiloBotaoFiltro(av.id)}>
                      {av.nome}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* ÁREA PRINCIPAL: LISTA DE QUESTÕES */}
          <div style={{ flex: 1, backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ddd', minHeight: '500px' }}>
            
            {!filtroAtual ? (
              <div style={{ textAlign: 'center', color: '#888', marginTop: '100px' }}>
                <h2>Selecione uma pasta ao lado</h2>
                <p>As questões aparecerão aqui.</p>
              </div>
            ) : carregando ? (
              <p>Carregando questões...</p>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <h2 style={{ margin: 0, color: '#333' }}>{filtroAtual.nome}</h2>
                  <span style={{ backgroundColor: '#eef2ff', color: '#4f46e5', padding: '5px 10px', borderRadius: '20px', fontSize: '14px', fontWeight: 'bold' }}>
                    {questoes.length} questões
                  </span>
                </div>

                {questoes.length === 0 ? (
                  <p>Nenhuma questão encontrada para este filtro.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {questoes.map((q, index) => (
                      <div key={q.id} style={{ border: '1px solid #eee', padding: '20px', borderRadius: '8px', backgroundColor: '#fafafa', position: 'relative' }}>
                        
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                          <span style={{ fontWeight: 'bold', color: '#555' }}>
                            Questão {index + 1} 
                            {/* Mostra de onde a questão veio se estivermos na aba "Todas" */}
                            {filtroAtual.tipo === 'todas' && q.avaliacaoNome && (
                              <span style={{ fontWeight: 'normal', fontSize: '12px', color: '#888', marginLeft: '10px' }}>
                                (Origem: {q.avaliacaoNome})
                              </span>
                            )}
                          </span>
                          
                          <button 
                            onClick={() => excluirQuestao(q.id)} 
                            style={{ backgroundColor: '#fee2e2', border: '1px solid #fca5a5', color: '#dc2626', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
                          >
                            🗑️ Excluir
                          </button>
                        </div>

                        <div className="quill-content" style={{ marginBottom: '15px', fontSize: '16px' }} dangerouslySetInnerHTML={{ __html: q.enunciado }} />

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

                      </div>
                    ))}
                  </div>
                )}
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