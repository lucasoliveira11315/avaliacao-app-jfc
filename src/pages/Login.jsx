import { useState } from 'react';
import { auth } from '../firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';

// Importação do logo da escola
import logoJfc from '../assets/logo-jfc.jpg';

function Login() {
  const navigate = useNavigate();
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  const lidarComLogin = async () => {
    setCarregando(true);
    setErro('');
    const provedor = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provedor);
      navigate('/dashboard');
    } catch (err) {
      console.error("Erro ao fazer login:", err);
      setErro("Falha ao autenticar com o Google. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div style={{ textAlign: 'center', marginTop: '10vh', fontFamily: 'sans-serif' }}>
      <h1>Avaliação Online</h1>
      <button onClick={lidarComLogin} style={{ padding: '10px 20px', cursor: 'pointer', marginTop: '20px' }}>
        Entrar com o Google
      </button>
    </div>
  );
}

export default Login;