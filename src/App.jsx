import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { MantineProvider, createTheme } from '@mantine/core';

// Estilos globais obrigatórios do Mantine e do KaTeX (fórmulas matemáticas)
import '@mantine/core/styles.css';
import 'katex/dist/katex.min.css';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import BancoQuestoes from './pages/BancoQuestoes';
import Prova from './pages/Prova';
import ResultadosProfessor from './pages/ResultadosProfessor';
import Turmas from './pages/Turmas';
import GerenciarAcessos from './pages/GerenciarAcessos';
import RotaProtegida from './components/RotaProtegida';
import MonitorConvidado from './components/MonitorConvidado';
// Definição do tema da instituição (cores e preferências)
const theme = createTheme({
  primaryColor: 'indigo',
  fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif',
});

function App() {
  return (
    <MantineProvider theme={theme}>
      <Router>
        <MonitorConvidado />
        <Routes>
          {/* ROTA PÚBLICA: Login dos Professores */}
          <Route path="/" element={<Login />} />

          {/* ROTA PÚBLICA: Alunos realizando a prova */}
          <Route path="/prova/:id" element={<Prova />} />

          {/* ROTAS PROTEGIDAS: Apenas contas cadastradas na coleção 'professores' */}
          <Route element={<RotaProtegida />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/banco" element={<BancoQuestoes />} />
            <Route path="/resultados/:id" element={<ResultadosProfessor />} />
            <Route path="/turmas" element={<Turmas />} />
          </Route>

          {/* ROTA PROTEGIDA EXCLUSIVA: Apenas Administradores (role === 'admin') */}
          <Route element={<RotaProtegida apenasAdmin={true} />}>
            <Route path="/gerenciar-acessos" element={<GerenciarAcessos />} />
          </Route>
        </Routes>
      </Router>
    </MantineProvider>
  );
}

export default App;