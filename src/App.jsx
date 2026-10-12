import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import BancoQuestoes from './pages/BancoQuestoes';
import Prova from './pages/Prova';
import ResultadosProfessor from './pages/ResultadosProfessor';
import Turmas from './pages/Turmas';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/banco" element={<BancoQuestoes />} />
        <Route path="/prova/:id" element={<Prova />} />
        <Route path="/resultados/:id" element={<ResultadosProfessor />} />
        <Route path="/turmas" element={<Turmas />} />
      </Routes>
    </Router>
  );
}

export default App;