import { useEffect, useState } from 'react';
import { auth } from '../firebase';
import {
  GoogleAuthProvider,
  signInWithPopup,
  setPersistence,
  browserLocalPersistence
} from 'firebase/auth';
import { useNavigate, useLocation } from 'react-router-dom';
import { onSnapshot } from 'firebase/firestore';
import {
  configuracaoConvidadosRef,
  entrarComoConvidado
} from '../services/convidadosService';

// Importação do logo da escola e dos estilos
import logoJfc from '../assets/logo-jfc.jpg';
import './Login.css';

function Login() {
  const navigate = useNavigate();
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const localizacao = useLocation();
  const [convidadosHabilitados, setConvidadosHabilitados] = useState(false);
  const [entrandoConvidado, setEntrandoConvidado] = useState(false);

  useEffect(() => {
    return onSnapshot(
      configuracaoConvidadosRef,
      (snapshot) => {
        setConvidadosHabilitados(snapshot.data()?.ativo === true);
      },
      () => setConvidadosHabilitados(false)
    );
  }, []);

  const lidarComConvidado = async () => {
    setEntrandoConvidado(true);
    setErro('');

    try {
      await entrarComoConvidado();
      navigate('/dashboard');
    } catch (falha) {
      console.error('Erro ao entrar como convidado:', falha);
      setErro(falha.message || 'Não foi possível iniciar a demonstração.');
    } finally {
      setEntrandoConvidado(false);
    }
  };
  const lidarComLogin = async () => {
    setCarregando(true);
    setErro('');
    const provedor = new GoogleAuthProvider();
    try {
      await setPersistence(auth, browserLocalPersistence);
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
    <div className="login-container">
      <div className="login-card">
        <div className="logo-wrapper">
          <img src={logoJfc} alt="Logo EEMTI Jáder de Figueiredo Correia" className="logo-img" />
        </div>

        <span className="badge-slogan">Um novo desafio, uma nova história</span>

        <h1 className="system-title">Avaliação Online</h1>
        <p className="system-subtitle">EEMTI Jáder de Figueiredo Correia</p>

        <div className="divider"></div>
        {localizacao.state?.aviso && (
          <p role="status">{localizacao.state.aviso}</p>
        )}
        {erro && <div className="error-message">{erro}</div>}

        <button
          onClick={lidarComLogin}
          disabled={carregando || entrandoConvidado}
          className="btn-google"
        >
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          {carregando ? 'Autenticando...' : 'Entrar com o Google'}
        </button>
        {convidadosHabilitados && (
          <button
            type="button"
            className="btn-google btn-convidado"
            disabled={carregando || entrandoConvidado}
            onClick={lidarComConvidado}
          >
            {entrandoConvidado
              ? 'Preparando sua demonstração...'
              : 'Entrar como convidado'}
          </button>
        )}

        <div className="footer-info">
          🔒 Acesso seguro com sua conta institucional ou cadastrada.
          <span>Plataforma de Avaliações © JFC</span>
        </div>
      </div>
    </div>
  );
}

export default Login;