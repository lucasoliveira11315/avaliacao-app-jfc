import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
// 1. Importamos o novo SDK do Gemini
import { GoogleGenAI } from '@google/genai';

// 2. Inicializamos a IA puxando a chave do arquivo .env de forma segura
const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

function Dashboard() {
  const [usuario, setUsuario] = useState(null);
  const navigate = useNavigate();

  // Estados da Inserção Manual
  const [enunciado, setEnunciado] = useState('');
  const [opcoes, setOpcoes] = useState(['', '', '', '']); 
  const [indiceCorreta, setIndiceCorreta] = useState(0);
  const [statusManual, setStatusManual] = useState('');

  // Estados da IA
  const [arquivoPdf, setArquivoPdf] = useState(null);
  const [statusIA, setStatusIA] = useState('');
  const [questoesExtraidas, setQuestoesExtraidas] = useState([]); // Guarda as questões lidas pela IA

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      if (user) setUsuario(user);
      else navigate('/');
    });
    return () => cancelar();
  }, [navigate]);

  const lidarComLogout = async () => await signOut(auth);

  // --- FUNÇÕES DA INSERÇÃO MANUAL (mantidas iguais) ---
  const atualizarOpcao = (index, valor) => {
    const novasOpcoes = [...opcoes];
    novasOpcoes[index] = valor;
    setOpcoes(novasOpcoes);
  };
  const adicionarOpcao = () => setOpcoes([...opcoes, '']);
  const removerOpcao = (index) => {
    if (opcoes.length <= 2) { alert("Mínimo de 2 opções."); return; }
    setOpcoes(opcoes.filter((_, i) => i !== index));
    if (indiceCorreta === index) setIndiceCorreta(0);
    else if (indiceCorreta > index) setIndiceCorreta(indiceCorreta - 1);
  };

  const salvarQuestaoManual = async (e) => {
    e.preventDefault();
    setStatusManual('Salvando...');
    const opcoesObjeto = opcoes.reduce((acc, texto, index) => {
      acc[String.fromCharCode(65 + index)] = texto;
      return acc;
    }, {});

    try {
      await addDoc(collection(db, "questoes"), {
        enunciado, opcoes: opcoesObjeto, 
        respostaCorreta: String.fromCharCode(65 + Number(indiceCorreta)),
        professorId: usuario.uid, dataCriacao: new Date(), origem: 'manual'
      });
      setStatusManual('Questão salva com sucesso!');
      setEnunciado(''); setOpcoes(['', '', '', '']); setIndiceCorreta(0);
    } catch (erro) {
      console.error(erro); setStatusManual('Erro ao salvar.');
    }
  };

  // --- FUNÇÕES DA INTELIGÊNCIA ARTIFICIAL ---
  const lidarComUploadPdf = (e) => {
    const arquivo = e.target.files[0];
    if (arquivo) {
      setArquivoPdf(arquivo);
      setStatusIA(`Arquivo "${arquivo.name}" pronto para envio.`);
    }
  };

  const converterParaBase64 = (arquivo) => {
    return new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onloadend = () => resolve(leitor.result.split(',')[1]);
      leitor.onerror = reject;
      leitor.readAsDataURL(arquivo);
    });
  };

  const processarComIA = async () => {
    if (!arquivoPdf) return;
    setStatusIA('Lendo PDF e pensando... (Isso pode levar de 5 a 15 segundos)');
    setQuestoesExtraidas([]); // Limpa resultados anteriores

    try {
      const pdfBase64 = await converterParaBase64(arquivoPdf);

      // 3. Chamando o Gemini 1.5 Flash (rápido e excelente com PDFs)
      const response = await ai.models.generateContent({
        model: 'gemini-1.5-flash',
        contents: [
          {
            inlineData: {
              data: pdfBase64,
              mimeType: 'application/pdf'
            }
          },
          `Você é um assistente especialista em provas. Leia este PDF e extraia todas as questões de múltipla escolha.
           Retorne APENAS um array JSON, sem nenhuma marcação markdown (sem \`\`\`json).
           O formato de CADA questão deve ser estritamente este:
           [
             {
               "enunciado": "Texto da pergunta",
               "opcoes": { "A": "Opção 1", "B": "Opção 2", "C": "Opção 3", "D": "Opção 4" },
               "respostaCorreta": "A"
             }
           ]`
        ],
        config: {
          // Forçamos o Gemini a nos devolver os dados estruturados
          responseMimeType: "application/json", 
        }
      });

      // 4. Recebendo e traduzindo o JSON
      const jsonRetornado = JSON.parse(response.text);
      setQuestoesExtraidas(jsonRetornado);
      setStatusIA(`Sucesso! ${jsonRetornado.length} questões extraídas. Revise-as abaixo.`);

    } catch (erro) {
      console.error("Erro na IA:", erro);
      setStatusIA('Erro ao processar o arquivo. Veja o console para detalhes.');
    }
  };

  const salvarLoteNoBanco = async () => {
    setStatusIA('Salvando lote no banco de dados...');
    try {
      for (const q of questoesExtraidas) {
        await addDoc(collection(db, "questoes"), {
          enunciado: q.enunciado,
          opcoes: q.opcoes,
          // Se a IA não souber a resposta, definimos como 'A' por segurança
          respostaCorreta: q.respostaCorreta || 'A', 
          professorId: usuario.uid,
          dataCriacao: new Date(),
          origem: 'ia_gemini'
        });
      }
      setStatusIA('✅ Todas as questões foram salvas com sucesso!');
      setQuestoesExtraidas([]); 
      setArquivoPdf(null);
    } catch (erro) {
      console.error(erro);
      setStatusIA('Erro ao salvar no banco.');
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Painel do Professor</h1>
        {usuario && <button onClick={lidarComLogout} style={{ padding: '8px 16px', cursor: 'pointer', backgroundColor: '#ff4d4d', color: 'white', border: 'none', borderRadius: '4px' }}>Sair</button>}
      </div>
      
      {usuario ? (
        <>
          <p>Olá, <strong>{usuario.displayName}</strong>.</p>
          <hr style={{ margin: '20px 0' }}/>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            
            {/* BLOCO IA */}
            <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#eef2ff', padding: '20px', borderRadius: '8px', border: '1px solid #c7d2fe' }}>
              <h2>🤖 Importar Prova (PDF)</h2>
              <div style={{ marginTop: '15px' }}>
                <input type="file" accept="application/pdf" onChange={lidarComUploadPdf} style={{ marginBottom: '10px' }} />
                
                <button 
                  onClick={processarComIA} 
                  disabled={!arquivoPdf} 
                  style={{ width: '100%', padding: '12px', backgroundColor: arquivoPdf ? '#4f46e5' : '#a5b4fc', color: 'white', border: 'none', borderRadius: '4px', cursor: arquivoPdf ? 'pointer' : 'not-allowed', fontWeight: 'bold' }}
                >
                  {statusIA.includes('pensando') ? 'Processando...' : 'Extrair com Inteligência Artificial'}
                </button>
                
                {statusIA && <p style={{ marginTop: '10px', fontSize: '14px', color: '#4f46e5', fontWeight: 'bold' }}>{statusIA}</p>}
              </div>
            </div>

            {/* BLOCO MANUAL (Minimizado o código de UI para focar na IA) */}
            <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '8px', border: '1px solid #ddd' }}>
              <h2>✍️ Inserção Manual</h2>
              <form onSubmit={salvarQuestaoManual} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '15px' }}>
                <textarea required value={enunciado} onChange={(e) => setEnunciado(e.target.value)} rows="3" placeholder="Enunciado da pergunta..."></textarea>
                
                {opcoes.map((opcaoTexto, index) => {
                  const letra = String.fromCharCode(65 + index);
                  return (
                    <div key={index} style={{ display: 'flex', gap: '5px' }}>
                      <span style={{ padding: '8px', backgroundColor: '#eee', borderRadius: '4px', fontWeight: 'bold' }}>{letra}</span>
                      <input type="text" required value={opcaoTexto} onChange={(e) => atualizarOpcao(index, e.target.value)} placeholder={`Texto da opção ${letra}`} style={{ flex: 1, padding: '8px' }}/>
                      <button type="button" onClick={() => removerOpcao(index)} style={{ padding: '8px', backgroundColor: '#ffcccc', color: '#cc0000', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>X</button>
                    </div>
                  )
                })}
                <button type="button" onClick={adicionarOpcao} style={{ padding: '8px', backgroundColor: '#ddd', border: 'none', borderRadius: '4px', cursor: 'pointer', marginTop: '5px' }}>+ Adicionar Opção</button>
                <select value={indiceCorreta} onChange={(e) => setIndiceCorreta(Number(e.target.value))} style={{ padding: '5px', marginTop: '10px' }}>
                  {opcoes.map((_, index) => <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>)}
                </select>
                <button type="submit" style={{ padding: '12px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', marginTop: '10px' }}>Salvar Manualmente</button>
                {statusManual && <p style={{ textAlign: 'center', color: statusManual.includes('sucesso') ? 'green' : 'red', fontSize: '14px' }}>{statusManual}</p>}
              </form>
            </div>
          </div>

          {/* ÁREA DE REVISÃO DAS QUESTÕES DA IA */}
          {questoesExtraidas.length > 0 && (
            <div style={{ marginTop: '30px', backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ccc' }}>
              <h2>📝 Revisão das Questões Extraídas</h2>
              <p>A Inteligência Artificial encontrou <strong>{questoesExtraidas.length} questões</strong>. Revise-as abaixo:</p>
              
              {questoesExtraidas.map((q, index) => (
                <div key={index} style={{ borderBottom: '1px solid #eee', paddingBottom: '15px', marginBottom: '15px' }}>
                  <p><strong>{index + 1}. {q.enunciado}</strong></p>
                  <ul style={{ listStyleType: 'none', padding: 0 }}>
                    {Object.entries(q.opcoes).map(([letra, texto]) => (
                      <li key={letra} style={{ 
                        color: q.respostaCorreta === letra ? 'green' : 'black', 
                        fontWeight: q.respostaCorreta === letra ? 'bold' : 'normal',
                        padding: '4px 0'
                      }}>
                        {letra}) {texto} {q.respostaCorreta === letra && "✓ (Correta indicada pela IA)"}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <button 
                onClick={salvarLoteNoBanco} 
                style={{ padding: '15px', width: '100%', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', marginTop: '10px' }}
              >
                💾 Confirmar e Salvar Todas as Questões no Banco
              </button>
            </div>
          )}

        </>
      ) : (
        <p>Carregando...</p>
      )}
    </div>
  );
}

export default Dashboard;