import { useEffect, useState, useCallback, useRef, memo } from 'react';
import { auth, db } from '../firebase';
import { signOut } from 'firebase/auth';
import { collection, addDoc, doc, writeBatch } from 'firebase/firestore';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { GoogleGenAI } from '@google/genai';
import { Container, Title, Text, Button, Group, Paper, SimpleGrid, Select, FileInput, TextInput, Alert, Stack } from '@mantine/core';
import FormularioQuestao from '../components/FormularioQuestao';
import { ESTADO_INICIAL_QUESTAO, htmlEstaVazio, formatarQuestaoParaBanco } from '../utils/questoes';

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

// ============================================================================
// SUBCOMPONENTE 1: Barra isolada para digitar o nome da avaliação.
// Como o estado "nome" vive APENAS aqui dentro, digitar letras no TextInput
// re-renderiza somente este pequeno bloco, sem tocar nas 15+ questões abaixo!
// ============================================================================
const BarraVinculoAvaliacao = memo(function BarraVinculoAvaliacao({
  nomeSugerido,
  avaliacaoVinculada,
  onCriarAvaliacao
}) {
  const [nome, setNome] = useState(nomeSugerido || '');
  const [salvando, setSalvando] = useState(false);

  const lidarComCliqueSalvar = async () => {
    if (!nome.trim()) {
      alert('Por favor, digite um nome para a avaliação.');
      return;
    }
    setSalvando(true);
    try {
      await onCriarAvaliacao(nome.trim());
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Alert color="green" variant="light" radius="md" title="📁 Vincular a uma Avaliação" mb="lg">
      <Group gap="sm" mt="xs">
        <TextInput
          style={{ flex: 1 }}
          value={avaliacaoVinculada ? avaliacaoVinculada.nome : nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex: Avaliação de Funções - 1º Bimestre"
          disabled={avaliacaoVinculada !== null}
        />
        {avaliacaoVinculada ? (
          <Button disabled color="green">
            ✅ Vinculado
          </Button>
        ) : (
          <Button onClick={lidarComCliqueSalvar} color="green" loading={salvando}>
            💾 Salvar Nome
          </Button>
        )}
      </Group>
      {!avaliacaoVinculada && (
        <Text size="xs" c="orange.8" mt="xs">
          ⚠️ Salve o nome da avaliação antes de começar a enviar as questões para o banco.
        </Text>
      )}
    </Alert>
  );
});

// ============================================================================
// SUBCOMPONENTE 2: Card individual de cada questão na lista de revisão.
// Envolvido em React.memo e usando o "questao.id" nas callbacks estáveis,
// garante que adicionar/remover uma questão não re-renderize os outros cards.
// ============================================================================
const CardQuestaoRevisao = memo(function CardQuestaoRevisao({
  questao,
  numeroQuestao,
  professorId,
  avaliacaoId,
  avaliacaoNome,
  modeloSelecionado,
  onAdicionarAbaixo,
  onRemover,
  onChange
}) {
  return (
    <Paper
      p="md"
      radius="md"
      withBorder
      bg="gray.0"
      style={{ borderColor: questao.temImagem ? '#f59e0b' : undefined }}
    >
      <Group justify="space-between" mb="sm">
        <Text fw={700} c={questao.esFormularioManual ? 'indigo' : undefined}>
          Questão {numeroQuestao} {questao.esFormularioManual ? '(Inserção Manual)' : ''}
        </Text>
        <Group gap="xs">
          <Button size="xs" variant="default" onClick={() => onAdicionarAbaixo(questao.id)}>
            + Questão em branco
          </Button>
          <Button size="xs" color="red" variant="subtle" onClick={() => onRemover(questao.id)}>
            Excluir
          </Button>
        </Group>
      </Group>

      {questao.temImagem && (
        <Alert color="amber" variant="filled" mb="sm">
          ⚠️ A IA encontrou uma imagem! Substitua a marcação "[COLE A IMAGEM AQUI]" pela imagem (Ctrl+V) no quadro abaixo.
        </Alert>
      )}

      <FormularioQuestao
        questaoId={questao.id}
        professorId={professorId}
        dadosIniciais={questao}
        avaliacaoId={avaliacaoId}
        avaliacaoNome={avaliacaoNome}
        exigirAvaliacao={true}
        origem={questao.esFormularioManual ? 'manual' : `ia_${modeloSelecionado}_individual`}
        titulo=""
        textoBotaoSalvar="💾 Enviar ao Banco de Dados"
        onChange={onChange}
        onSucesso={onRemover}
      />
    </Paper>
  );
});

function Dashboard() {
  // Recebe 'usuario' e 'isAdmin' diretamente do RotaProtegida via Outlet context
  const { usuario, isAdmin } = useOutletContext();
  const navigate = useNavigate();

  // Estados da IA
  const [arquivoPdf, setArquivoPdf] = useState(null);
  const [statusIA, setStatusIA] = useState('');
  const [questoesExtraidas, setQuestoesExtraidas] = useState([]);

  const [modelosDisponiveis, setModelosDisponiveis] = useState([]);
  const [modeloSelecionado, setModeloSelecionado] = useState('');
  const [carregandoModelos, setCarregandoModelos] = useState(true);

  // Estado da avaliação vinculada (só muda 1 vez: quando o professor clica em "Salvar Nome")
  const [nomeSugeridoPdf, setNomeSugeridoPdf] = useState('');
  const [avaliacaoVinculada, setAvaliacaoVinculada] = useState(null);

  // Armazena em memória as edições feitas em cada questão da lista sem re-renderizar o Dashboard
  const edicoesQuestoesRef = useRef({});

  useEffect(() => {
    let ativo = true;
    const buscarModelosIA = async () => {
      try {
        const resposta = await ai.models.list();
        const lista = [];
        for await (const modelo of resposta) {
          const nomeLimpo = modelo.name.replace('models/', '');
          if (nomeLimpo.includes('gemini')) lista.push(nomeLimpo);
        }
        if (ativo) {
          setModelosDisponiveis(lista);
          if (lista.length > 0) setModeloSelecionado(lista[0]);
        }
      } catch (erro) {
        console.error(erro);
        if (ativo) setStatusIA('Não foi possível carregar a lista de modelos.');
      } finally {
        if (ativo) setCarregandoModelos(false);
      }
    };

    buscarModelosIA();
    return () => {
      ativo = false;
    };
  }, []);

  const lidarComLogout = async () => await signOut(auth);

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
    edicoesQuestoesRef.current = {};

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
        config: { responseMimeType: 'application/json' }
      });

      const jsonRetornado = JSON.parse(response.text);
      const questoesComId = jsonRetornado.map((q) => ({
        ...ESTADO_INICIAL_QUESTAO,
        ...q,
        id: crypto.randomUUID()
      }));
      setQuestoesExtraidas(questoesComId);
      setStatusIA(`Sucesso! ${jsonRetornado.length} questões prontas para revisão.`);
    } catch (erro) {
      console.error('Erro na IA:', erro);
      if (erro.message && erro.message.includes('503')) {
        setStatusIA(`O modelo ${modeloSelecionado} está sobrecarregado agora. Escolha outro modelo.`);
      } else {
        setStatusIA('Erro ao processar o arquivo. Tente outro modelo ou verifique o console.');
      }
    }
  };

  const criarAvaliacao = useCallback(async (nomeEscolhido) => {
    try {
      const docRef = await addDoc(collection(db, 'avaliacoes'), {
        nome: nomeEscolhido,
        professorId: usuario.uid,
        dataCriacao: new Date()
      });
      setAvaliacaoVinculada({ id: docRef.id, nome: nomeEscolhido });
      alert('✅ Avaliação registrada! Agora você pode salvar as questões nela.');
    } catch (erro) {
      console.error(erro);
      alert('Erro ao criar a avaliação.');
    }
  }, [usuario.uid]);

  // OTIMIZAÇÃO CRÍTICA: Salva as edições na ref em memória (zero re-renderizações no Dashboard!)
  const atualizarQuestaoExtraida = useCallback((idQuestao, dadosAtualizados) => {
    if (!idQuestao) return;
    edicoesQuestoesRef.current[idQuestao] = dadosAtualizados;
  }, []);

  const removerQuestaoExtraida = useCallback((idParaRemover) => {
    delete edicoesQuestoesRef.current[idParaRemover];
    setQuestoesExtraidas((prev) => prev.filter((q) => q.id !== idParaRemover));
  }, []);

  const adicionarQuestaoEmBranco = useCallback((idQuestaoReferencia) => {
    setQuestoesExtraidas((prev) => {
      const indexAtual = prev.findIndex((q) => q.id === idQuestaoReferencia);
      if (indexAtual === -1) return prev;
      const novasQuestoes = [...prev];
      novasQuestoes.splice(indexAtual + 1, 0, {
        ...ESTADO_INICIAL_QUESTAO,
        opcoes: { ...ESTADO_INICIAL_QUESTAO.opcoes },
        id: crypto.randomUUID(),
        esFormularioManual: true
      });
      return novasQuestoes;
    });
  }, []);

  // Gravação em lote atômica via writeBatch + formatarQuestaoParaBanco centralizado
  const salvarLoteNoBanco = async () => {
    if (!avaliacaoVinculada) {
      alert('⚠️ Atenção: Salve o Nome da Avaliação primeiro!');
      return;
    }

    // Mescla cada questão original com as edições salvas em edicoesQuestoesRef
    const questoesMescladas = questoesExtraidas.map((q) => ({
      ...q,
      ...(edicoesQuestoesRef.current[q.id] || {})
    }));

    const questoesValidas = questoesMescladas.filter((q) => !htmlEstaVazio(q.enunciado));
    if (questoesValidas.length === 0) {
      alert('Nenhuma questão preenchida para salvar.');
      return;
    }

    setStatusIA('Salvando as questões restantes...');
    try {
      const dataBase = Date.now();
      const batch = writeBatch(db);

      questoesValidas.forEach((q, i) => {
        const novoDocRef = doc(collection(db, 'questoes'));
        const docFormatado = formatarQuestaoParaBanco(q, {
          professorId: usuario.uid,
          avaliacaoId: avaliacaoVinculada.id,
          avaliacaoNome: avaliacaoVinculada.nome,
          dataCriacao: new Date(dataBase + i * 50),
          origem: q.esFormularioManual ? 'manual_lote' : `ia_${modeloSelecionado}_lote`
        });
        batch.set(novoDocRef, docFormatado);
      });

      await batch.commit();

      setStatusIA('✅ Todas as questões restantes foram salvas!');
      edicoesQuestoesRef.current = {};
      setQuestoesExtraidas([]);
      setArquivoPdf(null);
      setAvaliacaoVinculada(null);
      setNomeSugeridoPdf('');
    } catch (erro) {
      console.error(erro);
      setStatusIA('Erro ao salvar no banco.');
    }
  };

  const limparTudo = () => {
    edicoesQuestoesRef.current = {};
    setQuestoesExtraidas([]);
    setAvaliacaoVinculada(null);
    setNomeSugeridoPdf('');
  };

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
        Olá, <strong>{usuario?.displayName || usuario?.email}</strong>.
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
                  setNomeSugeridoPdf(file.name.replace(/\.[^/.]+$/, ''));
                  setAvaliacaoVinculada(null);
                  setStatusIA(`Arquivo "${file.name}" carregado.`);
                } else {
                  setArquivoPdf(null);
                  setStatusIA('');
                }
              }}
            />

            <Select
              label="Modelo da IA"
              placeholder={carregandoModelos ? 'Carregando modelos...' : 'Selecione o modelo'}
              data={modelosDisponiveis.map((m) => ({ value: m, label: m }))}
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
          <FormularioQuestao
            professorId={usuario.uid}
          />
        </Paper>
      </SimpleGrid>

      {questoesExtraidas.length > 0 && (
        <Paper mt="xl" p="xl" radius="md" withBorder bg="white">
          <BarraVinculoAvaliacao
            key={nomeSugeridoPdf}
            nomeSugerido={nomeSugeridoPdf}
            avaliacaoVinculada={avaliacaoVinculada}
            onCriarAvaliacao={criarAvaliacao}
          />

          <Group justify="space-between" align="center" mb="lg">
            <Title order={2} size="h3">
              📝 Revisão e Edição (Faltam: {questoesExtraidas.length})
            </Title>
            <Button color="red" variant="outline" onClick={limparTudo}>
              Cancelar Tudo
            </Button>
          </Group>

          <Stack gap="lg">
            {questoesExtraidas.map((q, indexQuestao) => (
              <CardQuestaoRevisao
                key={q.id}
                questao={q}
                numeroQuestao={indexQuestao + 1}
                professorId={usuario.uid}
                avaliacaoId={avaliacaoVinculada?.id || null}
                avaliacaoNome={avaliacaoVinculada?.nome || null}
                modeloSelecionado={modeloSelecionado}
                onAdicionarAbaixo={adicionarQuestaoEmBranco}
                onRemover={removerQuestaoExtraida}
                onChange={atualizarQuestaoExtraida}
              />
            ))}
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