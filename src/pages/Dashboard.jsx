import { useEffect, useState } from 'react';
import { auth, db } from '../firebase'; // Importamos o auth e o db
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc } from 'firebase/firestore'; // Importamos as funções do Firestore
import { useNavigate } from 'react-router-dom';

function Dashboard() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  // Estados para guardar o que o usuário digita no formulário
  const [enunciado, setEnunciado] = useState('');
  const [opcaoA, setOpcaoA] = useState('');
  const [opcaoB, setOpcaoB] = useState('');
  const [opcaoC, setOpcaoC] = useState('');
  const [opcaoD, setOpcaoD] = useState('');
  const [correta, setCorreta] = useState('A');
  const [status, setStatus] = useState(''); // Para mostrar mensagens de sucesso/erro

  useEffect(() => {
    const cancelarObservador = onAuthStateChanged(auth, (user) => {
      if (user) setUsuario(user);
      else navigate('/');
    });
    return () => cancelarObservador();
  }, [navigate]);

  const lidarComLogout = async () => {
    await signOut(auth);
  };

  // Função disparada ao clicar em "Salvar Questão"
  const salvarQuestao = async (e) => {
    e.preventDefault(); // Evita que a página recarregue ao enviar o formulário
    setStatus('Salvando...');
    
    try {
      // Cria um novo documento na coleção "questoes"
      await addDoc(collection(db, "questoes"), {
        enunciado: enunciado,
        opcoes: {
          A: opcaoA,
          B: opcaoB,
          C: opcaoC,
          D: opcaoD
        },
        respostaCorreta: correta,
        professorId: usuario.uid, // Atrela a questão ao professor que a criou
        dataCriacao: new Date()
      });
      
      setStatus('Questão salva com sucesso!');
      // Limpa os campos após salvar
      setEnunciado('');
      setOpcaoA('');
      setOpcaoB('');
      setOpcaoC('');
      setOpcaoD('');
      setCorreta('A');
    } catch (erro) {
      console.error("Erro ao salvar no banco:", erro);
      setStatus('Erro ao salvar a questão. Verifique o console.');
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Painel de Controle</h1>
        {usuario && (
          <button onClick={lidarComLogout} style={{ padding: '8px 16px', cursor: 'pointer', backgroundColor: '#ff4d4d', color: 'white', border: 'none', borderRadius: '4px' }}>
            Sair
          </button>
        )}
      </div>
      
      {usuario ? (
        <>
          <p>Professor(a): <strong>{usuario.displayName}</strong></p>
          <hr style={{ margin: '20px 0' }}/>

          <h2>Cadastrar Nova Questão</h2>
          
          <form onSubmit={salvarQuestao} style={{ display: 'flex', flexDirection: 'column', gap: '15px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '8px' }}>
            <label>
              <strong>Enunciado da Pergunta:</strong><br/>
              <textarea required value={enunciado} onChange={(e) => setEnunciado(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '5px' }} rows="3" placeholder="Digite a pergunta aqui..."></textarea>
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              <label>
                <strong>Opção A:</strong>
                <input type="text" required value={opcaoA} onChange={(e) => setOpcaoA(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '5px' }} />
              </label>
              <label>
                <strong>Opção B:</strong>
                <input type="text" required value={opcaoB} onChange={(e) => setOpcaoB(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '5px' }} />
              </label>
              <label>
                <strong>Opção C:</strong>
                <input type="text" required value={opcaoC} onChange={(e) => setOpcaoC(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '5px' }} />
              </label>
              <label>
                <strong>Opção D:</strong>
                <input type="text" required value={opcaoD} onChange={(e) => setOpcaoD(e.target.value)} style={{ width: '100%', padding: '8px', marginTop: '5px' }} />
              </label>
            </div>

            <label>
              <strong>Qual é a alternativa correta?</strong><br/>
              <select value={correta} onChange={(e) => setCorreta(e.target.value)} style={{ padding: '8px', marginTop: '5px', width: '200px' }}>
                <option value="A">Opção A</option>
                <option value="B">Opção B</option>
                <option value="C">Opção C</option>
                <option value="D">Opção D</option>
              </select>
            </label>

            <button type="submit" style={{ padding: '12px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}>
              Salvar Questão no Banco de Dados
            </button>
            
            {status && (
              <p style={{ fontWeight: 'bold', textAlign: 'center', color: status.includes('sucesso') ? 'green' : 'red' }}>
                {status}
              </p>
            )}
          </form>
        </>
      ) : (
        <p>Carregando informações...</p>
      )}
    </div>
  );
}

export default Dashboard;