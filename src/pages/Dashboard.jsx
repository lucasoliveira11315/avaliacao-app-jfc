import { useEffect, useState } from 'react';
import { auth } from '../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';

function Dashboard() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Este "observador" do Firebase verifica se tem alguém logado sempre que a página carrega
    const cancelarObservador = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUsuario(user);
      } else {
        // Se não tiver ninguém logado, manda de volta para o Login
        navigate('/');
      }
    });

    return () => cancelarObservador();
  }, [navigate]);

  const lidarComLogout = async () => {
    try {
      await signOut(auth);
      // O observador acima vai notar que saiu e mandar o usuário para a tela de Login automaticamente
    } catch (erro) {
      console.error("Erro ao sair:", erro);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <h1>Painel de Controle</h1>
      
      {usuario ? (
        <>
          <p>Bem-vindo(a), <strong>{usuario.displayName}</strong>!</p>
          <p>Email: {usuario.email}</p>
          <button 
            onClick={lidarComLogout} 
            style={{ padding: '8px 16px', marginTop: '10px', cursor: 'pointer', backgroundColor: '#ff4d4d', color: 'white', border: 'none', borderRadius: '4px' }}
          >
            Sair (Logout)
          </button>
        </>
      ) : (
        <p>Carregando informações...</p>
      )}
    </div>
  );
}

export default Dashboard;