import { useEffect, useState, useCallback } from 'react';
import { auth, db } from '../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc, doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { GoogleGenAI } from '@google/genai';
import { 
  Container, 
  Title, 
  Text, 
  Button, 
  Group, 
  Paper, 
  SimpleGrid, 
  Select, 
  FileInput, 
  TextInput, 
  Badge, 
  Alert, 
  Loader, 
  Stack 
} from '@mantine/core';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import FormularioQuestaoManual from '../components/FormularioQuestaoManual';

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

function Dashboard() {
  const [usuario, setUsuario] = useState(null);
  const [autorizado, setAutorizado] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [verificandoAcesso, setVerificandoAcesso] = useState(true);
  const navigate = useNavigate();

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

  const lidarComEdicaoQuestao = useCallback((indexQuestao, campo, valor, letraOpcao = null) => {
    setQuestoesExtraidas((prev) => {
      const novasQuestoes = [...prev];
      if (letraOpcao) {
        novasQuestoes[indexQuestao] = {
          ...novasQuestoes[indexQuestao],
          opcoes: { ...novasQuestoes[indexQuestao].opcoes, [letraOpcao]: valor }
        };
      } else {
        novasQuestoes[indexQuestao] = {
          ...novasQuestoes[indexQuestao],
          [campo]: valor
        };
      }
      return novasQuestoes;
    });
  }, []);

  const lidarComAtualizacaoManual = useCallback((indexQuestao, dados) => {
    setQuestoesExtraidas((prev) => {
      const novasQuestoes = [...prev];
      novasQuestoes[indexQuestao] = {
        ...novasQuestoes[indexQuestao],
        ...dados
      };
      return novasQuestoes;
    });
  }, []);

  const removerQuestaoExtraida = useCallback((indexParaRemover) => {
    setQuestoesExtraidas((prev) => prev.filter((_, index) => index !== indexParaRemover));
  }, []);

  const adicionarQuestaoEmBranco = useCallback((indexAtual) => {
    setQuestoesExtraidas((prev) => {
      const novasQuestoes = [...prev];
      novasQuestoes.splice(indexAtual + 1, 0, {
        id: crypto.randomUUID(),
        esFormularioManual: true,
        tipo: 'multipla',
        enunciado: '',
        opcoes: { A: '', B: '', C: '', D: '' },
        respostaCorreta: 'A',
        espelhoResposta: ''
      });
      return novasQuestoes;
    });
  }, []);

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
      const dataBase = Date.now();
      
      for (let i = 0; i < questoesExtraidas.length; i++) {
        const q = questoesExtraidas[i];

        if (q.esFormularioManual && (!q.enunciado || !q.enunciado.trim())) {
          continue;
        }

        const timestampCriacao = new Date(dataBase + i * 50);

        await addDoc(collection(db, "questoes"), {
          tipo: q.tipo || 'multipla',
          enunciado: q.enunciado,
          opcoes: q.opcoes || null,
          respostaCorreta: q.respostaCorreta || (q.tipo === 'discursiva' ? null : 'A'),
          espelhoResposta: q.espelhoResposta || '',
          avaliacaoId: avaliacaoIdAtual,
          avaliacaoNome: nomeAvaliacao,
          professorId: usuario.uid,
          dataCriacao: timestampCriacao,
          origem: q.esFormularioManual ? 'manual_lote' : `ia_${modeloSelecionado}_lote`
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
            <Button color="teal" onClick={() => navigate('/turmas')}>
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

        <Paper p="xl" radius="md" withBorder bg="gray.0">
          <FormularioQuestaoManual
            professorId={usuario.uid}
          />
        </Paper>
      </SimpleGrid>

      {questoesExtraidas.length > 0 && (
        <Paper mt="xl" p="xl" radius="md" withBorder bg="white">

          <Alert color="green" variant="light" radius="md" title="📁 Vincular a uma Avaliação" mb="lg">
            <Group gap="sm" mt="xs">
              <TextInput
                style={{ flex: 1 }}
                value={nomeAvaliacao}
                onChange={(e) => setNomeAvaliacao(e.target.value)}
                placeholder="Ex: Avaliação de Funções - 1º Bimestre"
                disabled={avaliacaoIdAtual !== null}
              />
              {avaliacaoIdAtual ? (
                <Button disabled color="green">
                  ✅ Vinculado
                </Button>
              ) : (
                <Button onClick={criarAvaliacao} color="green">
                  💾 Salvar Nome
                </Button>
              )}
            </Group>
            {!avaliacaoIdAtual && (
              <Text size="xs" c="orange.8" mt="xs">
                ⚠️ Salve o nome da avaliação antes de começar a enviar as questões para o banco.
              </Text>
            )}
          </Alert>

          <Group justify="space-between" align="center" mb="lg">
            <Title order={2} size="h3">
              📝 Revisão e Edição (Faltam: {questoesExtraidas.length})
            </Title>
            <Button color="red" variant="outline" onClick={limparTudo}>
              Cancelar Tudo
            </Button>
          </Group>

          <Stack gap="lg">
            {questoesExtraidas.map((q, indexQuestao) => {
              if (q.esFormularioManual) {
                return (
                  <Paper key={q.id} p="md" radius="md" withBorder bg="gray.0">
                    <Group justify="space-between" mb="xs">
                      <Text fw={700} c="indigo">
                        Questão {indexQuestao + 1} (Inserção Manual)
                      </Text>
                      <Button
                        size="xs"
                        color="red"
                        variant="subtle"
                        onClick={() => removerQuestaoExtraida(indexQuestao)}
                      >
                        Excluir
                      </Button>
                    </Group>

                    <FormularioQuestaoManual
                      professorId={usuario.uid}
                      avaliacaoId={avaliacaoIdAtual}
                      titulo=""
                      onChange={(dados) => lidarComAtualizacaoManual(indexQuestao, dados)}
                      onSucesso={() => removerQuestaoExtraida(indexQuestao)}
                    />
                  </Paper>
                );
              }

              return (
                <Paper
                  key={q.id || indexQuestao}
                  p="md"
                  radius="md"
                  withBorder
                  bg="gray.0"
                  style={{ borderColor: q.temImagem ? '#f59e0b' : undefined }}
                >
                  <Group justify="space-between" mb="sm">
                    <Text fw={700}>Questão {indexQuestao + 1}</Text>
                    <Group gap="xs">
                      <Button size="xs" variant="default" onClick={() => adicionarQuestaoEmBranco(indexQuestao)}>
                        + Questão em branco
                      </Button>
                      <Button size="xs" color="red" variant="subtle" onClick={() => removerQuestaoExtraida(indexQuestao)}>
                        Excluir
                      </Button>
                    </Group>
                  </Group>

                  {q.temImagem && (
                    <Alert color="amber" variant="filled" mb="sm">
                      ⚠️ A IA encontrou uma imagem! Substitua a marcação "[COLE A IMAGEM AQUI]" pela imagem (Ctrl+V) no quadro abaixo.
                    </Alert>
                  )}

                  <Paper withBorder p="xs" bg="white" mb="md" radius="sm">
                    <ReactQuill
                      theme="snow"
                      value={q.enunciado}
                      onChange={(conteudo) => lidarComEdicaoQuestao(indexQuestao, 'enunciado', conteudo)}
                    />
                  </Paper>

                  <Stack gap="xs" mb="md">
                    {q.opcoes && Object.entries(q.opcoes).map(([letra, texto]) => (
                      <Group key={letra} gap="xs">
                        <Badge size="md" color="gray" variant="filled">{letra}</Badge>
                        <TextInput
                          style={{ flex: 1 }}
                          value={texto}
                          onChange={(e) => lidarComEdicaoQuestao(indexQuestao, 'opcoes', e.target.value, letra)}
                        />
                      </Group>
                    ))}
                  </Stack>

                  <Group justify="space-between" align="center">
                    <Group gap="xs">
                      <Text size="sm" fw={700}>Resposta Correta:</Text>
                      <Select
                        size="xs"
                        value={q.respostaCorreta}
                        onChange={(val) => lidarComEdicaoQuestao(indexQuestao, 'respostaCorreta', val || 'A')}
                        data={q.opcoes ? Object.keys(q.opcoes).map((letra) => ({ value: letra, label: letra })) : []}
                        style={{ width: 80 }}
                      />
                    </Group>

                    <Button color="teal" onClick={() => salvarQuestaoIndividual(indexQuestao, q)}>
                      💾 Enviar ao Banco de Dados
                    </Button>
                  </Group>
                </Paper>
              );
            })}
          </Stack>

          <Button color="indigo" fullWidth size="md" mt="xl" onClick={salvarLoteNoBanco}>
            💾 Salvar Todas as Restantes de Uma Vez
          </Button>

        </Paper>
      )}
    </Container>
  );
}

export default Dashboard;