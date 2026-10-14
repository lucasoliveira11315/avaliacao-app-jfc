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
    <div className="login-container">
      <style>{`
        /* Reset de margens e preenchimentos do navegador para tela cheia */
        html, body, #root {
          margin: 0 !important;
          padding: 0 !important;
          width: 100%;
          min-height: 100vh;
          overflow-x: hidden;
        }

        *, *::before, *::after {
          box-sizing: border-box;
        }

        .login-container {
          min-height: 100vh;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #0a192f 0%, #0d2366 50%, #00127d 100%);
          font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          padding: 20px;
          position: relative;
          overflow: hidden;
        }

        /* Efeito de iluminação decorativa ao fundo */
        .login-container::before {
          content: '';
          position: absolute;
          width: 320px;
          height: 320px;
          background: radial-gradient(circle, rgba(242, 101, 34, 0.2) 0%, rgba(0,0,0,0) 70%);
          top: -60px;
          right: -60px;
          border-radius: 50%;
        }

        .login-card {
          background: #ffffff;
          border-radius: 20px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
          width: 100%;
          max-width: 420px;
          padding: 40px 32px;
          text-align: center;
          position: relative;
          z-index: 10;
          animation: fadeIn 0.4s ease-out;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .logo-wrapper {
          margin-bottom: 20px;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .logo-img {
          max-width: 100%;
          height: auto;
          max-height: 95px;
          object-fit: contain;
        }

        .badge-slogan {
          display: inline-block;
          background-color: #fff3ec;
          color: #f26522;
          font-size: 0.78rem;
          font-weight: 700;
          padding: 5px 14px;
          border-radius: 20px;
          border: 1px solid #ffd8c2;
          margin-bottom: 24px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .system-title {
          color: #00127d;
          font-size: 1.55rem;
          font-weight: 800;
          margin: 0 0 4px 0;
          line-height: 1.2;
        }

        .system-subtitle {
          color: #64748b;
          font-size: 0.88rem;
          margin: 0 0 28px 0;
          font-weight: 500;
        }

        .divider {
          height: 1px;
          background: #e2e8f0;
          margin: 0 0 28px 0;
        }

        .btn-google {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          background-color: #ffffff;
          color: #3c4043;
          border: 1px solid #dadce0;
          border-radius: 12px;
          padding: 14px 20px;
          font-size: 0.95rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease-in-out;
          box-shadow: 0 2px 4px rgba(0,0,0,0.05);
        }

        .btn-google:hover {
          background-color: #f8f9fa;
          border-color: #d2d4d7;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
          transform: translateY(-1px);
        }

        .btn-google:active {
          transform: translateY(0);
          box-shadow: 0 1px 2px rgba(0,0,0,0.08);
        }

        .btn-google:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .error-message {
          background-color: #fef2f2;
          color: #dc2626;
          border: 1px solid #fecaca;
          border-radius: 8px;
          padding: 10px;
          font-size: 0.85rem;
          margin-bottom: 18px;
        }

        .footer-info {
          margin-top: 32px;
          font-size: 0.78rem;
          color: #94a3b8;
          line-height: 1.5;
        }

        .footer-info span {
          display: block;
          color: #64748b;
          font-weight: 600;
          margin-top: 4px;
        }

        /* Adaptações Responsivas para Telas de Celular */
        @media (max-width: 480px) {
          .login-card {
            padding: 30px 20px;
            border-radius: 16px;
          }

          .logo-img {
            max-height: 80px;
          }

          .system-title {
            font-size: 1.35rem;
          }

          .btn-google {
            padding: 12px 16px;
            font-size: 0.9rem;
          }
        }
      `}</style>

      <div className="login-card">
        <div className="logo-wrapper">
          <img src={logoJfc} alt="Logo EEMTI Jáder de Figueiredo Correia" className="logo-img" />
        </div>

        <span className="badge-slogan">Um novo desafio, uma nova história</span>

        <h1 className="system-title">Avaliação Online</h1>
        <p className="system-subtitle">EEMTI Jáder de Figueiredo Correia</p>

        <div className="divider"></div>

        {erro && <div className="error-message">{erro}</div>}

        <button onClick={lidarComLogin} disabled={carregando} className="btn-google">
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

        <div className="footer-info">
          🔒 Acesso seguro com sua conta institucional ou cadastrada.
          <span>Plataforma de Avaliações © JFC</span>
        </div>
      </div>
    </div>
  );
}

export default Login;