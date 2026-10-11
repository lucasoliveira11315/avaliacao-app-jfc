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
  const [imagemManual, setImagemManual] = useState(null); // Novo estado para imagem manual
  const [statusManual, setStatusManual] = useState('');

  // Estados da IA
  const [arquivoPdf, setArquivoPdf] = useState(null);
  const [statusIA, setStatusIA] = useState('');
  const [questoesExtraidas, setQuestoesExtraidas] = useState([]);
  
  const [modelosDisponiveis, setModelosDisponiveis] = useState([]);
  const [modeloSelecionado, setModeloSelecionado] = useState('');
  const [carregandoModelos, setCarregandoModelos] = useState(false);

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUsuario(user);
        buscarModelosIA();
      } else {
        navigate('/');
      }
    });
    return () => cancelar();
  }, [navigate]);

  const lidarComLogout = async () => await signOut(auth);

  const buscarModelosIA = async () => {
    setCarregandoModelos(true);
    try {
      const resposta = await ai.models.list();
      const lista = [];
      for await (const modelo of resposta) {
        const nomeLimpo = modelo.name.replace('models/', '');
        if (nomeLimpo.includes('gemini')) lista.push(nomeLimpo);
      }
      setModelosDisponiveis(lista);
      if (lista.length > 0) setModeloSelecionado(lista[0]);
    } catch (erro) {
      console.error(erro);
      setStatusIA("Não foi possível carregar a lista de modelos.");
    } finally {
      setCarregandoModelos(false);
    }
  };

  // --- NOVA FUNÇÃO: Interceptar o Colar (Ctrl+V) de Imagens ---
  const lidarComColarImagem = (e, callbackSalvarImagem) => {
    const itens = e.clipboardData.items;
    for (let i = 0; i < itens.length; i++) {
      if (itens[i].type.indexOf('image') !== -1) {
        e.preventDefault(); // Impede o navegador de tentar colar texto estranho
        const arquivo = itens[i].getAsFile();
        const leitor = new FileReader();
        leitor.onload = (evento) => {
          callbackSalvarImagem(evento.target.result); // Retorna a imagem em Base64
        };
        leitor.readAsDataURL(arquivo);
        return; // Sai do loop após achar a imagem
      }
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
        enunciado, 
        opcoes: opcoesObjeto, 
        respostaCorreta: String.fromCharCode(65 + Number(indiceCorreta)),
        imagem: imagemManual, // Salva a imagem (se existir)
        professorId: usuario.uid, 
        dataCriacao: new Date(), 
        origem: 'manual'
      });
      setStatusManual('Questão salva com sucesso!');
      setEnunciado(''); setOpcoes(['', '', '', '']); setIndiceCorreta(0); setImagemManual(null);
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

      // ATUALIZAMOS O PROMPT PARA PEDIR A FLAG 'temImagem'
      const response = await ai.models.generateContent({
        model: modeloSelecionado, 
        contents: [
          { inlineData: { data: pdfBase64, mimeType: 'application/pdf' } },
          `Você é um assistente especialista em provas. Leia este PDF e extraia todas as questões de múltipla escolha.
           Analise se o enunciado da questão faz referência a uma figura, imagem, tabela ou gráfico que é necessário para responder.
           Retorne APENAS um array JSON. O formato de CADA questão deve ser estritamente este:
           [
             {
               "enunciado": "Texto da pergunta",
               "opcoes": { "A": "Opção 1", "B": "Opção 2", "C": "Opção 3", "D": "Opção 4" },
               "respostaCorreta": "A",
               "temImagem": true
             }
           ]
           Use "temImagem": false se for apenas texto.`
        ],
        config: { responseMimeType: "application/json" }
      });

      const jsonRetornado = JSON.parse(response.text);
      // Inicializamos o campo da imagem real como nulo para todas as questões extraídas
      const jsonComCamposExtras = jsonRetornado.map(q => ({...q, imagemColada: null}));
      
      setQuestoesExtraidas(jsonComCamposExtras);
      setStatusIA(`Sucesso! ${jsonRetornado.length} questões prontas para revisão.`);

    } catch (erro) {
      console.error("Erro na IA:", erro);
      if (erro.message && erro.message.includes('503')) {
        setStatusIA(`O modelo ${modeloSelecionado} está sobrecarregado agora. Escolha outro modelo.`);
      } else {
        setStatusIA('Erro ao processar o arquivo. Tente outro modelo ou verifique o console.');
      }
    }
  };

  // --- FUNÇÕES DE REVISÃO E EDIÇÃO ---
  const lidarComEdicaoQuestao = (indexQuestao, campo, valor, letraOpcao = null) => {
    const novasQuestoes = [...questoesExtraidas];
    if (letraOpcao) novasQuestoes[indexQuestao].opcoes[letraOpcao] = valor;
    else novasQuestoes[indexQuestao][campo] = valor;
    setQuestoesExtraidas(novasQuestoes);
  };

  const removerQuestaoExtraida = (indexParaRemover) => {
    const novasQuestoes = questoesExtraidas.filter((_, index) => index !== indexParaRemover);
    setQuestoesExtraidas(novasQuestoes);
  };

  const adicionarQuestaoEmBranco = (indexAtual) => {
    const novasQuestoes = [...questoesExtraidas];
    novasQuestoes.splice(indexAtual + 1, 0, {
      enunciado: '', opcoes: { A: '', B: '', C: '', D: '' }, respostaCorreta: 'A', temImagem: false, imagemColada: null
    });
    setQuestoesExtraidas(novasQuestoes);
  };

  const salvarQuestaoIndividual = async (indexQuestao, questao) => {
    try {
      await addDoc(collection(db, "questoes"), {
        enunciado: questao.enunciado,
        opcoes: questao.opcoes,
        respostaCorreta: questao.respostaCorreta || 'A',
        imagem: questao.imagemColada, // Envia a imagem se houver
        professorId: usuario.uid,
        dataCriacao: new Date(),
        origem: `ia_${modeloSelecionado}_individual`
      });
      removerQuestaoExtraida(indexQuestao);
      alert("✅ Questão salva no banco com sucesso!");
    } catch (erro) {
      console.error(erro);
      alert("❌ Erro ao salvar esta questão.");
    }
  };

  const salvarLoteNoBanco = async () => {
    setStatusIA('Salvando as questões restantes...');
    try {
      for (const q of questoesExtraidas) {
        await addDoc(collection(db, "questoes"), {
          enunciado: q.enunciado,
          opcoes: q.opcoes,
          respostaCorreta: q.respostaCorreta || 'A', 
          imagem: q.imagemColada,
          professorId: usuario.uid,
          dataCriacao: new Date(),
          origem: `ia_${modeloSelecionado}_lote`
        });
      }
      setStatusIA('✅ Todas as questões restantes foram salvas!');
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
            {/* IA */}
            <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#eef2ff', padding: '20px', borderRadius: '8px', border: '1px solid #c7d2fe' }}>
              <h2>🤖 Importar Prova (PDF)</h2>
              <div style={{ marginTop: '15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <input type="file" accept="application/pdf" onChange={lidarComUploadPdf} />
                
                {carregandoModelos ? (
                  <p style={{ fontSize: '14px', color: '#555' }}>🔄 Buscando modelos...</p>
                ) : (
                  <div>
                    <label style={{ fontSize: '14px', fontWeight: 'bold' }}>Modelo da IA:</label>
                    <select value={modeloSelecionado} onChange={(e) => setModeloSelecionado(e.target.value)} style={{ width: '100%', padding: '10px', marginTop: '5px', borderRadius: '4px', border: '1px solid #ccc' }}>
                      {modelosDisponiveis.map(modelo => <option key={modelo} value={modelo}>{modelo}</option>)}
                    </select>
                  </div>
                )}
                
                <button onClick={processarComIA} disabled={!arquivoPdf || !modeloSelecionado || statusIA.includes('Aguarde')} style={{ width: '100%', padding: '12px', backgroundColor: (!arquivoPdf || !modeloSelecionado) ? '#a5b4fc' : '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: (!arquivoPdf || !modeloSelecionado) ? 'not-allowed' : 'pointer', fontWeight: 'bold', marginTop: '5px' }}>
                  {statusIA.includes('Aguarde') ? 'Processando...' : 'Extrair com IA'}
                </button>
                {statusIA && <p style={{ fontSize: '14px', color: '#4f46e5', fontWeight: 'bold' }}>{statusIA}</p>}
              </div>
            </div>

            {/* MANUAL */}
            <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '8px', border: '1px solid #ddd' }}>
              <h2>✍️ Inserção Manual</h2>
              <form onSubmit={salvarQuestaoManual} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '15px' }}>
                
                <textarea 
                  required 
                  value={enunciado} 
                  onChange={(e) => setEnunciado(e.target.value)} 
                  onPaste={(e) => lidarComColarImagem(e, setImagemManual)}
                  rows="3" 
                  placeholder="Enunciado (Dica: cole imagens aqui com Ctrl+V)"
                ></textarea>
                
                {/* Visualização da imagem colada no form manual */}
                {imagemManual && (
                  <div style={{ position: 'relative', marginTop: '10px', marginBottom: '10px' }}>
                    <img src={imagemManual} alt="Anexo" style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '4px', border: '1px solid #ccc' }} />
                    <button type="button" onClick={() => setImagemManual(null)} style={{ position: 'absolute', top: '5px', right: '5px', backgroundColor: 'rgba(255,0,0,0.8)', color: 'white', border: 'none', borderRadius: '50%', width: '25px', height: '25px', cursor: 'pointer' }}>X</button>
                  </div>
                )}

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

          {/* ÁREA DE REVISÃO EDITÁVEL */}
          {questoesExtraidas.length > 0 && (
            <div style={{ marginTop: '30px', backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ccc' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>📝 Revisão e Edição (Faltam: {questoesExtraidas.length})</h2>
                <button onClick={() => setQuestoesExtraidas([])} style={{ padding: '8px 16px', backgroundColor: '#ff4d4d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar Tudo</button>
              </div>
              <p style={{ fontSize: '14px', color: '#555' }}>Edite e salve. (Dica: Use Ctrl+V dentro do enunciado para colar a imagem da questão).</p>
              
              {questoesExtraidas.map((q, indexQuestao) => (
                <div key={indexQuestao} style={{ border: '2px solid', borderColor: q.temImagem && !q.imagemColada ? '#f59e0b' : '#eee', padding: '15px', marginBottom: '20px', borderRadius: '8px', backgroundColor: '#fafafa' }}>
                  
                  {/* CABEÇALHO */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <strong>Questão {indexQuestao + 1}</strong>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button onClick={() => adicionarQuestaoEmBranco(indexQuestao)} style={{ padding: '4px 10px', backgroundColor: '#e5e7eb', color: '#374151', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                        + Linha em branco
                      </button>
                      <button onClick={() => removerQuestaoExtraida(indexQuestao)} style={{ padding: '4px 10px', backgroundColor: '#ffcccc', color: '#cc0000', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                        Excluir
                      </button>
                    </div>
                  </div>

                  {/* ALERTA DE IMAGEM DA IA */}
                  {q.temImagem && !q.imagemColada && (
                    <div style={{ backgroundColor: '#fef3c7', color: '#92400e', padding: '8px', borderRadius: '4px', marginBottom: '10px', fontSize: '14px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>⚠️</span> A IA identificou que esta questão possui uma imagem. Use uma ferramenta de recorte e cole (Ctrl+V) no campo abaixo.
                    </div>
                  )}

                  {/* CAIXA DE TEXTO (INTERCEPTA O COLAR) */}
                  <textarea 
                    value={q.enunciado} 
                    onChange={(e) => lidarComEdicaoQuestao(indexQuestao, 'enunciado', e.target.value)}
                    onPaste={(e) => lidarComColarImagem(e, (imagemBase64) => lidarComEdicaoQuestao(indexQuestao, 'imagemColada', imagemBase64))}
                    style={{ width: '100%', padding: '10px', marginBottom: '10px', border: '1px solid #ccc', borderRadius: '4px', minHeight: '60px' }}
                  />

                  {/* EXIBIÇÃO DA IMAGEM COLADA */}
                  {q.imagemColada && (
                    <div style={{ position: 'relative', marginBottom: '15px', display: 'inline-block' }}>
                      <img src={q.imagemColada} alt="Imagem da questão" style={{ maxWidth: '100%', maxHeight: '250px', borderRadius: '4px', border: '1px solid #ccc' }} />
                      <button 
                        onClick={() => lidarComEdicaoQuestao(indexQuestao, 'imagemColada', null)} 
                        style={{ position: 'absolute', top: '5px', right: '5px', backgroundColor: 'rgba(255,0,0,0.8)', color: 'white', border: 'none', borderRadius: '50%', width: '30px', height: '30px', cursor: 'pointer', fontWeight: 'bold' }}
                      >X</button>
                    </div>
                  )}
                  
                  {/* OPÇÕES */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {Object.entries(q.opcoes).map(([letra, texto]) => (
                      <div key={letra} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <span style={{ fontWeight: 'bold', width: '20px' }}>{letra})</span>
                        <input 
                          type="text" 
                          value={texto} 
                          onChange={(e) => lidarComEdicaoQuestao(indexQuestao, 'opcoes', e.target.value, letra)}
                          style={{ flex: 1, padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }}
                        />
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <strong style={{ fontSize: '14px' }}>Resposta Correta:</strong>
                      <select 
                        value={q.respostaCorreta} 
                        onChange={(e) => lidarComEdicaoQuestao(indexQuestao, 'respostaCorreta', e.target.value)}
                        style={{ padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }}
                      >
                        {Object.keys(q.opcoes).map((letra) => (
                          <option key={letra} value={letra}>{letra}</option>
                        ))}
                      </select>
                    </div>
                    
                    <button 
                      onClick={() => salvarQuestaoIndividual(indexQuestao, q)} 
                      style={{ padding: '10px 20px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}
                    >
                      💾 Enviar ao Banco de Dados
                    </button>
                  </div>
                </div>
              ))}

              <button 
                onClick={salvarLoteNoBanco} 
                style={{ padding: '15px', width: '100%', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', marginTop: '10px' }}
              >
                💾 Salvar Todas as Restantes de Uma Vez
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