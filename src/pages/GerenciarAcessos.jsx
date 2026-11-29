import { useEffect, useState } from 'react';
import { db, auth } from '../firebase';
import { collection, doc, setDoc, deleteDoc, getDocs, getDoc, updateDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import ConfiguracaoConvidados from '../components/ConfiguracaoConvidados';

export default function GerenciarAcessos() {
  const [usuarioLogado, setUsuarioLogado] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [professores, setProfessores] = useState([]);
  const [novoEmail, setNovoEmail] = useState('');
  const [novoRole, setNovoRole] = useState('professor'); // 'professor' ou 'admin'
  const [carregando, setCarregando] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUsuarioLogado(user);
        const emailUser = user.email ? user.email.toLowerCase() : '';

        try {
          const docRef = doc(db, 'professores', emailUser);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists() && docSnap.data().role === 'admin') {
            setIsAdmin(true);
            carregarProfessores();
          } else {
            setIsAdmin(false);
            setCarregando(false);
          }
        } catch (e) {
          console.error(e);
          setIsAdmin(false);
          setCarregando(false);
        }
      } else {
        navigate('/');
      }
    });
    return () => cancelar();
  }, [navigate]);

  const carregarProfessores = async () => {
    try {
      const snap = await getDocs(collection(db, 'professores'));
      const lista = [];
      snap.forEach(d => lista.push({ email: d.id, ...d.data() }));
      setProfessores(lista);
    } catch (err) {
      console.error("Erro ao carregar lista:", err);
    } finally {
      setCarregando(false);
    }
  };

  const adicionarOuAtualizarAcesso = async (e) => {
    e.preventDefault();
    const emailLimpo = novoEmail.trim().toLowerCase();
    if (!emailLimpo) return;

    try {
      await setDoc(doc(db, 'professores', emailLimpo), {
        role: novoRole,
        autorizadoPor: usuarioLogado.email,
        dataAtualizacao: new Date()
      }, { merge: true });

      setNovoEmail('');
      carregarProfessores();
      alert(`Acesso liberado com sucesso para ${emailLimpo} como ${novoRole.toUpperCase()}!`);
    } catch (err) {
      console.error(err);
      alert("Erro ao salvar permissão.");
    }
  };

  const alternarNivel = async (emailTarget, roleAtual) => {
    const novoNivel = roleAtual === 'admin' ? 'professor' : 'admin';
    if (!window.confirm(`Deseja alterar o nível de ${emailTarget} para ${novoNivel.toUpperCase()}?`)) return;

    try {
      await updateDoc(doc(db, 'professores', emailTarget), { role: novoNivel });
      carregarProfessores();
    } catch (err) {
      console.error(err);
      alert("Erro ao alterar nível.");
    }
  };

  const removerProfessor = async (emailParaRemover) => {
    if (emailParaRemover === usuarioLogado.email.toLowerCase()) {
      alert("Você não pode remover seu próprio acesso de administrador!");
      return;
    }

    if (!window.confirm(`Tem certeza que deseja revogar o acesso de ${emailParaRemover}?`)) return;

    try {
      await deleteDoc(doc(db, 'professores', emailParaRemover));
      carregarProfessores();
    } catch (err) {
      console.error(err);
      alert("Erro ao revogar acesso.");
    }
  };

  if (carregando) return <div style={{ textAlign: 'center', marginTop: '50px', fontFamily: 'sans-serif' }}>Carregando acessos...</div>;

  if (!isAdmin) {
    return (
      <div style={{ maxWidth: '500px', margin: '50px auto', padding: '30px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', textAlign: 'center', fontFamily: 'sans-serif' }}>
        <h2 style={{ color: '#dc2626', marginTop: 0 }}>⛔ Acesso Restrito</h2>
        <p style={{ color: '#991b1b' }}>Apenas Administradores podem gerenciar as permissões do sistema.</p>
        <button onClick={() => navigate('/dashboard')} style={{ padding: '8px 16px', backgroundColor: '#374151', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', marginTop: '10px' }}>
          ⬅ Voltar para o Dashboard
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '750px', margin: '40px auto', padding: '30px', backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 4px 10px rgba(0,0,0,0.05)', fontFamily: 'sans-serif' }}>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ color: '#4f46e5', margin: 0 }}>🔑 Gerenciamento de Acessos</h2>
        <button onClick={() => navigate('/dashboard')} style={{ padding: '8px 16px', backgroundColor: '#e5e7eb', color: '#374151', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
          ⬅ Dashboard
        </button>
      </div>

      <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '25px' }}>
        Cadastre novos e-mails Google e escolha o nível de permissão no sistema.
      </p>

      {/* FORMULÁRIO DE CADASTRO */}
      <form onSubmit={adicionarOuAtualizarAcesso} style={{ display: 'flex', gap: '10px', marginBottom: '30px', flexWrap: 'wrap' }}>
        <input
          type="email"
          placeholder="exemplo@gmail.com"
          value={novoEmail}
          onChange={(e) => setNovoEmail(e.target.value)}
          required
          style={{ flex: 2, minWidth: '220px', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '15px' }}
        />
        <select value={novoRole} onChange={(e) => setNovoRole(e.target.value)} style={{ flex: 1, minWidth: '130px', padding: '12px', borderRadius: '6px', border: '1px solid #ccc', fontSize: '15px', backgroundColor: '#fff' }}>
          <option value="professor">👨‍🏫 Professor</option>
          <option value="admin">👑 Admin</option>
        </select>
        <button type="submit" style={{ padding: '12px 20px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
          ➕ Liberar Acesso
        </button>
      </form>
      <ConfiguracaoConvidados usuario={usuarioLogado} />
      <h3 style={{ color: '#374151', borderBottom: '2px solid #f3f4f6', paddingBottom: '8px', fontSize: '16px' }}>
        Usuários Cadastrados ({professores.length})
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {professores.map(p => {
          const eAdmin = p.role === 'admin';
          return (
            <div key={p.email} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', backgroundColor: eAdmin ? '#f3e8ff' : '#f9fafb', border: '1px solid', borderColor: eAdmin ? '#d8b4fe' : '#e5e7eb', borderRadius: '8px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <strong style={{ color: '#1f2937' }}>{p.email}</strong>
                <span style={{ marginLeft: '10px', fontSize: '12px', padding: '3px 8px', borderRadius: '12px', fontWeight: 'bold', backgroundColor: eAdmin ? '#e9d5ff' : '#e0e7ff', color: eAdmin ? '#6b21a8' : '#3730a3' }}>
                  {eAdmin ? '👑 Admin' : '👨‍🏫 Professor'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={() => alternarNivel(p.email, p.role)} style={{ padding: '6px 12px', backgroundColor: '#fff', border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>
                  {eAdmin ? 'Tornar professor' : 'Promover a admin'}
                </button>
                <button onClick={() => removerProfessor(p.email)} style={{ padding: '6px 12px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '12px' }}>
                  🗑️ Revogar
                </button>
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}