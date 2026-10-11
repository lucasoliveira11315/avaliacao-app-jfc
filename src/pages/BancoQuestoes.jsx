import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

function BancoQuestoes() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  const [avaliacoes, setAvaliacoes] = useState([]);
  const [avaliacaoSelecionada, setAvaliacaoSelecionada] = useState(null);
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

  // Busca as avaliações do professor logado
  const buscarAvaliacoes = async (uid) => {
    try {
      const q = query(collection(db, "avaliacoes"), where("professorId", "==", uid));
      const querySnapshot = await getDocs(q);
      const listaAvaliacoes = [];
      querySnapshot.forEach((doc) => {
        listaAvaliacoes.push({ id: doc.id, ...doc.data() });
      });
      
      // Ordena localmente pela data de criação (mais recentes primeiro)
      listaAvaliacoes.sort((a, b) => b.dataCriacao.toMillis() - a.dataCriacao.toMillis());
      setAvaliacoes(listaAvaliacoes);
    } catch (erro) {
      console.error("Erro ao buscar avaliações:", erro);
    }
  };

  // Busca as questões atreladas à avaliação selecionada
  const buscarQuestoesDaAvaliacao = async (avaliacao) => {
    setAvaliacaoSelecionada(avaliacao);
    setCarregando(true);
    setQuestoes([]);

    try {
      const q = query(collection(db, "questoes"), where("avaliacaoId", "==", avaliacao.id));
      const querySnapshot = await getDocs(q);
      const listaQuestoes = [];
      querySnapshot.forEach((doc) => {
        listaQuestoes.push({ id: doc.id, ...doc.data() });
      });
      
      setQuestoes(listaQuestoes);
    } catch (erro) {
      console.error("Erro ao buscar questões:", erro);
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1200px', margin: '0 auto' }}>
      
      {/* CABEÇALHO */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1>📚 Banco de Questões</h1>
        <button 
          onClick={() => navigate('/dashboard')} 
          style={{ padding: '10px 20px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
        >
          ⬅ Voltar para o Dashboard
        </button>
      </div>
      
      <hr style={{ margin: '0 0 20px 0' }}/>

      {usuario ? (
        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
          
          {/* MENU LATERAL: LISTA DE AVALIAÇÕES */}
          <div style={{ width: '300px', backgroundColor: '#f9f9f9', padding: '15px', borderRadius: '8px', border: '1px solid #ddd' }}>
            <h2 style={{ fontSize: '18px', marginTop: 0 }}>Suas Avaliações</h2>
            
            {avaliacoes.length === 0 ? (
              <p style={{ color: '#777', fontSize: '14px' }}>Nenhuma avaliação encontrada.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {avaliacoes.map((av) => (
                  <li key={av.id}>
                    <button 
                      onClick={() => buscarQuestoesDaAvaliacao(av)}
                      style={{ 
                        width: '100%', textAlign: 'left', padding: '12px', borderRadius: '6px', cursor: 'pointer', border: 'none',
                        backgroundColor: avaliacaoSelecionada?.id === av.id ? '#eef2ff' : '#fff',
                        color: avaliacaoSelecionada?.id === av.id ? '#4f46e5' : '#333',
                        fontWeight: avaliacaoSelecionada?.id === av.id ? 'bold' : 'normal',
                        borderLeft: avaliacaoSelecionada?.id === av.id ? '4px solid #4f46e5' : '1px solid #ddd',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                      }}
                    >
                      {av.nome}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* ÁREA PRINCIPAL: LISTA DE QUESTÕES */}
          <div style={{ flex: 1, backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ddd', minHeight: '500px' }}>
            
            {!avaliacaoSelecionada ? (
              <div style={{ textAlign: 'center', color: '#888', marginTop: '100px' }}>
                <h2>Selecione uma avaliação ao lado</h2>
                <p>As questões aparecerão aqui.</p>
              </div>
            ) : carregando ? (
              <p>Carregando questões...</p>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <h2 style={{ margin: 0, color: '#333' }}>{avaliacaoSelecionada.nome}</h2>
                  <span style={{ backgroundColor: '#eef2ff', color: '#4f46e5', padding: '5px 10px', borderRadius: '20px', fontSize: '14px', fontWeight: 'bold' }}>
                    {questoes.length} questões
                  </span>
                </div>

                {questoes.length === 0 ? (
                  <p>Nenhuma questão vinculada a esta avaliação.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {questoes.map((q, index) => (
                      <div key={q.id} style={{ border: '1px solid #eee', padding: '20px', borderRadius: '8px', backgroundColor: '#fafafa' }}>
                        
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ fontWeight: 'bold', color: '#555', marginBottom: '10px', display: 'block' }}>Questão {index + 1}</span>
                          {/* Botão de excluir questão do banco (podemos dar vida a ele depois) */}
                          <button style={{ backgroundColor: 'transparent', border: 'none', color: '#cc0000', cursor: 'pointer', fontSize: '14px' }}>🗑️ Excluir</button>
                        </div>

                        {/* RENDERIZA O HTML RICO (Texto + Imagens coladas) */}
                        <div 
                          className="quill-content"
                          style={{ marginBottom: '15px', fontSize: '16px' }}
                          dangerouslySetInnerHTML={{ __html: q.enunciado }} 
                        />
                        
                        {/* CASO AINDA TENHA A IMAGEM ANTIGA (do fluxo manual antes do Quill) */}
                        {q.imagem && (
                          <img src={q.imagem} alt="Anexo da questão" style={{ maxWidth: '100%', maxHeight: '300px', marginBottom: '15px', borderRadius: '4px', border: '1px solid #ccc' }} />
                        )}

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {Object.entries(q.opcoes).map(([letra, texto]) => {
                            const isCorreta = q.respostaCorreta === letra;
                            return (
                              <div 
                                key={letra} 
                                style={{ 
                                  padding: '10px', borderRadius: '4px', border: '1px solid',
                                  borderColor: isCorreta ? '#34d399' : '#e5e7eb',
                                  backgroundColor: isCorreta ? '#ecfdf5' : '#fff',
                                  display: 'flex', gap: '10px'
                                }}
                              >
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