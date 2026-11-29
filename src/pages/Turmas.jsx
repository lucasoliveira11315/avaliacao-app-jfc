import { useEffect, useState } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import classes from './Turmas.module.css';

function Turmas() {
  const [usuario, setUsuario] = useState(null);
  const [turmas, setTurmas] = useState([]);
  const [novaTurma, setNovaTurma] = useState('');
  const [carregando, setCarregando] = useState(true);
  const navigate = useNavigate();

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
    <div className={classes.pagina}>
      <div className={classes.painel}>
        <div className={classes.cabecalho}>
          <div>
            <h1 className={classes.titulo}>🏫 Minhas Turmas</h1>
            <p className={classes.descricao}>
              Cadastre as turmas que realizarão suas avaliações.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/banco')}
            className={`${classes.botao} ${classes.voltar}`}
          >
            ⬅ Banco de Questões
          </button>
        </div>

        <form onSubmit={criarTurma} className={classes.formulario}>
          <input
            type="text"
            aria-label="Nome da turma"
            placeholder="Ex: 3º Ano A - Matutino"
            value={novaTurma}
            onChange={(e) => setNovaTurma(e.target.value)}
            className={classes.campo}
          />
          <button
            type="submit"
            className={`${classes.botao} ${classes.cadastrar}`}
          >
            ➕ Cadastrar Turma
          </button>
        </form>

        {carregando ? (
          <p className={classes.mensagem} role="status">
            Carregando turmas...
          </p>
        ) : turmas.length === 0 ? (
          <div className={classes.vazio}>
            <p className={classes.mensagem}>
              Nenhuma turma cadastrada. Crie uma turma para associar aos seus alunos nas provas.
            </p>
          </div>
        ) : (
          <div className={classes.lista}>
            {turmas.map((t) => (
              <div key={t.id} className={classes.turma}>
                <span className={classes.nomeTurma}>{t.nome}</span>
                <button
                  type="button"
                  onClick={() => excluirTurma(t.id, t.nome)}
                  aria-label={`Excluir turma ${t.nome}`}
                  className={`${classes.botao} ${classes.excluir}`}
                >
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