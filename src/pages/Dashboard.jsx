import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc, doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { GoogleGenAI } from '@google/genai';
import { Container, Title, Text, Button, Group, Paper, SimpleGrid, Select, FileInput, Radio, TextInput, Textarea, Badge, Alert, Loader, Stack, ActionIcon } from '@mantine/core';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

function Dashboard() {
  const [usuario, setUsuario] = useState(null);
  const [autorizado, setAutorizado] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [verificandoAcesso, setVerificandoAcesso] = useState(true);
  const navigate = useNavigate();

  // Estados da Inserção Manual
  const [tipoManual, setTipoManual] = useState('multipla');
  const [enunciado, setEnunciado] = useState('');
  const [opcoes, setOpcoes] = useState(['', '', '', '']);
  const [indiceCorreta, setIndiceCorreta] = useState(0);
  const [espelhoResposta, setEspelhoResposta] = useState('');
  const [statusManual, setStatusManual] = useState('');

  // Estados da IA
  const [arquivoPdf, setArquivoPdf] = useState(null);
  const [statusIA, setStatusIA] = useState('');
  const [questoesExtraidas, setQuestoesExtraidas] = useState([]);

  const [modelosDisponiveis, setModelosDisponiveis] = useState([]);
  const [modeloSelecionado, setModeloSelecionado] = useState('');
  const [carregandoModelos, setCarregandoModelos] = useState(false);

  // Gerenciamento da Avaliação
  const [nomeAvaliacao, setNomeAvaliacao] = useState('');
  const [avaliacaoIdAtual, setAvaliacaoIdAtual] = useState(null);

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUsuario(user);
        const emailUser = user.email ? user.email.toLowerCase() : '';

        try {
          // Consulta o cadastro na coleção 'professores' pelo e-mail
          const docRef = doc(db, 'professores', emailUser);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            const dados = docSnap.data();
            setAutorizado(true);
            if (dados.role === 'admin') {
              setIsAdmin(true);
            }
            buscarModelosIA();
          } else {
            setAutorizado(false);
            setIsAdmin(false);
          }
        } catch (e) {
          console.error("Erro ao verificar permissão:", e);
          setAutorizado(false);
        } finally {
          setVerificandoAcesso(false);
        }
      } else {
        setAutorizado(false);
        setVerificandoAcesso(false);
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
    if (!enunciado.trim()) return alert("Digite o enunciado da questão.");

    setStatusManual('Salvando...');

    const isDiscursiva = tipoManual === 'discursiva';
    const opcoesObjeto = isDiscursiva
      ? null
      : opcoes.reduce((acc, texto, index) => {
        acc[String.fromCharCode(65 + index)] = texto;
        return acc;
      }, {});

    try {
      await addDoc(collection(db, "questoes"), {
        tipo: tipoManual,
        enunciado,
        opcoes: opcoesObjeto,
        respostaCorreta: isDiscursiva ? null : String.fromCharCode(65 + Number(indiceCorreta)),
        espelhoResposta: isDiscursiva ? espelhoResposta : '',
        professorId: usuario.uid,
        dataCriacao: new Date(),
        origem: 'manual'
      });

      setStatusManual('Questão salva com sucesso!');
      setEnunciado('');
      setOpcoes(['', '', '', '']);
      setIndiceCorreta(0);
      setEspelhoResposta('');
    } catch (erro) {
      console.error(erro);
      setStatusManual('Erro ao salvar.');
    }
  };

  // --- FUNÇÕES DA IA E PDF ---
  const lidarComUploadPdf = (e) => {
    const arquivo = e.target.files[0];
    if (arquivo) {
      setArquivoPdf(arquivo);
      const nomeSemExtensao = arquivo.name.replace(/\.[^/.]+$/, "");
      setNomeAvaliacao(nomeSemExtensao);
      setAvaliacaoIdAtual(null);
      setStatusIA(`Arquivo "${arquivo.name}" carregado e pronto.`);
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

      const response = await ai.models.generateContent({
        model: modeloSelecionado,
        contents: [
          { inlineData: { data: pdfBase64, mimeType: 'application/pdf' } },
          `Você é um assistente especialista em provas. Leia este PDF e extraia todas as questões de múltipla escolha.
           Se o enunciado possuir uma imagem, figura, gráfico ou tabela no meio do texto, insira o texto "[COLE A IMAGEM AQUI]" na exata posição onde ela deveria aparecer.
           Retorne APENAS um array JSON. O formato de CADA questão deve ser estritamente este:
           [
             {
               "enunciado": "Texto da pergunta com [COLE A IMAGEM AQUI] no local correto, se houver.",
               "opcoes": { "A": "Opção 1", "B": "Opção 2", "C": "Opção 3", "D": "Opção 4" },
               "respostaCorreta": "A",
               "temImagem": true
             }
           ]
           Use "temImagem": false se a questão for apenas texto sem figuras.`
        ],
        config: { responseMimeType: "application/json" }
      });

      const jsonRetornado = JSON.parse(response.text);
      const questoesComId = jsonRetornado.map(q => ({ ...q, id: crypto.randomUUID() }));
      setQuestoesExtraidas(questoesComId);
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

  const criarAvaliacao = async () => {
    if (!nomeAvaliacao.trim()) {
      alert("Por favor, digite um nome para a avaliação.");
      return;
    }
    try {
      const docRef = await addDoc(collection(db, "avaliacoes"), {
        nome: nomeAvaliacao,
        professorId: usuario.uid,
        dataCriacao: new Date()
      });
      setAvaliacaoIdAtual(docRef.id);
      alert("✅ Avaliação registrada! Agora você pode salvar as questões nela.");
    } catch (erro) {
      console.error(erro);
      alert("Erro ao criar a avaliação.");
    }
  };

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
    id: crypto.randomUUID(), // ID único que impede o React de reaproveitar o estado
    enunciado: '', 
    opcoes: { A: '', B: '', C: '', D: '' }, 
    respostaCorreta: 'A', 
    temImagem: false
  });
  setQuestoesExtraidas(novasQuestoes);
};

  const salvarQuestaoIndividual = async (indexQuestao, questao) => {
    if (!avaliacaoIdAtual) {
      alert("⚠️ Atenção: Por favor, salve o Nome da Avaliação (no topo da lista) antes de salvar as questões!");
      return;
    }

    try {
      await addDoc(collection(db, "questoes"), {
        tipo: 'multipla',
        enunciado: questao.enunciado,
        opcoes: questao.opcoes,
        respostaCorreta: questao.respostaCorreta || 'A',
        avaliacaoId: avaliacaoIdAtual,
        avaliacaoNome: nomeAvaliacao,
        professorId: usuario.uid,
        dataCriacao: new Date(),
        origem: `ia_${modeloSelecionado}_individual`
      });
      removerQuestaoExtraida(indexQuestao);
    } catch (erro) {
      console.error(erro);
      alert("❌ Erro ao salvar esta questão.");
    }
  };

  const salvarLoteNoBanco = async () => {
    if (!avaliacaoIdAtual) {
      alert("⚠️ Atenção: Salve o Nome da Avaliação primeiro!");
      return;
    }

    setStatusIA('Salvando as questões restantes...');
    try {
      for (const q of questoesExtraidas) {
        await addDoc(collection(db, "questoes"), {
          tipo: 'multipla',
          enunciado: q.enunciado,
          opcoes: q.opcoes,
          respostaCorreta: q.respostaCorreta || 'A',
          avaliacaoId: avaliacaoIdAtual,
          avaliacaoNome: nomeAvaliacao,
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

  const limparTudo = () => {
    setQuestoesExtraidas([]);
    setAvaliacaoIdAtual(null);
  };

  if (verificandoAcesso) {
    return (
      <Container size="xs" py={80}>
        <Stack align="center" gap="md">
          <Loader size="lg" color="indigo" />
          <Text fw={500} c="dimmed">Verificando permissões de acesso...</Text>
        </Stack>
      </Container>
    );
  }

  if (!autorizado) {
    return (
      <Container size="xs" py={80}>
        <Alert variant="light" color="red" title="⛔ Acesso Restrito" radius="md">
          <Text size="sm" mb="xs">
            A conta <strong>{usuario?.email}</strong> não possui autorização para acessar o sistema.
          </Text>
          <Text size="xs" c="dimmed" mb="md">
            Solicite a liberação do seu e-mail ao administrador do sistema.
          </Text>
          <Button color="red" onClick={lidarComLogout} fullWidth>
            Sair / Trocar de Conta
          </Button>
        </Alert>
      </Container>
    );
  }

  return (
    <Container size="lg" py="xl">
      <Group justify="space-between" align="center" mb="lg">
        <Title order={1} size="h2" c="indigo.9">Painel do Professor</Title>

        {usuario && (
          <Group gap="xs">
            {isAdmin && (
              <Button color="grape" onClick={() => navigate('/gerenciar-acessos')}>
                🔑 Liberar Acessos
              </Button>
            )}
            <Button color="teal" onClick={() => navigate('/banco')}>
              📚 Ver Banco de Questões
            </Button>
            <Button color="lime" onClick={() => navigate('/turmas')}>
              🏫 Gerenciar Turmas
            </Button>
            <Button color="red" variant="outline" onClick={lidarComLogout}>
              Sair
            </Button>
          </Group>
        )}
      </Group>

      <Text size="sm" c="dimmed" mb="xl">
        Olá, <strong>{usuario.displayName || usuario.email}</strong>.
      </Text>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">

        {/* IA */}
        {/* COLUNA 1: IMPORTAR PROVA (PDF) */}
      <Paper p="xl" radius="md" withBorder bg="indigo.0">
        <Title order={2} size="h4" mb="md" c="indigo.9">🤖 Importar Prova (PDF)</Title>
        
        <Stack gap="md">
          <FileInput
            label="Selecione a Prova em PDF"
            placeholder="Clique para selecionar o arquivo PDF"
            accept="application/pdf"
            value={arquivoPdf}
            onChange={(file) => {
              if (file) {
                setArquivoPdf(file);
                setNomeAvaliacao(file.name.replace(/\.[^/.]+$/, ""));
                setAvaliacaoIdAtual(null);
                setStatusIA(`Arquivo "${file.name}" carregado.`);
              } else {
                setArquivoPdf(null);
                setStatusIA('');
              }
            }}
          />

          <Select
            label="Modelo da IA"
            placeholder={carregandoModelos ? "Carregando modelos..." : "Selecione o modelo"}
            data={modelosDisponiveis.map(m => ({ value: m, label: m }))}
            value={modeloSelecionado}
            onChange={(val) => setModeloSelecionado(val || '')}
            disabled={carregandoModelos}
          />

          <Button 
            color="indigo" 
            fullWidth 
            onClick={processarComIA} 
            disabled={!arquivoPdf || !modeloSelecionado || statusIA.includes('Aguarde')}
            loading={statusIA.includes('Aguarde')}
          >
            {statusIA.includes('Aguarde') ? 'Processando...' : 'Extrair com IA'}
          </Button>

          {statusIA && <Text size="xs" fw={700} c="indigo">{statusIA}</Text>}
        </Stack>
      </Paper>

        {/* INSERÇÃO MANUAL */}
        <div style={{ flex: '1', minWidth: '300px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '8px', border: '1px solid #ddd' }}>
          <h2>✍️ Inserção Manual</h2>

          <form onSubmit={salvarQuestaoManual} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '15px' }}>

            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', backgroundColor: '#fff', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}>
              <strong style={{ fontSize: '13px', color: '#475569' }}>Tipo de Questão:</strong>
              <label style={{ cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', color: '#1e293b' }}>
                <input
                  type="radio"
                  name="tipoManual"
                  value="multipla"
                  checked={tipoManual === 'multipla'}
                  onChange={() => setTipoManual('multipla')}
                  style={{ marginRight: '5px' }}
                />
                🔘 Múltipla Escolha
              </label>
              <label style={{ cursor: 'pointer', fontWeight: 'bold', fontSize: '13px', color: '#1e293b' }}>
                <input
                  type="radio"
                  name="tipoManual"
                  value="discursiva"
                  checked={tipoManual === 'discursiva'}
                  onChange={() => setTipoManual('discursiva')}
                  style={{ marginRight: '5px' }}
                />
                ✏️ Subjetiva
              </label>
            </div>

            <div style={{ backgroundColor: 'white' }}>
              <ReactQuill theme="snow" value={enunciado} onChange={setEnunciado} placeholder="Enunciado (Cole imagens aqui com Ctrl+V)" />
            </div>

            {tipoManual === 'multipla' ? (
              <>
                {opcoes.map((opcaoTexto, index) => {
                  const letra = String.fromCharCode(65 + index);
                  return (
                    <div key={index} style={{ display: 'flex', gap: '5px' }}>
                      <span style={{ padding: '8px', backgroundColor: '#eee', borderRadius: '4px', fontWeight: 'bold' }}>{letra}</span>
                      <input type="text" required value={opcaoTexto} onChange={(e) => atualizarOpcao(index, e.target.value)} placeholder={`Opção ${letra}`} style={{ flex: 1, padding: '8px' }} />
                      <button type="button" onClick={() => removerOpcao(index)} style={{ padding: '8px', backgroundColor: '#ffcccc', color: '#cc0000', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>X</button>
                    </div>
                  );
                })}
                <button type="button" onClick={adicionarOpcao} style={{ padding: '8px', backgroundColor: '#ddd', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>+ Adicionar Alternativa</button>
                <div>
                  <strong style={{ fontSize: '13px', color: '#334155' }}>Alternativa Correta: </strong>
                  <select value={indiceCorreta} onChange={(e) => setIndiceCorreta(Number(e.target.value))} style={{ padding: '5px', marginLeft: '5px' }}>
                    {opcoes.map((_, index) => <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>)}
                  </select>
                </div>
              </>
            ) : (
              <div>
                <label style={{ display: 'block', fontWeight: 'bold', fontSize: '13px', color: '#475569', marginBottom: '4px' }}>
                  Espelho de Resposta / Critérios de Correção (Visível para o Professor):
                </label>
                <textarea
                  rows="3"
                  placeholder="Instruções ou pontos essenciais esperados na resposta..."
                  value={espelhoResposta}
                  onChange={(e) => setEspelhoResposta(e.target.value)}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid #ccc', boxSizing: 'border-box' }}
                />
              </div>
            )}

            <button type="submit" style={{ padding: '12px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', marginTop: '10px' }}>
              Salvar Manualmente
            </button>
            {statusManual && <p style={{ textAlign: 'center', color: statusManual.includes('sucesso') ? 'green' : 'red', fontSize: '14px' }}>{statusManual}</p>}
          </form>
        </div>
      </SimpleGrid>

      {/* ÁREA DE REVISÃO EDITÁVEL */}
      {questoesExtraidas.length > 0 && (
        <div style={{ marginTop: '30px', backgroundColor: '#fff', padding: '20px', borderRadius: '8px', border: '1px solid #ccc' }}>

          <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '15px', borderRadius: '8px', marginBottom: '20px' }}>
            <h3 style={{ margin: '0 0 10px 0', color: '#166534' }}>📁 Vincular a uma Avaliação</h3>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                value={nomeAvaliacao}
                onChange={(e) => setNomeAvaliacao(e.target.value)}
                placeholder="Ex: Avaliação de Funções - 1º Bimestre"
                disabled={avaliacaoIdAtual !== null}
                style={{ flex: 1, padding: '10px', borderRadius: '4px', border: '1px solid #ccc', fontSize: '16px' }}
              />
              {avaliacaoIdAtual ? (
                <button disabled style={{ padding: '10px 20px', backgroundColor: '#22c55e', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold' }}>
                  ✅ Vinculado
                </button>
              ) : (
                <button onClick={criarAvaliacao} style={{ padding: '10px 20px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
                  💾 Salvar Nome
                </button>
              )}
            </div>
            {!avaliacaoIdAtual && <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#d97706' }}>⚠️ Salve o nome da avaliação antes de começar a enviar as questões para o banco.</p>}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h2 style={{ margin: 0 }}>📝 Revisão e Edição (Faltam: {questoesExtraidas.length})</h2>
            <button onClick={limparTudo} style={{ padding: '8px 16px', backgroundColor: '#ff4d4d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancelar Tudo</button>
          </div>

          {questoesExtraidas.map((q, indexQuestao) => (
            <div key={q.id || indexQuestao} style={{ border: '2px solid', borderColor: q.temImagem ? '#f59e0b' : '#eee', padding: '15px', marginBottom: '20px', borderRadius: '8px', backgroundColor: '#fafafa' }}>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                <strong>Questão {indexQuestao + 1}</strong>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button onClick={() => adicionarQuestaoEmBranco(indexQuestao)} style={{ padding: '4px 10px', backgroundColor: '#e5e7eb', color: '#374151', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                    + Questão em branco
                  </button>
                  <button onClick={() => removerQuestaoExtraida(indexQuestao)} style={{ padding: '4px 10px', backgroundColor: '#ffcccc', color: '#cc0000', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>
                    Excluir
                  </button>
                </div>
              </div>

              {q.temImagem && (
                <div style={{ backgroundColor: '#fef3c7', color: '#92400e', padding: '8px', borderRadius: '4px', marginBottom: '10px', fontSize: '14px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>⚠️</span> A IA encontrou uma imagem! Substitua a marcação "[COLE A IMAGEM AQUI]" pela imagem (Ctrl+V) no quadro abaixo.
                </div>
              )}

              <div style={{ backgroundColor: 'white', marginBottom: '15px' }}>
                <ReactQuill theme="snow" value={q.enunciado} onChange={(conteudo) => lidarComEdicaoQuestao(indexQuestao, 'enunciado', conteudo)} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {Object.entries(q.opcoes).map(([letra, texto]) => (
                  <div key={letra} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <span style={{ fontWeight: 'bold', width: '20px' }}>{letra})</span>
                    <input type="text" value={texto} onChange={(e) => lidarComEdicaoQuestao(indexQuestao, 'opcoes', e.target.value, letra)} style={{ flex: 1, padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }} />
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <strong style={{ fontSize: '14px' }}>Resposta Correta:</strong>
                  <select value={q.respostaCorreta} onChange={(e) => lidarComEdicaoQuestao(indexQuestao, 'respostaCorreta', e.target.value)} style={{ padding: '6px', borderRadius: '4px', border: '1px solid #ccc' }}>
                    {Object.keys(q.opcoes).map((letra) => <option key={letra} value={letra}>{letra}</option>)}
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

          <button onClick={salvarLoteNoBanco} style={{ padding: '15px', width: '100%', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', marginTop: '10px' }}>
            💾 Salvar Todas as Restantes de Uma Vez
          </button>
        </div>
      )}
    </Container>
  );
}

export default Dashboard;