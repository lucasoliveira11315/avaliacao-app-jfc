import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export default function RotaProtegida({ apenasAdmin = false }) {
  const [statusAuth, setStatusAuth] = useState({
    carregando: true,
    autorizado: false,
    isAdmin: false
  });

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setStatusAuth({ carregando: false, autorizado: false, isAdmin: false });
        return;
      }

      try {
        const emailUser = user.email ? user.email.toLowerCase() : '';
        const docRef = doc(db, 'professores', emailUser);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const dados = docSnap.data();
          setStatusAuth({
            carregando: false,
            autorizado: true,
            isAdmin: dados.role === 'admin'
          });
        } else {
          setStatusAuth({ carregando: false, autorizado: false, isAdmin: false });
        }
      } catch (error) {
        console.error("Erro ao verificar permissão na rota:", error);
        setStatusAuth({ carregando: false, autorizado: false, isAdmin: false });
      }
    });

    return () => cancelar();
  }, []);

  if (statusAuth.carregando) {
    return (
      <div style={{ textAlign: 'center', marginTop: '80px', fontFamily: 'sans-serif' }}>
        <h3>Verificando permissões de acesso...</h3>
      </div>
    );
  }

  // Não cadastrado como professor/admin -> Redireciona para o Login
  if (!statusAuth.autorizado) {
    return <Navigate to="/" replace />;
  }

  // Tentou acessar rota de admin sem ser admin -> Redireciona para o Dashboard
  if (apenasAdmin && !statusAuth.isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  // Liberado -> Renderiza a página solicitada
  return <Outlet />;
}