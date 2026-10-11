import { auth } from '../firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

function Login() {
  const lidarComLogin = async () => {
    const provedor = new GoogleAuthProvider();
    try {
      const resultado = await signInWithPopup(auth, provedor);
      alert(`Bem-vindo(a), ${resultado.user.displayName}!`);
    } catch (erro) {
      console.error("Erro ao fazer login:", erro);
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