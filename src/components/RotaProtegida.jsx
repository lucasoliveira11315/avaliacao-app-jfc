import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Container, Stack, Loader, Text } from '@mantine/core';
import { verificarAcessoConvidado } from '../services/convidadosService';

export default function RotaProtegida({ apenasAdmin = false }) {
  const [statusAuth, setStatusAuth] = useState({
    carregando: true,
    autorizado: false,
    isAdmin: false,
    usuario: null
  });

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setStatusAuth({ carregando: false, autorizado: false, isAdmin: false, usuario: null });
        return;
      }

      try {
        if (user.isAnonymous) {
          const autorizado = await verificarAcessoConvidado(user.uid);

          setStatusAuth({
            carregando: false,
            autorizado,
            isAdmin: false,
            usuario: user
          });

          return;
        }
        const emailUser = user.email ? user.email.toLowerCase() : '';
        const docRef = doc(db, 'professores', emailUser);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const dados = docSnap.data();
          setStatusAuth({
            carregando: false,
            autorizado: true,
            isAdmin: dados.role === 'admin',
            usuario: user
          });
        } else {
          setStatusAuth({ carregando: false, autorizado: false, isAdmin: false, usuario: user });
        }
      } catch (error) {
        console.error("Erro ao verificar permissão na rota:", error);
        setStatusAuth({ carregando: false, autorizado: false, isAdmin: false, usuario: null });
      }
    });

    return () => cancelar();
  }, []);

  if (statusAuth.carregando) {
    return (
      <Container size="xs" py={80}>
        <Stack align="center" gap="md">
          <Loader size="lg" color="indigo" />
          <Text fw={500} c="dimmed">Verificando permissões de acesso...</Text>
        </Stack>
      </Container>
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

  // REFATORAÇÃO: Repassa 'usuario' e 'isAdmin' via contexto do Outlet para que páginas
  // filhas (como o Dashboard) não precisem refazer a consulta no Firestore.
  return <Outlet context={{ usuario: statusAuth.usuario, isAdmin: statusAuth.isAdmin }} />;
}