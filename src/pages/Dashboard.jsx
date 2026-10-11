import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

function Dashboard() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  // Estados da Inserção Manual
  const [enunciado, setEnunciado] = useState('');
  // Iniciamos com 4 campos em branco (A, B, C, D)
  const [opcoes, setOpcoes] = useState(['', '', '', '']); 
  const [indiceCorreta, setIndiceCorreta] = useState(0); // 0 = A, 1 = B, etc.
  const [statusManual, setStatusManual] = useState('');

  // Estados da IA
  const [arquivoPdf, setArquivoPdf] = useState(null);
  const [statusIA, setStatusIA] = useState('');

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      if (user) setUsuario(user);
      else navigate('/');
    });
    return () => cancelar();
  }, [navigate]);

  const lidarComLogout = async () => await signOut(auth);

  // Funções para manipular a lista de opções dinâmicas
  const atualizarOpcao = (index, valor) => {
    const novasOpcoes = [...opcoes];
    novasOpcoes[index] = valor;
    setOpcoes(novasOpcoes);
  };

  const adicionarOpcao = () => setOpcoes([...opcoes, '']);
  
  const removerOpcao = (indexParaRemover) => {
    if (opcoes.length <= 2) {
      alert("A questão precisa ter pelo menos 2 opções.");
      return;
    }
    const novasOpcoes = opcoes.filter((_, index) => index !== indexParaRemover);
    setOpcoes(novasOpcoes);
    // Ajusta a resposta correta caso a opção removida seja a selecionada ou anterior a ela
    if (indiceCorreta === indexParaRemover) setIndiceCorreta(0);
    else if (indiceCorreta > indexParaRemover) setIndiceCorreta(indiceCorreta - 1);
  };

  const salvarQuestaoManual = async (e) => {
    e.preventDefault();
    setStatusManual('Salvando...');
    
    // Transforma a lista ['', ''] num objeto { A: '', B: '' } para o banco
    const opcoesObjeto = opcoes.reduce((acc, opcaoTexto, index) => {
      const letra = String.fromCharCode(65 + index); // 65 é 'A' na tabela ASCII
      acc[letra] = opcaoTexto;
      return acc;
    }, {});

    try {
      await addDoc(collection(db, "questoes"), {
        enunciado: enunciado,
        opcoes: opcoesObjeto,
        respostaCorreta: String.fromCharCode(65 + Number(indiceCorreta)),
        professorId: usuario.uid,
        dataCriacao: new Date(),
        origem: 'manual'
      });
      setStatusManual('Questão salva com sucesso!');
      setEnunciado(''); 
      setOpcoes(['', '', '', '']); 
      setIndiceCorreta(0);
    } catch (erro) {
      console.error("Erro:", erro);
      setStatusManual('Erro ao salvar.');
    }
  };

  const lidarComUploadPdf = (e) => {
    const arquivo = e.target.files[0];
    if (arquivo) {
      setArquivoPdf(arquivo);
      setStatusIA(`Arquivo "${arquivo.name}" carregado e pronto para a IA.`);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '900px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Painel do Professor</h1>
        {usuario && (
          <button onClick={lidarComLogout} style={{ padding: '8px 16px', cursor: 'pointer', backgroundColor: '#ff4d4d', color: 'white', border: 'none', borderRadius: '4px' }}>Sair</button>
        )}
      </div>
      
      {usuario ? (
        <>
          <p>Olá, <strong>{usuario.displayName}</strong>.</p>
          <hr style={{ margin: '20px 0' }}/>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            
            {/* IA (PDF) */}
            <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#eef2ff', padding: '20px', borderRadius: '8px', border: '1px solid #c7d2fe' }}>
              <h2>🤖 Importar Prova (PDF)</h2>
              <div style={{ marginTop: '15px' }}>
                <input type="file" accept="application/pdf" onChange={lidarComUploadPdf} style={{ marginBottom: '10px' }} />
                <button disabled={!arquivoPdf} style={{ width: '100%', padding: '12px', backgroundColor: arquivoPdf ? '#4f46e5' : '#a5b4fc', color: 'white', border: 'none', borderRadius: '4px', cursor: arquivoPdf ? 'pointer' : 'not-allowed', fontWeight: 'bold' }}>
                  Processar com Inteligência Artificial
                </button>
                {statusIA && <p style={{ marginTop: '10px', fontSize: '14px', color: 'blue', fontWeight: 'bold' }}>{statusIA}</p>}
              </div>
            </div>

            {/* Inserção Manual Dinâmica */}
            <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '8px', border: '1px solid #ddd' }}>
              <h2>✍️ Inserção Manual</h2>
              <form onSubmit={salvarQuestaoManual} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '15px' }}>
                <textarea required value={enunciado} onChange={(e) => setEnunciado(e.target.value)} rows="3" placeholder="Enunciado da pergunta..."></textarea>
                
                <label style={{ fontSize: '14px', marginTop: '10px' }}><strong>Opções de Resposta:</strong></label>
                {opcoes.map((opcaoTexto, index) => {
                  const letra = String.fromCharCode(65 + index);
                  return (
                    <div key={index} style={{ display: 'flex', gap: '5px' }}>
                      <span style={{ padding: '8px', backgroundColor: '#eee', borderRadius: '4px', fontWeight: 'bold' }}>{letra}</span>
                      <input 
                        type="text" 
                        required 
                        value={opcaoTexto} 
                        onChange={(e) => atualizarOpcao(index, e.target.value)} 
                        placeholder={`Texto da opção ${letra}`} 
                        style={{ flex: 1, padding: '8px' }}
                      />
                      <button type="button" onClick={() => removerOpcao(index)} style={{ padding: '8px', backgroundColor: '#ffcccc', color: '#cc0000', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>X</button>
                    </div>
                  )
                })}
                
                <button type="button" onClick={adicionarOpcao} style={{ padding: '8px', backgroundColor: '#ddd', border: 'none', borderRadius: '4px', cursor: 'pointer', marginTop: '5px' }}>
                  + Adicionar Opção
                </button>

                <label style={{ fontSize: '14px', marginTop: '10px' }}><strong>Alternativa correta:</strong></label>
                <select value={indiceCorreta} onChange={(e) => setIndiceCorreta(Number(e.target.value))} style={{ padding: '5px' }}>
                  {opcoes.map((_, index) => (
                    <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>
                  ))}
                </select>

                <button type="submit" style={{ padding: '12px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', marginTop: '10px' }}>
                  Salvar Manualmente
                </button>
                {statusManual && <p style={{ textAlign: 'center', color: statusManual.includes('sucesso') ? 'green' : 'red', fontSize: '14px' }}>{statusManual}</p>}
              </form>
            </div>

          </div>
        </>
      ) : (
        <p>Carregando...</p>
      )}
    </div>
  );
}

export default Dashboard;