import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { GoogleGenAI } from '@google/genai';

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
  const [questoesExtraidas, setQuestoesExtraidas] = useState([]);
  
  // NOVOS ESTADOS: Para a lista de modelos
  const [modelosDisponiveis, setModelosDisponiveis] = useState([]);
  const [modeloSelecionado, setModeloSelecionado] = useState('');
  const [carregandoModelos, setCarregandoModelos] = useState(false);

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUsuario(user);
        buscarModelosIA(); // Busca os modelos assim que o usuário loga
      } else {
        navigate('/');
      }
    });
    return () => cancelar();
  }, [navigate]);

  const lidarComLogout = async () => await signOut(auth);

  // NOVA FUNÇÃO: Busca os modelos disponíveis na API
  const buscarModelosIA = async () => {
    setCarregandoModelos(true);
    try {
      const resposta = await ai.models.list();
      const lista = [];
      
      // Itera sobre a resposta da API para pegar os nomes dos modelos
      for await (const modelo of resposta) {
        // Filtra para pegar apenas os modelos 'gemini' (ignora modelos de áudio antigos, etc)
        // O nome vem no formato 'models/gemini-...', nós limpamos para ficar só 'gemini-...'
        const nomeLimpo = modelo.name.replace('models/', '');
        if (nomeLimpo.includes('gemini')) {
          lista.push(nomeLimpo);
        }
      }
      
      setModelosDisponiveis(lista);
      // Seleciona o primeiro da lista por padrão, se houver
      if (lista.length > 0) {
        setModeloSelecionado(lista[0]);
      }
    } catch (erro) {
      console.error("Erro ao buscar modelos:", erro);
      setStatusIA("Não foi possível carregar a lista de modelos.");
    } finally {
      setCarregandoModelos(false);
    }
  };

  // --- FUNÇÕES DA INSERÇÃO MANUAL ---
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

  // --- FUNÇÕES DA IA ---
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
    if (!arquivoPdf || !modeloSelecionado) return;
    setStatusIA(`Enviando para o modelo ${modeloSelecionado}... (Aguarde)`);
    setQuestoesExtraidas([]);

    try {
      const pdfBase64 = await converterParaBase64(arquivoPdf);

      // Usamos o modelo que o usuário selecionou no dropdown
      const response = await ai.models.generateContent({
        model: modeloSelecionado, 
        contents: [
          {
            inlineData: { data: pdfBase64, mimeType: 'application/pdf' }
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
          responseMimeType: "application/json", 
        }
      });

      const jsonRetornado = JSON.parse(response.text);
      setQuestoesExtraidas(jsonRetornado);
      setStatusIA(`Sucesso! ${jsonRetornado.length} questões extraídas pelo ${modeloSelecionado}.`);

    } catch (erro) {
      console.error("Erro na IA:", erro);
      
      // Tratamento especial para erro 503 (sobrecarga)
      if (erro.message && erro.message.includes('503')) {
        setStatusIA(`O modelo ${modeloSelecionado} está sobrecarregado agora. Tente escolher outro modelo na lista acima.`);
      } else {
        setStatusIA('Erro ao processar o arquivo. Tente outro modelo ou verifique o console.');
      }
    }
  };

  const salvarLoteNoBanco = async () => {
    setStatusIA('Salvando lote no banco de dados...');
    try {
      for (const q of questoesExtraidas) {
        await addDoc(collection(db, "questoes"), {
          enunciado: q.enunciado,
          opcoes: q.opcoes,
          respostaCorreta: q.respostaCorreta || 'A', 
          professorId: usuario.uid,
          dataCriacao: new Date(),
          origem: `ia_${modeloSelecionado}` // Salva qual modelo gerou a questão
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
            
            <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#eef2ff', padding: '20px', borderRadius: '8px', border: '1px solid #c7d2fe' }}>
              <h2>🤖 Importar Prova (PDF)</h2>
              <div style={{ marginTop: '15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                
                {/* 1. Botão Procurar Arquivo */}
                <input type="file" accept="application/pdf" onChange={lidarComUploadPdf} />
                
                {/* 2. Dropdown de Modelos */}
                {carregandoModelos ? (
                  <p style={{ fontSize: '14px', color: '#555' }}>🔄 Buscando modelos do Gemini...</p>
                ) : (
                  <div>
                    <label style={{ fontSize: '14px', fontWeight: 'bold' }}>Modelo da IA:</label>
                    <select 
                      value={modeloSelecionado} 
                      onChange={(e) => setModeloSelecionado(e.target.value)}
                      style={{ width: '100%', padding: '10px', marginTop: '5px', borderRadius: '4px', border: '1px solid #ccc' }}
                    >
                      {modelosDisponiveis.map(modelo => (
                        <option key={modelo} value={modelo}>{modelo}</option>
                      ))}
                    </select>
                  </div>
                )}
                
                {/* 3. Botão Extrair */}
                <button 
                  onClick={processarComIA} 
                  disabled={!arquivoPdf || !modeloSelecionado || statusIA.includes('Aguarde')} 
                  style={{ width: '100%', padding: '12px', backgroundColor: (!arquivoPdf || !modeloSelecionado) ? '#a5b4fc' : '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: (!arquivoPdf || !modeloSelecionado) ? 'not-allowed' : 'pointer', fontWeight: 'bold', marginTop: '5px' }}
                >
                  {statusIA.includes('Aguarde') ? 'Processando...' : 'Extrair com Inteligência Artificial'}
                </button>
                
                {statusIA && <p style={{ fontSize: '14px', color: '#4f46e5', fontWeight: 'bold' }}>{statusIA}</p>}
              </div>
            </div>

            {/* Inserção Manual minimizada visualmente */}
            <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '8px', border: '1px solid #ddd' }}>
              <h2>✍️ Inserção Manual</h2>
              <form onSubmit={salvarQuestaoManual} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '15px' }}>
                <textarea required value={enunciado} onChange={(e) => setEnunciado(e.target.value)} rows="3" placeholder="Enunciado da pergunta..."></textarea>
                
                {opcoes.map((opcaoTexto, index) => {
                  const letra = String.fromCharCode(65 + index);
                  return (
                    <div key={index} style={{ display: 'flex', gap: '5px' }}>
                      <span style={{ padding: '8px', backgroundColor: '#eee', borderRadius: '4px', fontWeight: 'bold' }}>{letra}</span>
                      <input type="text" required value={opcaoTexto} onChange={(e) => atualizarOpcao(index, e.target.value)} placeholder={`Opção ${letra}`} style={{ flex: 1, padding: '8px' }}/>
                      <button type="button" onClick={() => removerOpcao(index)} style={{ padding: '8px', backgroundColor: '#ffcccc', color: '#cc0000', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>X</button>
                    </div>
                  )
                })}
                <button type="button" onClick={adicionarOpcao} style={{ padding: '8px', backgroundColor: '#ddd', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>+ Adicionar</button>
                <select value={indiceCorreta} onChange={(e) => setIndiceCorreta(Number(e.target.value))} style={{ padding: '5px' }}>
                  {opcoes.map((_, index) => <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>)}
                </select>
                <button type="submit" style={{ padding: '12px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Salvar Manualmente</button>
                {statusManual && <p style={{ textAlign: 'center', color: statusManual.includes('sucesso') ? 'green' : 'red', fontSize: '14px' }}>{statusManual}</p>}
              </form>
            </div>
          </div>

          {/* ÁREA DE REVISÃO */}
          {questoesExtraidas.length > 0 && (
            <div style={{ marginTop: '30px', backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ccc' }}>
              <h2>📝 Revisão das Questões Extraídas</h2>
              <p>O modelo <strong>{modeloSelecionado}</strong> encontrou <strong>{questoesExtraidas.length} questões</strong>:</p>
              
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
                        {letra}) {texto} {q.respostaCorreta === letra && "✓ (Correta)"}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <button 
                onClick={salvarLoteNoBanco} 
                style={{ padding: '15px', width: '100%', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', marginTop: '10px' }}
              >
                💾 Confirmar e Salvar Todas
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