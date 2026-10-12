import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import BancoQuestoes from './pages/BancoQuestoes';
import Prova from './pages/Prova';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/banco" element={<BancoQuestoes />} />
        <Route path="/prova/:id" element={<Prova />} />
      </Routes>
    </Router>
  );
}

export default App;