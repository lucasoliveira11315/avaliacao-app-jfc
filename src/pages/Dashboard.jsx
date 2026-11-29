import { useEffect, useState, useCallback, useRef, memo } from 'react';
import { auth, db } from '../firebase';
import { signOut } from 'firebase/auth';
import { collection, addDoc, doc, writeBatch } from 'firebase/firestore';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { listarModelosIA, gerarConteudoIA } from '../services/iaService';
import { Container, Title, Text, Button, Group, Paper, SimpleGrid, Select, FileInput, TextInput, Alert, Stack, Checkbox, Badge } from '@mantine/core';
import { IconCrop } from '@tabler/icons-react';
import FormularioQuestao from '../components/FormularioQuestao';
import ModalRecortePdf from '../components/ModalRecortePdf';
import {
  ESTADO_INICIAL_QUESTAO,
  htmlEstaVazio,
  formatarQuestaoParaBanco,
  processarQuestaoExtraidaIA,
  ordenarQuestoesExtraidas
} from '../utils/questoes';
import {
  detectarEstruturaPaginasPdf,
  extrairImagensDasQuestoesPdf,
  contarImagensNoHtml,
  aplicarImagemNoEnunciado
} from '../utils/pdfImagens';
import ModalGerarQuestoesIA from '../components/ModalGerarQuestoesIA';
import classes from './Dashboard.module.css';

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
      <Group gap="sm" mt="xs" className={classes.vinculo}>
        <TextInput
          className={classes.campoVinculo}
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
  modoRecorteAtivo,
  temArquivoPdf,
  onAbrirRecortePdf,
  onAdicionarAbaixo,
  onRemover,
  onChange
}) {
  const possuiMarcadorPendente = /\[COLE A IMAGEM AQUI\]|\[IMAGEM_\d+\]/.test(questao.enunciado || '');
  const temImagemInserida = contarImagensNoHtml(questao.enunciado || '') > 0;
  const imagemPendente = Boolean(questao.temImagem && (possuiMarcadorPendente || !temImagemInserida));
  const destacarBordaImagem = imagemPendente;

  const pagIni = questao.paginaInicioPdf || questao.paginaPdf || null;
  const pagFim = questao.paginaFimPdf || pagIni;
  const quebradaEntrePaginas = Boolean(pagIni && pagFim && pagFim > pagIni);
  const rotuloPagina = !questao.esFormularioManual && pagIni
    ? (quebradaEntrePaginas ? `Págs. ${pagIni}–${pagFim}` : `Pág. ${pagIni}`)
    : null;

  return (
    <Paper
      className={classes.questao}
      radius="md"
      withBorder
      bg="gray.0"
      style={{ borderColor: destacarBordaImagem ? '#f59e0b' : undefined }}
    >
      {modoRecorteAtivo ? (
        <>
          <Group
            justify="space-between"
            align="center"
            mb="sm"
            wrap="wrap"
            gap="xs"
            className={classes.acoesQuestao}
          >
            <Group gap="xs" align="center">
              <Text fw={700} c={questao.esFormularioManual ? 'indigo' : undefined}>
                Questão {numeroQuestao} {questao.esFormularioManual ? '(Inserção Manual)' : ''}
              </Text>
              {rotuloPagina && (
                <Badge variant="light" color={quebradaEntrePaginas ? 'grape' : 'gray'} size="sm">
                  {rotuloPagina}
                </Badge>
              )}
            </Group>

            {temArquivoPdf && (
              <Button
                variant="light"
                color="indigo"
                size="xs"
                leftSection={<IconCrop size={15} />}
                onClick={() => onAbrirRecortePdf(questao.id, numeroQuestao)}
              >
                Recortar / Ajustar imagem do PDF
              </Button>
            )}
          </Group>

          {imagemPendente && (
            <Alert color="orange" variant="light" mb="sm">
              <Group
                justify="space-between"
                align="center"
                wrap="wrap"
                gap="xs"
                className={classes.acoesQuestao}
              >
                <Text size="sm">
                  ⚠️ A IA identificou uma figura nesta questão, mas não foi possível recortá-la automaticamente. Use o botão ao lado para recortar direto do PDF ou cole (Ctrl+V) no editor.
                </Text>
                {temArquivoPdf && (
                  <Button
                    size="xs"
                    color="orange"
                    variant="filled"
                    leftSection={<IconCrop size={14} />}
                    onClick={() => onAbrirRecortePdf(questao.id, numeroQuestao)}
                  >
                    Recortar do PDF
                  </Button>
                )}
              </Group>
            </Alert>
          )}

          {questao.temImagem && !imagemPendente && (
            <Alert color="indigo" variant="light" mb="sm">
              <Text size="sm">
                🖼️ Figura recortada do PDF! Confira se o enquadramento ficou adequado ou clique em <strong>Recortar / Ajustar imagem do PDF</strong> acima para ajustar manualmente.
              </Text>
            </Alert>
          )}
        </>
      ) : (
        <>
          <Group
            justify="space-between"
            align="center"
            mb="sm"
            wrap="wrap"
            gap="xs"
            className={classes.acoesQuestao}
          >
            <Group gap="xs" align="center">
              <Text fw={700} c={questao.esFormularioManual ? 'indigo' : undefined}>
                Questão {numeroQuestao} {questao.esFormularioManual ? '(Inserção Manual)' : ''}
              </Text>
              {rotuloPagina && (
                <Badge variant="light" color={quebradaEntrePaginas ? 'grape' : 'gray'} size="sm">
                  {rotuloPagina}
                </Badge>
              )}
            </Group>

            {temArquivoPdf && questao.temImagem && (
              <Button
                variant="light"
                color="indigo"
                size="xs"
                leftSection={<IconCrop size={15} />}
                onClick={() => onAbrirRecortePdf(questao.id, numeroQuestao)}
              >
                Recortar imagem do PDF
              </Button>
            )}
          </Group>

          {imagemPendente && (
            <Alert color="red" variant="filled" mb="sm">
              <Group
                justify="space-between"
                align="center"
                wrap="wrap"
                gap="xs"
                className={classes.acoesQuestao}
              >
                <Text size="sm" c="white">
                  ⚠️ A IA encontrou uma imagem! Substitua a marcação "[COLE A IMAGEM AQUI]" colando (Ctrl+V) no editor ou recortando direto do PDF.
                </Text>
                {temArquivoPdf && (
                  <Button
                    size="xs"
                    color="white"
                    variant="white"
                    c="red.8"
                    leftSection={<IconCrop size={14} />}
                    onClick={() => onAbrirRecortePdf(questao.id, numeroQuestao)}
                  >
                    Recortar do PDF
                  </Button>
                )}
              </Group>
            </Alert>
          )}
        </>
      )}

      <FormularioQuestao
        questaoId={questao.id}
        professorId={professorId}
        dadosIniciais={questao}
        avaliacaoId={avaliacaoId}
        avaliacaoNome={avaliacaoNome}
        exigirAvaliacao={true}
        origem={questao.origem || (
          questao.esFormularioManual
            ? 'manual'
            : `ia_${modeloSelecionado}_individual`
        )}
        titulo=""
        textoBotaoSalvar="Salvar no banco"
        onChange={onChange}
        onSucesso={onRemover}
        onAdicionarAbaixo={onAdicionarAbaixo}
        onRemover={onRemover}
      />
    </Paper>
  );
});

