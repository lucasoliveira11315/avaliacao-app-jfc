import { useEffect, useState } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';

function Turmas() {
  const [usuario, setUsuario] = useState(null);
  const [turmas, setTurmas] = useState([]);
  const [novaTurma, setNovaTurma] = useState('');
  const [carregando, setCarregando] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUsuario(user);
        carregarTurmas(user.uid);
      } else {
        navigate('/');
      }
    });
    return () => cancelar();
  }, [navigate]);

  const carregarTurmas = async (uid) => {
    try {
      setCarregando(true);
      const q = query(collection(db, "turmas"), where("professorId", "==", uid));
      const querySnapshot = await getDocs(q);
      const lista = [];
      querySnapshot.forEach((d) => lista.push({ id: d.id, ...d.data() }));
      setTurmas(lista);
    } catch (err) {
      console.error(err);
    } finally {
      setCarregando(false);
    }
  };

  const criarTurma = async (e) => {
    e.preventDefault();
    if (!novaTurma.trim()) return alert("Digite o nome da turma.");

    try {
      const docRef = await addDoc(collection(db, "turmas"), {
        nome: novaTurma.trim(),
        professorId: usuario.uid,
        dataCriacao: new Date()
      });
      setTurmas([...turmas, { id: docRef.id, nome: novaTurma.trim(), professorId: usuario.uid }]);
      setNovaTurma('');
    } catch (err) {
      console.error(err);
      alert("Erro ao cadastrar turma.");
    }
  };

  const excluirTurma = async (id, nome) => {
    if (!window.confirm(`Deseja realmente excluir a turma "${nome}"?`)) return;
    try {
      await deleteDoc(doc(db, "turmas", id));
      setTurmas(turmas.filter(t => t.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', padding: '20px', fontFamily: 'sans-serif' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto', backgroundColor: 'white', padding: '30px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <h1 style={{ margin: 0, color: '#1e293b', fontSize: '22px' }}>🏫 Minhas Turmas</h1>
            <p style={{ color: '#64748b', fontSize: '14px', margin: '4px 0 0 0' }}>Cadastre as turmas que realizarão suas avaliações.</p>
          </div>
          <button onClick={() => navigate('/banco')} style={{ padding: '10px 18px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
            ⬅ Banco de Questões
          </button>
        </div>

        {/* Formulário de Criação */}
        <form onSubmit={criarTurma} style={{ display: 'flex', gap: '10px', marginBottom: '30px' }}>
          <input 
            type="text" 
            placeholder="Ex: 3º Ano A - Matutino" 
            value={novaTurma} 
            onChange={(e) => setNovaTurma(e.target.value)} 
            style={{ flex: 1, padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '15px' }}
          />
          <button type="submit" style={{ padding: '12px 24px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', fontSize: '15px' }}>
            ➕ Cadastrar Turma
          </button>
        </form>

        {/* Lista de Turmas */}
        {carregando ? (
          <p style={{ color: '#64748b' }}>Carregando turmas...</p>
        ) : turmas.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
            <p style={{ color: '#64748b', margin: 0 }}>Nenhuma turma cadastrada. Crie uma turma para associar aos seus alunos nas provas.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {turmas.map((t) => (
              <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 20px', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: '#f8fafc' }}>
                <span style={{ fontWeight: 'bold', color: '#1e293b', fontSize: '16px' }}>{t.nome}</span>
                <button onClick={() => excluirTurma(t.id, t.nome)} style={{ padding: '6px 12px', backgroundColor: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                  🗑️ Excluir
                </button>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}

export default Turmas;