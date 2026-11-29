import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  configuracaoConvidadosRef,
  sessaoConvidadoValida
} from '../services/convidadosService';

export default function MonitorConvidado() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    let ativo = true;
    let cancelarDados = () => {};

    const cancelarAuth = onAuthStateChanged(auth, (usuario) => {
      if (!ativo) return;

      cancelarDados();

      const demonstracao = usuario?.isAnonymous && pathname !== '/';
      setVisivel(Boolean(demonstracao));

      if (!demonstracao) return;

      let configuracao;
      let sessao;
      let recebeuConfiguracao = false;
      let recebeuSessao = false;
      let encerrando = false;
      let temporizador;

      function encerrar() {
        if (!ativo || encerrando) return;
        encerrando = true;

        navigate('/', {
          replace: true,
          state: { aviso: 'Sua sessão de demonstração foi encerrada.' }
        });

        signOut(auth).catch(console.error);
      }

      function verificar() {
        if (!ativo || !recebeuConfiguracao || !recebeuSessao) return;

        clearTimeout(temporizador);

        if (!sessaoConvidadoValida(configuracao, sessao)) {
          encerrar();
          return;
        }

        temporizador = setTimeout(
          encerrar,
          Math.max(0, sessao.expiraEm.toMillis() - Date.now())
        );
      }

      const cancelarConfiguracao = onSnapshot(
        configuracaoConvidadosRef,
        (snapshot) => {
          configuracao = snapshot.data();
          recebeuConfiguracao = true;
          verificar();
        },
        encerrar
      );

      const cancelarSessao = onSnapshot(
        doc(db, 'sessoesConvidado', usuario.uid),
        (snapshot) => {
          sessao = snapshot.data();
          recebeuSessao = true;
          verificar();
        },
        encerrar
      );

      cancelarDados = () => {
        cancelarConfiguracao();
        cancelarSessao();
        clearTimeout(temporizador);
      };
    });

    return () => {
      ativo = false;
      cancelarAuth();
      cancelarDados();
    };
  }, [pathname, navigate]);

  if (!visivel) return null;

  return (
    <aside
      style={{
        padding: '10px 16px',
        background: '#fff3bf',
        color: '#5c4400',
        textAlign: 'center'
      }}
    >
      Ambiente de demonstração — seus dados são temporários.
      {' '}
      <Link to="/banco">Voltar ao banco de questões</Link>
      {' · '}
      <button
        type="button"
        onClick={() => {
          navigate('/');
          signOut(auth).catch(console.error);
        }}
      >
        Sair
      </button>
    </aside>
  );
}