function Dashboard() {
  // Recebe 'usuario' e 'isAdmin' diretamente do RotaProtegida via Outlet context
  const { usuario, isAdmin } = useOutletContext();
  const navigate = useNavigate();

  // Estados da IA
  const [modalGeracaoAberto, setModalGeracaoAberto] = useState(false);
  const [arquivoPdf, setArquivoPdf] = useState(null);
  const [statusIA, setStatusIA] = useState('');
  const [processandoIA, setProcessandoIA] = useState(false);
  const [questoesExtraidas, setQuestoesExtraidas] = useState([]);
  const [usarLatexIA, setUsarLatexIA] = useState(false);
  const [extrairImagensIA, setExtrairImagensIA] = useState(false);
  const [modoRecorteAtivo, setModoRecorteAtivo] = useState(false);

  const [modelosDisponiveis, setModelosDisponiveis] = useState([]);
  const [modeloSelecionado, setModeloSelecionado] = useState('');
  const [carregandoModelos, setCarregandoModelos] = useState(true);

  // Estado da avaliação vinculada (só muda 1 vez: quando o professor clica em "Salvar Nome")
  const [nomeSugeridoPdf, setNomeSugeridoPdf] = useState('');
  const [avaliacaoVinculada, setAvaliacaoVinculada] = useState(null);

  // Estado do modal interativo para recortar ou ajustar imagens diretamente do PDF
  const [modalRecorteInfo, setModalRecorteInfo] = useState(null);

  // Armazena em memória as edições feitas em cada questão da lista sem re-renderizar o Dashboard
  const edicoesQuestoesRef = useRef({});
  const questoesExtraidasRef = useRef([]);

  useEffect(() => {
    questoesExtraidasRef.current = questoesExtraidas;
  }, [questoesExtraidas]);

  useEffect(() => {
    let ativo = true;
    const buscarModelosIA = async () => {
      try {
        const lista = await listarModelosIA();
        if (ativo) {
          setModelosDisponiveis(lista);
          if (lista.length > 0) setModeloSelecionado(lista[0]);
        }
      } catch (erro) {
        console.error(erro);
        if (ativo) {
          setStatusIA(
            erro.message || 'Não foi possível carregar a lista de modelos.'
          );
        }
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
    if (!arquivoPdf || !modeloSelecionado || processandoIA) return;
    setProcessandoIA(true);
    const usarRecorteImagens = extrairImagensIA;
    setModoRecorteAtivo(usarRecorteImagens);
    setStatusIA('Analisando estrutura do PDF... (Aguarde)');
    setQuestoesExtraidas([]);
    edicoesQuestoesRef.current = {};

    try {
      const [pdfBase64, estruturaPdf] = await Promise.all([
        converterParaBase64(arquivoPdf),
        detectarEstruturaPaginasPdf(arquivoPdf)
      ]);

      const notaEstruturaPdf = estruturaPdf.totalPaginas > 0
        ? estruturaPdf.paginasDuasColunas.length > 0
          ? `CONTEXTO ESTRUTURAL DETECTADO NO ARQUIVO: Este PDF possui ${estruturaPdf.totalPaginas} página(s), com diagramação em DUAS COLUNAS detectada na(s) página(s) ${estruturaPdf.paginasDuasColunas.join(', ')}.\n\n           `
          : `CONTEXTO ESTRUTURAL DETECTADO NO ARQUIVO: Este PDF possui ${estruturaPdf.totalPaginas} página(s).\n\n           `
        : '';

      const instrucaoImagens = usarRecorteImagens
        ? `5. IMAGENS E PÁGINA EXATA DE CADA FIGURA (RECORTE AUTOMÁTICO OBRIGATÓRIO):
              - Se a questão possuir uma ou mais imagens, figuras, gráficos, tirinhas, esquemas ou tabelas visuais (seja na página inicial ou na página seguinte em questões quebradas!), defina "temImagem": true, insira "<p>[IMAGEM_1]</p>" (e "<p>[IMAGEM_2]</p>" se houver segunda figura, etc.) na exata posição do "enunciado" onde cada figura aparece, e preencha OBRIGATORIAMENTE o array "imagens" na mesma ordem (NUNCA deixe "imagens": [] quando "temImagem" for true).
              - Cada item de "imagens" DEVE conter "pagina" (inteiro a partir de 1 indicando a página EXATA onde aquela figura específica está desenhada) e "box_2d": [ymin, xmin, ymax, xmax] em escala inteira de 0 a 1000 relativa àquela página:
                * ymin = distância vertical do topo daquela página até o topo da figura (0 = topo, 1000 = rodapé);
                * xmin = distância horizontal da borda esquerda daquela página até a esquerda da figura (0 = esquerda, 1000 = direita);
                * ymax = distância vertical do topo daquela página até a base da figura;
                * xmax = distância horizontal da borda esquerda daquela página até a direita da figura.
              - ATENÇÃO MÁXIMA EM QUESTÕES QUEBRADAS POR PÁGINA: Se o texto começa no fim da página 1 e a figura aparece no topo da página 2 ("paginaInicio": 1, "paginaFim": 2), o campo "pagina" dentro de "imagens" DEVE ser 2 (a página real onde a figura está visível), e NUNCA 1! Vice-versa, se a figura está no fim da página 1 e as alternativas na página 2, "pagina" dentro de "imagens" DEVE ser 1.
              - A caixa "box_2d" deve englobar toda a área visual da figura (incluindo eixos, números dos eixos, rótulos e legendas internas), SEM invadir o texto normal do enunciado, alternativas, cabeçalhos ou rodapés.
              - Quando a questão NÃO possuir figura, defina "temImagem": false e "imagens": [].`
        : `5. IMAGENS: Se a questão possuir imagem, figura, gráfico, tirinha, esquema ou tabela visual (em qualquer uma das páginas ocupadas pela questão, inclusive quando quebrada entre duas páginas!), insira "<p>[COLE A IMAGEM AQUI]</p>" na exata posição onde cada figura aparece e defina "temImagem": true (caso contrário, use "temImagem": false).`;

      const formatoJsonEsperado = usarRecorteImagens
        ? `[
             {
               "numeroOriginal": 1,
               "paginaInicio": 1,
               "paginaFim": 1,
               "coluna": "esquerda",
               "enunciado": "<p>Texto contínuo da contextualização em um único parágrafo fluido, sem quebras no meio das frases.</p><p>Comando final da questão:</p>",
               "opcoes": { "A": "Texto limpo da opção A", "B": "Texto limpo da opção B", "C": "Texto limpo da opção C", "D": "Texto limpo da opção D" },
               "respostaCorreta": "A",
               "temImagem": false,
               "imagens": []
             },
             {
               "numeroOriginal": 2,
               "paginaInicio": 1,
               "paginaFim": 2,
               "coluna": "direita",
               "enunciado": "<p>Texto inicial da questão.</p><p>[IMAGEM_1]</p><p>Pergunta final da questão:</p>",
               "opcoes": { "A": "Texto limpo da opção A", "B": "Texto limpo da opção B", "C": "Texto limpo da opção C", "D": "Texto limpo da opção D" },
               "respostaCorreta": "B",
               "temImagem": true,
               "imagens": [
                 { "pagina": 2, "box_2d": [120, 140, 460, 860] }
               ]
             }
           ]`
        : `[
             {
               "numeroOriginal": 1,
               "paginaInicio": 1,
               "paginaFim": 1,
               "coluna": "esquerda",
               "enunciado": "<p>Texto contínuo da contextualização em um único parágrafo fluido, sem quebras no meio das frases.</p><p>Comando final da questão:</p>",
               "opcoes": { "A": "Texto limpo da opção A", "B": "Texto limpo da opção B", "C": "Texto limpo da opção C", "D": "Texto limpo da opção D" },
               "respostaCorreta": "A",
               "temImagem": false
             },
             {
               "numeroOriginal": 2,
               "paginaInicio": 1,
               "paginaFim": 2,
               "coluna": "direita",
               "enunciado": "<p>Texto inicial da questão.</p><p>[COLE A IMAGEM AQUI]</p><p>Pergunta final da questão:</p>",
               "opcoes": { "A": "Texto limpo da opção A", "B": "Texto limpo da opção B", "C": "Texto limpo da opção C", "D": "Texto limpo da opção D" },
               "respostaCorreta": "B",
               "temImagem": true
             }
           ]`;

      const instrucaoMatematica = usarLatexIA
        ? `6. FÓRMULAS E FUNÇÕES MATEMÁTICAS (MODO LATEX): Sempre que houver funções, equações, frações, raízes, potências ou expressões matemáticas tanto no enunciado quanto nas alternativas ("opcoes") (ex: P(d) = 2d + 5), escreva-as em código LaTeX envolto por cifrões duplos no formato $$formula$$ (ex: $$P(d) = 2d + 5$$), sem deixar espaço em branco antes de vírgulas ou pontos finais (ex: "$$t$$, em horas" e "$$V(t) = a \\cdot t + 15$$."). NUNCA use cifrão duplo em valores monetários em reais: mantenha valores monetários como texto normal (ex: R$ 110,00). NUNCA copie caracteres matemáticos Unicode itálicos/especiais de fontes de PDF (como "𝑃", "𝑑", "𝑥"); converta-os sempre para letras ASCII normais ("P", "d", "x").`
        : `6. FÓRMULAS, SÍMBOLOS MONETÁRIOS E EXPOENTES (MODO TEXTO LIMPO):
              - NÃO use código LaTeX ($$...$$).
              - PRESERVE normalmente o símbolo monetário Real com cifrão (ex: "R$ 110,00", "R$ 5,00").
              - Para potências e expoentes numéricos, NUNCA use circunflexo como "x^2" ou "10^3"; use SEMPRE os caracteres sobrescritos Unicode nativos (⁰, ¹, ², ³, ⁴, ⁵, ⁶, ⁷, ⁸, ⁹, ⁺, ⁻), escrevendo por exemplo "f(x) = ax² + bx + c", "x³", "m²", "10⁻³".
              - Escreva funções, equações e variáveis usando letras ASCII normais do teclado (ex: "P(d) = 2d + 5" e NUNCA caracteres matemáticos itálicos de PDF como "𝑃 (𝑑) = 2𝑑 + 5").`;

      const response = await gerarConteudoIA({
        model: modeloSelecionado,
        contents: [
          { inlineData: { data: pdfBase64, mimeType: 'application/pdf' } },
          `Você é um assistente especialista em provas escolares e vestibulares. Leia todas as páginas deste PDF com máxima atenção e extraia TODAS as questões de múltipla escolha seguindo rigorosamente estas regras:
           ${notaEstruturaPdf}1. ORDEM EXATA DAS QUESTÕES E LAYOUT EM DUAS COLUNAS:
              - Retorne as questões exatamente na mesma ordem sequencial em que aparecem na prova (1, 2, 3...).
              - Em páginas com DUAS COLUNAS, leia SEMPRE toda a coluna da esquerda de cima para baixo até o fim antes de ler a coluna da direita de cima para baixo. NUNCA intercale questões lendo horizontalmente da esquerda para a direita!
              - Informe em cada questão: "numeroOriginal" (número inteiro impresso na questão, como 1, 2, 3..., ou null se não houver número), "paginaInicio" (página onde a questão começa, iniciando em 1), "paginaFim" (página onde a questão termina) e "coluna" ("esquerda", "direita" ou "unica").
           2. QUESTÕES QUEBRADAS ENTRE PÁGINAS OU COLUNAS (CONTINUIDADE OBRIGATÓRIA):
              - Muita atenção às fronteiras entre páginas e entre colunas! É muito comum uma questão começar no final de uma página (ou fim da coluna da esquerda) e terminar no topo da página seguinte (ou topo da coluna da direita), especialmente em questões que contêm imagens, gráficos, tirinhas ou tabelas.
              - Se o início do enunciado e/ou a figura estiverem no fim da página X e o restante do enunciado/figura/comando/alternativas estiverem no início da página X+1 (ou se parte das alternativas estiver na página X e o restante na página X+1), UNIFIQUE obrigatoriamente tudo em um único objeto de questão completo ("paginaInicio": X, "paginaFim": X+1).
              - NUNCA pule, descarte nem fragmente uma questão por estar dividida entre páginas, e NUNCA omita o trecho inicial ou a figura que ficou na página anterior!
              - IGNORE cabeçalhos e rodapés de página (nome da escola, cabeçalho da prova, numeração de página) que apareçam entre as partes de uma questão dividida; jamais os inclua no enunciado.
           3. LIMPEZA DO ENUNCIADO E DAS ALTERNATIVAS:
              - Em "enunciado", remova qualquer numeração/identificador do início da questão (ex: "1)", "1.", "1ª)", "01 -", "Questão 1", etc.) e remova palavras soltas como "Alternativas:" ao final.
              - Em "opcoes", inclua todas as alternativas existentes na questão ("A", "B", "C", "D", e "E" se houver 5 opções) SEM a letra ou prefixo (remova "A)", "a)", "(A)", "A -", "A."). Se uma alternativa for apenas uma imagem/gráfico sem texto, preencha com "[IMAGEM NA ALTERNATIVA A]" (ajustando a letra) em vez de deixá-la vazia.
           4. PARÁGRAFOS FLUIDOS E QUEBRAS DE LINHA CORRETAS (HTML PARA SUNEDITOR):
              - PROIBIDO copiar as quebras de linha visuais de margem/coluna do PDF! NUNCA coloque <br>, \\n ou novo <p> no meio de uma frase apenas porque a linha dobrou na margem da página, na coluna estreita ou ao lado de uma figura. Junte todas as linhas contínuas de um mesmo parágrafo com espaço simples (e reconstrua palavras separadas por hífen no fim da linha).
              - Use tags de parágrafo <p>...</p> APENAS nas divisões reais de estrutura:
                a) Cada parágrafo real do texto-base em seu próprio <p>...</p>;
                b) Quando houver um texto-base/contextualização seguido do COMANDO FINAL da questão (a frase/pergunta final que solicita a resposta, ex: encerrando o contexto em "...após o início do vazamento." e iniciando o comando "O valor do coeficiente angular...", "Assinale a alternativa...", "Qual é...", "Nessas condições, determine..."), separe SEMPRE esse comando final em um novo <p>...</p>;
                c) Títulos, créditos/fontes bibliográficas (ex: "Disponível em:...", "Fonte:...") e marcadores de imagem em <p>...</p> próprios;
                d) Em afirmativas com algarismos romanos (I, II, III, IV, V...), listas de itens ou versos de poemas/tirinhas, coloque obrigatoriamente uma quebra (<br> ou <p>) antes de cada item ou verso para que nunca fiquem juntos na mesma linha.
           ${instrucaoImagens}
           ${instrucaoMatematica}
           7. GABARITO: Use o gabarito do PDF quando existir; caso contrário, resolva a questão para determinar a alternativa correta. Em "respostaCorreta", retorne somente a letra correspondente a uma chave de "opcoes" (ex: "C"), sem explicações. Se não for possível determinar a resposta, retorne null; nunca utilize "A" como valor padrão.

           Retorne APENAS um array JSON válido seguindo esta estrutura (os 2 itens abaixo são apenas exemplos de formato):
           ${formatoJsonEsperado}`
        ],
        config: { responseMimeType: 'application/json' },
        onStatus: setStatusIA,
        validarResposta: (texto) => {
          const textoLimpo = texto
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          const jsonBruto = JSON.parse(textoLimpo);
          const listaBruta = Array.isArray(jsonBruto)
            ? jsonBruto
            : jsonBruto?.questoes;

          if (!Array.isArray(listaBruta) || listaBruta.length === 0) {
            throw new Error('O modelo não retornou questões válidas.');
          }

          const questoes = ordenarQuestoesExtraidas(
            listaBruta.map((q) => processarQuestaoExtraidaIA(q, usarLatexIA))
          );

          if (questoes.some((q) => htmlEstaVazio(q.enunciado))) {
            throw new Error('O modelo retornou uma questão sem enunciado.');
          }

          return questoes;
        }
      });

      const questoesProcessadas = response.dados;
      setModeloSelecionado(response.model);

      const questoesComId = questoesProcessadas.map((q) => ({
        ...q,
        id: crypto.randomUUID(),
        modeloIA: response.model
      }));

      if (usarRecorteImagens) {
        setStatusIA('Recortando figuras do PDF automaticamente... (Aguarde)');
        const questoesComImagens = await extrairImagensDasQuestoesPdf(arquivoPdf, questoesComId);
        const totalImagensExtraidas = questoesComImagens.reduce(
          (acc, q) => acc + (q.imagensRecortadasCount || 0),
          0
        );

        setQuestoesExtraidas(questoesComImagens);
        if (totalImagensExtraidas > 0) {
          setStatusIA(
            `Sucesso! ${questoesComImagens.length} questões extraídas (${totalImagensExtraidas} ${totalImagensExtraidas === 1 ? 'figura recortada' : 'figuras recortadas'} automaticamente).`
          );
        } else {
          setStatusIA(`Sucesso! ${questoesComImagens.length} questões prontas para revisão.`);
        }
      } else {
        setQuestoesExtraidas(questoesComId);
        setStatusIA(`Sucesso! ${questoesComId.length} questões prontas para revisão.`);
      }
    } catch (erro) {
      console.error('Erro na IA:', erro);
      setStatusIA(erro.message || 'Não foi possível processar o arquivo.');
    } finally {
      setProcessandoIA(false);
    }
  };
  const receberQuestoesGeradas = (novasQuestoes, nomeSugerido) => {
    if (questoesExtraidas.length === 0) {
      edicoesQuestoesRef.current = {};
      setAvaliacaoVinculada(null);
      setNomeSugeridoPdf(nomeSugerido);
      setArquivoPdf(null);
      setModoRecorteAtivo(false);
      setModalRecorteInfo(null);
    }

    setQuestoesExtraidas((anteriores) => [
      ...anteriores,
      ...novasQuestoes
    ]);

    requestAnimationFrame(() => {
      const revisao = document.getElementById('revisao-questoes');
      revisao?.focus({ preventScroll: true });
      revisao?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    });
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

  const abrirModalRecorte = useCallback((idQuestao, numeroQuestao) => {
    const base = questoesExtraidasRef.current.find((q) => q.id === idQuestao);
    const edicao = edicoesQuestoesRef.current[idQuestao] || {};
    const enunciadoAtual = edicao.enunciado !== undefined ? edicao.enunciado : (base?.enunciado || '');

    const pagIni = base?.paginaInicioPdf || base?.paginaPdf || 1;
    const pagFim = Math.max(pagIni, base?.paginaFimPdf || pagIni);
    const paginasQuestao = [];
    for (let p = pagIni; p <= pagFim; p++) {
      paginasQuestao.push(p);
    }

    const paginaInicial =
      edicao.paginaImagemRecente ||
      base?.paginaImagemDetectada ||
      base?.imagensIA?.[0]?.pagina ||
      pagIni;
    const quantidadeImagensAtuais = contarImagensNoHtml(enunciadoAtual);

    setModalRecorteInfo({
      idQuestao,
      numeroQuestao,
      paginaInicial,
      paginasQuestao,
      quantidadeImagensAtuais
    });
  }, []);

  const confirmarRecorteManual = useCallback((dataUrl, modo, indiceAlvo, paginaUsada) => {
    if (!modalRecorteInfo?.idQuestao || !dataUrl) return;
    const { idQuestao } = modalRecorteInfo;
    const questaoBase = questoesExtraidasRef.current.find((q) => q.id === idQuestao);
    if (!questaoBase) return;

    const qMesclada = {
      ...questaoBase,
      ...(edicoesQuestoesRef.current[idQuestao] || {})
    };

    const novoEnunciado = aplicarImagemNoEnunciado(
      qMesclada.enunciado || '',
      dataUrl,
      modo,
      indiceAlvo
    );

    const atualizada = {
      ...qMesclada,
      enunciado: novoEnunciado,
      temImagem: true,
      paginaImagemRecente: paginaUsada || qMesclada.paginaImagemRecente || qMesclada.paginaPdf || 1,
      imagensRecortadasCount: contarImagensNoHtml(novoEnunciado),
      versaoImagem: (questaoBase.versaoImagem || 0) + 1
    };

    edicoesQuestoesRef.current[idQuestao] = atualizada;
    setQuestoesExtraidas((prev) =>
      prev.map((q) => (q.id === idQuestao ? atualizada : q))
    );
  }, [modalRecorteInfo]);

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
    const semGabarito = questoesValidas.filter((q) =>
      q.tipo !== 'discursiva' && !Object.hasOwn(q.opcoes || {}, q.respostaCorreta)
    );
    if (semGabarito.length > 0) {
      alert(`Selecione a alternativa correta das ${semGabarito.length} questão(ões) sem gabarito antes de salvar o lote.`);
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
          origem: q.origem || (
            q.esFormularioManual
              ? 'manual_lote'
              : `ia_${q.modeloIA || modeloSelecionado}_lote`
          )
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
    <Container size="lg" className={classes.pagina}>
      <Group
        justify="space-between"
        align="center"
        mb="lg"
        className={classes.cabecalho}
      >
        <Title order={1} size="h2" c="indigo.9">Painel do Professor</Title>

        {usuario && (
          <Group gap="xs" className={classes.navegacao}>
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

      <SimpleGrid cols={{ base: 1, md: 2, lg: 3 }} spacing="lg">
        <Paper
          radius="md"
          withBorder
          bg="indigo.0"
          className={`${classes.painel} ${classes.painelIA}`}
        >
          <Title order={2} size="h4" mb="md" c="indigo.9">🤖 Importar Prova (PDF)</Title>

          <Stack gap="md">
            <FileInput
              label="Selecione a Prova em PDF"
              placeholder="Clique para selecionar o arquivo PDF"
              accept="application/pdf"
              value={arquivoPdf}
              disabled={processandoIA}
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
              disabled={carregandoModelos || processandoIA}
            />

            <Checkbox
              disabled={processandoIA}
              label="Extrair fórmulas matemáticas em LaTeX (KaTeX)"
              description="Se desmarcado, converte expressões para texto puro limpo (ex: P(d) = 2d + 5)"
              checked={usarLatexIA}
              onChange={(e) => setUsarLatexIA(e.currentTarget.checked)}
            />

            <Checkbox
              label="Extrair imagens do PDF automaticamente"
              description="Se desmarcado, sinaliza as questões com [COLE A IMAGEM AQUI] para inserção manual (Ctrl+V)"
              checked={extrairImagensIA}
              onChange={(e) => setExtrairImagensIA(e.currentTarget.checked)}
              disabled={processandoIA}
            />

            {extrairImagensIA && (
              <Alert color="red" variant="light" radius="md" style={{ border: '1px solid #f87171' }}>
                <Text size="xs" fw={600} c="red.9">
                  ⚠️ Atenção: Esta funcionalidade ainda está instável e pode apresentar erros no recorte ou na identificação das imagens. Revise sempre as figuras geradas antes de salvar.
                </Text>
              </Alert>
            )}

            <Button
              color="indigo"
              fullWidth
              onClick={processarComIA}
              disabled={!arquivoPdf || !modeloSelecionado || processandoIA}
              loading={processandoIA}
            >
              {processandoIA ? 'Processando...' : 'Extrair com IA'}
            </Button>

            {statusIA && <Text size="xs" fw={700} c="indigo">{statusIA}</Text>}
          </Stack>
        </Paper>

        <Paper
          radius="md"
          withBorder
          bg="grape.0"
          className={`${classes.painel} ${classes.painelIA}`}
        >
          <Stack gap="sm">
            <Title order={2} size="h4" c="grape.9">
              ✨ Criar com IA
            </Title>

            <Text size="sm" c="dimmed">
              Defina o conteúdo e gere questões inéditas para revisar.
              Você também pode copiar o prompt e usar outra IA.
            </Text>

            <Button
              color="grape"
              fullWidth
              disabled={processandoIA}
              onClick={() => setModalGeracaoAberto(true)}
            >
              Configurar questões
            </Button>
          </Stack>
        </Paper>
        <Paper
          radius="md"
          withBorder
          bg="gray.0"
          className={`${classes.painel} ${classes.painelManual}`}
        >
          <FormularioQuestao
            professorId={usuario.uid}
          />
        </Paper>
      </SimpleGrid>
      <ModalGerarQuestoesIA
        opened={modalGeracaoAberto}
        onClose={() => setModalGeracaoAberto(false)}
        modelos={modelosDisponiveis}
        modelo={modeloSelecionado}
        onModeloChange={setModeloSelecionado}
        onReceberQuestoes={receberQuestoesGeradas}
      />

      {questoesExtraidas.length > 0 && (
        <Paper
          id="revisao-questoes"
          tabIndex={-1}
          mt="xl"
          radius="md"
          withBorder
          bg="white"
          className={classes.painel}
        >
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

          <Stack gap="lg" className={classes.listaRevisao}>
            {questoesExtraidas.map((q, indexQuestao) => (
              <CardQuestaoRevisao
                key={q.id}
                questao={q}
                numeroQuestao={indexQuestao + 1}
                professorId={usuario.uid}
                avaliacaoId={avaliacaoVinculada?.id || null}
                avaliacaoNome={avaliacaoVinculada?.nome || null}
                modeloSelecionado={q.modeloIA || modeloSelecionado}
                modoRecorteAtivo={modoRecorteAtivo && q.fonte !== 'geracao_ia'}
                temArquivoPdf={Boolean(arquivoPdf) && q.fonte !== 'geracao_ia'}
                onAbrirRecortePdf={abrirModalRecorte}
                onAdicionarAbaixo={adicionarQuestaoEmBranco}
                onRemover={removerQuestaoExtraida}
                onChange={atualizarQuestaoExtraida}
              />
            ))}
          </Stack>

          <Button
            color="indigo"
            fullWidth
            size="md"
            mt="xl"
            onClick={salvarLoteNoBanco}
            className={classes.salvarLote}
          >
            💾 Salvar Todas as Restantes de Uma Vez
          </Button>
        </Paper>
      )}

      <ModalRecortePdf
        opened={Boolean(modalRecorteInfo)}
        onClose={() => setModalRecorteInfo(null)}
        arquivoPdf={arquivoPdf}
        paginaInicial={modalRecorteInfo?.paginaInicial || 1}
        paginasQuestao={modalRecorteInfo?.paginasQuestao || []}
        numeroQuestao={modalRecorteInfo?.numeroQuestao || null}
        quantidadeImagensAtuais={modalRecorteInfo?.quantidadeImagensAtuais || 0}
        onConfirmarRecorte={confirmarRecorteManual}
      />
    </Container>
  );
}

export default Dashboard;
