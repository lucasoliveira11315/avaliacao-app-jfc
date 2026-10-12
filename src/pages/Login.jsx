import { auth } from '../firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { useNavigate } from 'react-router-dom'; // Importamos a ferramenta de navegação

function Login() {
  const navigate = useNavigate(); // Inicializamos o volante

  const lidarComLogin = async () => {
    const provedor = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provedor);
      // Removemos o alert() e adicionamos o redirecionamento
      navigate('/dashboard'); 
    } catch (erro) {
      console.error("Erro ao fazer login:", erro);
      alert("Falha ao tentar fazer login.");
    }
  };

  return (
    <div style={{ textAlign: 'center', marginTop: '10vh', fontFamily: 'sans-serif' }}>
      <h1>Avaliação Online JFC</h1>
      <button onClick={lidarComLogin} style={{ padding: '10px 20px', cursor: 'pointer', marginTop: '20px' }}>
        Entrar com o Google
      </button>
    </div>
  );
}

export default Login;