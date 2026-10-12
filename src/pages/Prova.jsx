import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth';

function Prova() {
  const { id } = useParams(); 
  
  const [avaliacao, setAvaliacao] = useState(null);
  const [questoes, setQuestoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [etapa, setEtapa] = useState('acesso'); 
  const [alunoNome, setAlunoNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [usuarioLogado, setUsuarioLogado] = useState(null);

  const [respostasAluno, setRespostasAluno] = useState({});
  const [questaoAtual, setQuestaoAtual] = useState(0); 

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
      setAvaliacao(dadosAvaliacao);

      const q = query(collection(db, "questoes"), where("avaliacaoId", "==", id));
      const querySnapshot = await getDocs(q);
      const listaQuestoes = [];
      querySnapshot.forEach((d) => listaQuestoes.push({ id: d.id, ...d.data() }));
      
      setQuestoes(listaQuestoes);
    } catch (err) {
      console.error(err);
      setErro("Erro ao carregar a prova.");
    } finally {
      setCarregando(false);
    }
  };

  const liberarAcessoLivre = (e) => {
    e.preventDefault();
    if (alunoNome.trim().length < 3) return alert("Por favor, digite seu nome completo.");
    setEtapa('prova');
  };

  const fazerLoginAluno = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, senha);
      setEtapa('prova');
    } catch (err) {
      alert("Erro ao fazer login. Verifique e-mail e senha.");
    }
  };

  const iniciarProvaRestritaLogado = () => { setEtapa('prova'); };

  const marcarResposta = (questaoId, letra) => {
    setRespostasAluno({ ...respostasAluno, [questaoId]: letra });
  };

  const irParaAnterior = () => { if (questaoAtual > 0) setQuestaoAtual(questaoAtual - 1); };
  const irParaProxima = () => { if (questaoAtual < questoes.length - 1) setQuestaoAtual(questaoAtual + 1); };

  const finalizarProva = async () => {
    const qtdRespondidas = Object.keys(respostasAluno).length;
    if (qtdRespondidas < questoes.length) {
      const confirma = window.confirm(`Você respondeu ${qtdRespondidas} de ${questoes.length} questões. Tem certeza que deseja enviar assim mesmo?`);
      if (!confirma) return;
    } else {
      const confirma = window.confirm("Deseja finalizar e enviar suas respostas?");
      if (!confirma) return;
    }

    try {
      setCarregando(true);
      await addDoc(collection(db, "submissoes"), {
        avaliacaoId: avaliacao.id,
        avaliacaoNome: avaliacao.nome,
        professorId: avaliacao.professorId,
        alunoNome: avaliacao.modoAcesso === 'restrito' ? usuarioLogado.displayName || usuarioLogado.email : alunoNome,
        alunoId: usuarioLogado ? usuarioLogado.uid : null,
        respostas: respostasAluno, 
        dataEnvio: new Date()
      });
      setEtapa('finalizada');
    } catch (err) {
      console.error(err);
      alert("Erro ao enviar a prova. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  };

  if (carregando) return <div style={{ textAlign: 'center', marginTop: '50px' }}><h3>Carregando prova...</h3></div>;
  if (erro) return <div style={{ textAlign: 'center', marginTop: '50px', color: 'red' }}><h3>{erro}</h3></div>;

  const questaoAtiva = questoes[questaoAtual];

  return (
    <div style={{ backgroundColor: '#f3f4f6', minHeight: '100vh', padding: '20px', fontFamily: 'sans-serif', boxSizing: 'border-box' }}>
      
      {/* --- REGRAS CSS RESPONSIVAS --- */}
      <style>{`
        * { box-sizing: border-box; }
        .quill-content { overflow-wrap: break-word; word-break: break-word; max-width: 100%; overflow-x: hidden; color: #333; }
        .quill-content img { max-width: 100%; height: auto; display: block; margin-top: 10px; border-radius: 4px; }
        
        /* Layout Computador */
        .layout-prova { display: flex; gap: 20px; align-items: flex-start; max-width: 1200px; margin: 0 auto; position: relative; }
        .coluna-mapa { flex: 0 0 280px; background-color: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); position: sticky; top: 20px; }
        .coluna-questao { flex: 1; min-width: 0; background-color: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
        .grid-mapa { display: grid; grid-template-columns: repeat(auto-fill, minmax(45px, 1fr)); gap: 10px; }
        
        /* Layout Celular (Telas menores que 768px) */
        @media (max-width: 768px) {
          body { margin: 0; padding-bottom: 80px; /* Dá espaço para não esconder conteúdo atrás dos botões fixos */ }
          .layout-prova { flex-direction: column; gap: 0; }
          
          /* Mapa Fixo no Topo */
          .coluna-mapa { 
            flex: none; width: 100%; 
            position: sticky; top: 0; z-index: 100; 
            padding: 10px 15px; 
            border-radius: 0; 
            box-shadow: 0 2px 10px rgba(0,0,0,0.1); 
          }
          .grid-mapa { display: flex; overflow-x: auto; padding-bottom: 5px; scrollbar-width: none; }
          .grid-mapa::-webkit-scrollbar { display: none; }
          .grid-mapa button { flex: 0 0 40px; height: 40px; font-size: 14px; } 
          
          .legenda-mapa { display: none; }
          .titulo-mapa { font-size: 14px; margin-bottom: 8px !important; }
          .botao-enviar-mapa { display: none; /* Escondemos no topo pois já terá o botão na barra inferior */ }
          
          .coluna-questao { width: 100%; padding: 20px 15px; border-radius: 0; box-shadow: none; }
          
          /* Botões de Navegação Fixos no Rodapé */
          .botoes-navegacao { 
            position: fixed; 
            bottom: 0; left: 0; width: 100%; 
            background: white; 
            padding: 15px; 
            box-shadow: 0 -4px 10px rgba(0,0,0,0.1); 
            z-index: 100; 
            margin-top: 0 !important; 
            border-top: none !important;
          }
          .botoes-navegacao button { padding: 12px; font-size: 15px; flex: 1; margin: 0 5px; }
        }
      `}</style>

      {/* CABEÇALHO GLOBAL */}
      <div style={{ maxWidth: '1200px', margin: '0 auto 20px auto', backgroundColor: 'white', padding: '15px 20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
        <div>
          <h1 style={{ margin: '0 0 5px 0', color: '#1f2937', fontSize: '20px' }}>{avaliacao.nome}</h1>
          {etapa === 'prova' && (
            <span style={{ backgroundColor: '#eff6ff', color: '#1e40af', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold' }}>
              👤 Aluno(a): {avaliacao.modoAcesso === 'restrito' ? (usuarioLogado?.displayName || usuarioLogado?.email) : alunoNome}
            </span>
          )}
        </div>
      </div>

      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        
        {/* --- ETAPAS DE ACESSO OU FINALIZADA --- */}
        {(etapa === 'acesso' || etapa === 'finalizada') && (
          <div style={{ maxWidth: '600px', margin: '0 auto', backgroundColor: 'white', padding: '30px', borderRadius: '12px', boxShadow: '0 4px 10px rgba(0,0,0,0.05)' }}>
            
            {etapa === 'acesso' && (
              <div style={{ textAlign: 'center' }}>
                <h2 style={{ color: '#4f46e5', marginBottom: '20px' }}>Identificação Necessária</h2>
                
                {avaliacao.modoAcesso === 'livre' ? (
                  <form onSubmit={liberarAcessoLivre} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <input type="text" placeholder="Digite seu Nome Completo" value={alunoNome} onChange={(e) => setAlunoNome(e.target.value)} required style={{ padding: '12px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '16px' }} />
                    <button type="submit" style={{ padding: '14px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer' }}>Acessar Prova</button>
                  </form>
                ) : (
                  <div>
                    <p style={{ color: '#555', marginBottom: '20px' }}>Esta prova é restrita. Faça login para continuar.</p>
                    {usuarioLogado ? (
                      <div>
                        <p style={{ fontWeight: 'bold', color: '#10b981' }}>Logado como: {usuarioLogado.email}</p>
                        <button onClick={iniciarProvaRestritaLogado} style={{ width: '100%', padding: '14px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer', marginTop: '10px' }}>Iniciar Prova</button>
                      </div>
                    ) : (
                      <form onSubmit={fazerLoginAluno} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        <input type="email" placeholder="Seu E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required style={{ padding: '12px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '16px' }} />
                        <input type="password" placeholder="Sua Senha" value={senha} onChange={(e) => setSenha(e.target.value)} required style={{ padding: '12px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '16px' }} />
                        <button type="submit" style={{ padding: '14px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer' }}>Entrar e Fazer Prova</button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}

            {etapa === 'finalizada' && (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '60px', marginBottom: '20px' }}>🎉</div>
                <h2 style={{ color: '#10b981', marginBottom: '10px' }}>Prova Enviada com Sucesso!</h2>
                <p style={{ color: '#4b5563', fontSize: '16px' }}>Suas respostas foram registradas no sistema.</p>
                <p style={{ color: '#9ca3af', fontSize: '14px', marginTop: '30px' }}>Você já pode fechar esta aba.</p>
              </div>
            )}
          </div>
        )}

        {/* --- ETAPA DA PROVA (Com as novas classes responsivas) --- */}
        {etapa === 'prova' && questaoAtiva && (
          <div className="layout-prova">
            
            {/* COLUNA ESQUERDA / TOPO (Mapa) */}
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
                    <button
                      key={q.id}
                      onClick={() => setQuestaoAtual(idx)}
                      style={{
                        width: '100%', aspectRatio: '1/1', borderRadius: '50%',
                        backgroundColor: bg, color: cor, border: borda,
                        fontWeight: 'bold', fontSize: '15px', cursor: 'pointer',
                        display: 'flex', justifyContent: 'center', alignItems: 'center',
                        transition: 'all 0.2s', padding: 0
                      }}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {/* Legenda escondida no celular para economizar espaço */}
              <div className="legenda-mapa" style={{ marginTop: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#666', marginBottom: '5px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#10b981' }}></div> Respondida
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#666', marginBottom: '5px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#f3f4f6', border: '1px solid #ccc' }}></div> Não respondida
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#666' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid #4f46e5' }}></div> Questão atual
                </div>
              </div>

              <hr className="legenda-mapa" style={{ margin: '20px 0', borderColor: '#e5e7eb' }} />
              
              <button 
                onClick={finalizarProva} 
                style={{ width: '100%', padding: '12px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', fontSize: '15px', boxShadow: '0 4px 6px rgba(16, 185, 129, 0.2)', marginTop: '10px' }}
              >
                ✅ Enviar Prova
              </button>
            </div>

            {/* COLUNA DIREITA / EMBAIXO (Questão) */}
            <div className="coluna-questao">
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h2 style={{ margin: 0, color: '#4f46e5' }}>Questão {questaoAtual + 1}</h2>
              </div>

              <div className="quill-content" style={{ fontSize: '17px', lineHeight: '1.6', marginBottom: '30px' }} dangerouslySetInnerHTML={{ __html: questaoAtiva.enunciado }} />

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {Object.entries(questaoAtiva.opcoes).map(([letra, texto]) => {
                  const isSelecionada = respostasAluno[questaoAtiva.id] === letra;
                  return (
                    <label 
                      key={letra} 
                      style={{ 
                        display: 'flex', alignItems: 'center', gap: '15px', padding: '16px', 
                        border: '2px solid', borderColor: isSelecionada ? '#4f46e5' : '#e5e7eb', 
                        borderRadius: '8px', cursor: 'pointer', 
                        backgroundColor: isSelecionada ? '#f5f7ff' : '#fff',
                        transition: 'all 0.2s', wordBreak: 'break-word'
                      }}
                    >
                      <input 
                        type="radio" 
                        name={`questao-${questaoAtiva.id}`} 
                        value={letra} 
                        checked={isSelecionada} 
                        onChange={() => marcarResposta(questaoAtiva.id, letra)} 
                        style={{ transform: 'scale(1.4)', cursor: 'pointer', margin: 0, flexShrink: 0 }}
                      />
                      {/* Adicionado whiteSpace: nowrap e flexShrink: 0 para corrigir a quebra do parêntese */}
                      <strong style={{ color: isSelecionada ? '#4f46e5' : '#4b5563', fontSize: '16px', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {letra})
                      </strong>
                      <span style={{ color: '#111827', fontSize: '16px' }}>{texto}</span>
                    </label>
                  );
                })}
              </div>

              {/* BOTÕES NAVEGAÇÃO INFERIOR */}
              <div className="botoes-navegacao" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '30px', paddingTop: '20px', borderTop: '1px solid #e5e7eb' }}>
                <button 
                  onClick={irParaAnterior} 
                  disabled={questaoAtual === 0}
                  style={{ backgroundColor: questaoAtual === 0 ? '#f3f4f6' : '#e5e7eb', color: questaoAtual === 0 ? '#9ca3af' : '#374151', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: questaoAtual === 0 ? 'not-allowed' : 'pointer', minWidth: '110px' }}
                >
                  ⬅ Anterior
                </button>
                
                {questaoAtual < questoes.length - 1 ? (
                  <button onClick={irParaProxima} style={{ backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', minWidth: '110px' }}>
                    Avançar ➡
                  </button>
                ) : (
                  <button onClick={finalizarProva} style={{ backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', minWidth: '110px' }}>
                    ✅ Finalizar
                  </button>
                )}
              </div>

              {/* BOTÕES NAVEGAÇÃO INFERIOR */}
              <div className="botoes-navegacao" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '30px', paddingTop: '20px', borderTop: '1px solid #e5e7eb' }}>
                <button 
                  onClick={irParaAnterior} 
                  disabled={questaoAtual === 0}
                  style={{ backgroundColor: questaoAtual === 0 ? '#f3f4f6' : '#e5e7eb', color: questaoAtual === 0 ? '#9ca3af' : '#374151', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: questaoAtual === 0 ? 'not-allowed' : 'pointer' }}
                >
                  ⬅ Anterior
                </button>
                
                {questaoAtual < questoes.length - 1 ? (
                  <button onClick={irParaProxima} style={{ backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
                    Avançar ➡
                  </button>
                ) : (
                  <button onClick={finalizarProva} style={{ backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
                    ✅ Finalizar
                  </button>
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