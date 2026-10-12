import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth';

function Prova() {
  const { id } = useParams(); // Pega o ID da prova pela URL
  
  const [avaliacao, setAvaliacao] = useState(null);
  const [questoes, setQuestoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Estados de Acesso do Aluno
  const [etapa, setEtapa] = useState('acesso'); // 'acesso', 'prova', 'finalizada'
  const [alunoNome, setAlunoNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [usuarioLogado, setUsuarioLogado] = useState(null);

  // Respostas do Aluno
  const [respostasAluno, setRespostasAluno] = useState({}); // Ex: { "id_da_questao": "A" }

  useEffect(() => {
    // Fica de olho se já tem alguém logado (útil para provas restritas)
    const cancelar = onAuthStateChanged(auth, (user) => {
      setUsuarioLogado(user);
    });

    buscarProva();
    return () => cancelar();
  }, [id]);

  const buscarProva = async () => {
    try {
      // 1. Busca os dados da Avaliação (nome, modoAcesso, etc)
      const docRef = doc(db, "avaliacoes", id);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        setErro("Prova não encontrada. Verifique o link.");
        setCarregando(false);
        return;
      }
      
      const dadosAvaliacao = { id: docSnap.id, ...docSnap.data() };
      setAvaliacao(dadosAvaliacao);

      // 2. Busca as questões dessa avaliação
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

  // --- LÓGICA DA CATRACA DE ACESSO ---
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

  const iniciarProvaRestritaLogado = () => {
    setEtapa('prova');
  };

  // --- LÓGICA DA PROVA ---
  const marcarResposta = (questaoId, letra) => {
    setRespostasAluno({
      ...respostasAluno,
      [questaoId]: letra
    });
  };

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
      
      // Cria um registro de submissão no banco
      await addDoc(collection(db, "submissoes"), {
        avaliacaoId: avaliacao.id,
        avaliacaoNome: avaliacao.nome,
        professorId: avaliacao.professorId,
        alunoNome: avaliacao.modoAcesso === 'restrito' ? usuarioLogado.displayName || usuarioLogado.email : alunoNome,
        alunoId: usuarioLogado ? usuarioLogado.uid : null, // null se for acesso livre
        respostas: respostasAluno, // Salvamos o objeto com as letras escolhidas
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

  return (
    <div style={{ backgroundColor: '#f3f4f6', minHeight: '100vh', padding: '20px', fontFamily: 'sans-serif' }}>
      
      {/* Estilo Global para renderizar imagens e tabelas do Quill no lado do aluno */}
      <style>{`
        .quill-content { overflow-wrap: break-word; word-break: break-word; max-width: 100%; overflow-x: hidden; color: #333; }
        .quill-content img { max-width: 100%; height: auto; display: block; margin-top: 10px; border-radius: 4px; }
      `}</style>

      <div style={{ maxWidth: '800px', margin: '0 auto', backgroundColor: 'white', padding: '30px', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
        
        {/* CABEÇALHO */}
        <div style={{ textAlign: 'center', marginBottom: '30px', borderBottom: '2px solid #e5e7eb', paddingBottom: '20px' }}>
          <h1 style={{ margin: '0 0 10px 0', color: '#1f2937' }}>{avaliacao.nome}</h1>
          <p style={{ margin: 0, color: '#6b7280' }}>
            {questoes.length} {questoes.length === 1 ? 'questão' : 'questões'}
          </p>
        </div>

        {/* --- ETAPA 1: CATRACA DE ACESSO --- */}
        {etapa === 'acesso' && (
          <div style={{ maxWidth: '400px', margin: '40px auto', textAlign: 'center' }}>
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

        {/* --- ETAPA 2: FAZENDO A PROVA --- */}
        {etapa === 'prova' && (
          <div>
            <div style={{ backgroundColor: '#eff6ff', color: '#1e40af', padding: '15px', borderRadius: '8px', marginBottom: '30px', fontWeight: 'bold' }}>
              👤 Aluno(a): {avaliacao.modoAcesso === 'restrito' ? (usuarioLogado?.displayName || usuarioLogado?.email) : alunoNome}
            </div>

            {questoes.map((q, index) => (
              <div key={q.id} style={{ marginBottom: '40px' }}>
                <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-start', marginBottom: '15px' }}>
                  <span style={{ backgroundColor: '#4f46e5', color: 'white', width: '30px', height: '30px', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '50%', fontWeight: 'bold', flexShrink: 0 }}>
                    {index + 1}
                  </span>
                  <div className="quill-content" style={{ fontSize: '16px', marginTop: '4px' }} dangerouslySetInnerHTML={{ __html: q.enunciado }} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingLeft: '45px' }}>
                  {Object.entries(q.opcoes).map(([letra, texto]) => {
                    const isSelecionada = respostasAluno[q.id] === letra;
                    return (
                      <label 
                        key={letra} 
                        style={{ 
                          display: 'flex', alignItems: 'center', gap: '12px', padding: '15px', 
                          border: '2px solid', borderColor: isSelecionada ? '#4f46e5' : '#e5e7eb', 
                          borderRadius: '8px', cursor: 'pointer', 
                          backgroundColor: isSelecionada ? '#eef2ff' : '#fff',
                          transition: 'all 0.2s'
                        }}
                      >
                        <input 
                          type="radio" 
                          name={`questao-${q.id}`} 
                          value={letra} 
                          checked={isSelecionada} 
                          onChange={() => marcarResposta(q.id, letra)} 
                          style={{ transform: 'scale(1.3)', cursor: 'pointer' }}
                        />
                        <strong style={{ color: isSelecionada ? '#4f46e5' : '#4b5563' }}>{letra})</strong>
                        <span style={{ color: '#111827', fontSize: '15px' }}>{texto}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}

            <hr style={{ margin: '40px 0', borderColor: '#e5e7eb' }} />
            
            <div style={{ textAlign: 'center' }}>
              <p style={{ color: '#6b7280', marginBottom: '15px' }}>Revise suas respostas antes de enviar.</p>
              <button 
                onClick={finalizarProva} 
                style={{ padding: '16px 40px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '18px', cursor: 'pointer', boxShadow: '0 4px 6px rgba(16, 185, 129, 0.3)' }}
              >
                ✅ Finalizar e Enviar Prova
              </button>
            </div>
          </div>
        )}

        {/* --- ETAPA 3: FINALIZADA --- */}
        {etapa === 'finalizada' && (
          <div style={{ textAlign: 'center', padding: '40px 20px' }}>
            <div style={{ fontSize: '60px', marginBottom: '20px' }}>🎉</div>
            <h2 style={{ color: '#10b981', marginBottom: '10px' }}>Prova Enviada com Sucesso!</h2>
            <p style={{ color: '#4b5563', fontSize: '16px' }}>Suas respostas foram registradas no sistema.</p>
            <p style={{ color: '#9ca3af', fontSize: '14px', marginTop: '30px' }}>Você já pode fechar esta página.</p>
          </div>
        )}

      </div>
    </div>
  );
}

export default Prova;