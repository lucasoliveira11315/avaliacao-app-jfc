import katex from 'katex';

// ============================================================================
// MODELO ÚNICO E UTILITÁRIOS DE QUESTÕES
// Se no futuro você quiser adicionar um campo novo (ex: dificuldade: 'media'),
// basta incluí-lo em ESTADO_INICIAL_QUESTAO e adicionar o componente visual
// no FormularioQuestao.jsx.
// ============================================================================

export const ESTADO_INICIAL_QUESTAO = {
  tipo: 'multipla',
  enunciado: '',
  opcoes: { A: '', B: '', C: '', D: '' },
  respostaCorreta: 'A',
  espelhoResposta: ''
};

export const htmlEstaVazio = (html = '') =>
  !/<(img|table|iframe)/i.test(html) && !html.replace(/<[^>]*>|&nbsp;|&#8203;|\u200B/g, '').trim(); // Remove tags vazias do SunEditor

// Verifica se um texto possui marcação HTML ou fórmulas renderizadas (KaTeX/SunEditor)
export const contemHtml = (texto = '') => typeof texto === 'string' && /<[a-z][\s\S]*>/i.test(texto);

// Limpa o HTML retornado pelo SunEditor ao editar uma alternativa:
// - Remove a tag <p>...</p> externa única para manter alinhamento inline na alternativa
// - Se não houver formatação HTML nem LaTeX, devolve texto puro limpo para o TextInput
export function normalizarHtmlOpcao(html = '') {
  if (!html || typeof html !== 'string') return '';
  let limpo = html.replace(/\u200B|&#8203;/g, '').trim();

  if (htmlEstaVazio(limpo)) return '';

  // Se o SunEditor envolveu tudo em um único <p>...</p> sem outros parágrafos, remove o <p> externo
  const matchUnicoParagrafo = limpo.match(/^<p>([\s\S]*?)<\/p>$/i);
  if (matchUnicoParagrafo && !/<\/p>/i.test(matchUnicoParagrafo[1])) {
    limpo = matchUnicoParagrafo[1].trim();
  }

  if (/^(<br\s*\/?>|\s|&nbsp;)*$/i.test(limpo)) return '';

  // Converte eventuais expressões $...$ ou $$...$$ digitadas diretamente no editor
  limpo = converterLatexParaSunEditor(limpo);

  // Se não restou nenhuma tag HTML (apenas texto simples), decodifica entidades HTML básicas
  if (!contemHtml(limpo)) {
    const txt = document.createElement('textarea');
    txt.innerHTML = limpo.replace(/&nbsp;/gi, ' ');
    return txt.value.trim();
  }

  return limpo;
}

// Converte caracteres matemáticos estilizados de PDFs (ex: "𝑃 (𝑑)", "𝑥", "𝑦" do bloco Unicode U+1D400..U+1D7FF)
// para letras e números ASCII normais ("P (d)", "x", "y"), sem afetar acentos do português.
export function normalizarCaracteresMatematicos(texto = '') {
  if (!texto || typeof texto !== 'string') return '';
  return texto.replace(/[\u{1D400}-\u{1D7FF}]/gu, (char) => char.normalize('NFKC'));
}

const MAPA_SOBRESCRITO = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻'
};

// Converte notações de potência simples (ex: x^2, x^{2}, 10^-3) para caracteres sobrescritos Unicode (x², 10⁻³)
export function converterExpoentesParaUnicode(texto = '') {
  if (!texto || typeof texto !== 'string') return '';
  return texto.replace(/\^\{?([+-]?\d+)\}?/g, (_, exp) =>
    exp
      .split('')
      .map((ch) => MAPA_SOBRESCRITO[ch] || ch)
      .join('')
  );
}

// Normaliza macros matemáticos em português (ex: \sen -> \sin, \tg -> \tan) e % não escapado
function normalizarExpressaoLatex(expressao = '') {
  return String(expressao || '')
    .replace(/\\sen(?![a-zA-Z])/g, '\\sin')
    .replace(/\\tg(?![a-zA-Z])/g, '\\tan')
    .replace(/\\cotg(?![a-zA-Z])/g, '\\cot')
    .replace(/\\cossec(?![a-zA-Z])/g, '\\csc')
    .replace(/\\arcsen(?![a-zA-Z])/g, '\\arcsin')
    .replace(/\\arctg(?![a-zA-Z])/g, '\\arctan')
    .replace(/(?<!\\)%/g, '\\%')
    .trim();
}

// Renderiza uma expressão LaTeX isolada na estrutura HTML exata do plugin 'math' do SunEditor.
function renderizarExpressaoKatex(expressaoRaw = '') {
  const expressaoBruta = String(expressaoRaw || '').trim();
  if (!expressaoBruta) return '';

  // Se houver tags HTML no meio do trecho capturado, não é uma expressão LaTeX isolada
  if (/<\/?[a-z][\s\S]*?>/i.test(expressaoBruta)) {
    return expressaoRaw;
  }

  const expressao = normalizarExpressaoLatex(expressaoBruta);
  if (!expressao) return '';

  try {
    const katexRenderizado = katex.renderToString(expressao, {
      throwOnError: false,
      displayMode: true
    });

    // Extrai apenas o miolo da tag .katex (como o próprio SunEditor faz internamente)
    const containerTemp = document.createElement('div');
    containerTemp.innerHTML = katexRenderizado;
    const katexEl = containerTemp.querySelector('.katex');
    if (!katexEl) return expressaoBruta;

    const mioloKatex = katexEl.innerHTML;

    // Usa $lt; e $gt; (padrão de util.HTMLEncoder do SunEditor) para evitar que o DOMParser
    // interno do SunEditor serialize &gt; como '>' literal dentro do atributo data-exp="..."
    const expEscapada = expressao
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '$lt;')
      .replace(/>/g, '$gt;');

    return `<span class="__se__katex katex" contenteditable="false" data-exp="${expEscapada}" data-font-size="1em" style="font-size: 1em;">${mioloKatex}</span>`;
  } catch {
    return expressaoBruta;
  }
}

// Converte expressões LaTeX ($$...$$, $...$, \[...\], \(...\)) para a estrutura HTML do SunEditor,
// protegendo símbolos monetários (como R$ 110,00 ou US$ 50) para nunca confundi-los com LaTeX.
export function converterLatexParaSunEditor(html = '') {
  if (!html || typeof html !== 'string') return '';

  const TOKEN_MOEDA = '\u0000MOEDA_CIFRAO\u0000';
  // Protege R$, US$, C$, etc. antes de procurar delimitadores $...$
  let processado = html.replace(/\b(R|US|U\$S|C)\s*\$/gi, `$1${TOKEN_MOEDA}`);

  // 1. Converte blocos com cifrão duplo: $$...$$
  processado = processado.replace(/\$\$([\s\S]+?)\$\$/g, (match, formula) => {
    if (/<\/?(?:p|div|br|img|table|ul|ol|li)\b/i.test(formula)) return match;
    return renderizarExpressaoKatex(formula);
  });

  // 2. Converte delimitadores LaTeX \[...\] e \(...\) caso a IA os utilize
  processado = processado.replace(/\\\[([\s\S]+?)\\\]/g, (match, formula) => {
    if (/<\/?(?:p|div|br|img|table|ul|ol|li)\b/i.test(formula)) return match;
    return renderizarExpressaoKatex(formula);
  });
  processado = processado.replace(/\\\(([\s\S]+?)\\\)/g, (match, formula) => {
    if (/<\/?(?:p|div|br|img|table|ul|ol|li)\b/i.test(formula)) return match;
    return renderizarExpressaoKatex(formula);
  });

  // 3. Converte expressões com cifrão simples: $...$ (sem atravessar tags HTML < > ou quebras de linha)
  processado = processado.replace(/\$(?!\s*\d+[.,]\d+)([^$\n<>]+?)\$/g, (_, formula) =>
    renderizarExpressaoKatex(formula)
  );

  return processado.replaceAll(TOKEN_MOEDA, '$');
}

// Remove delimitadores LaTeX ($$...$$ ou $...$) no modo Texto Limpo, preservando R$
function removerDelimitadoresLatex(texto = '') {
  if (!texto || typeof texto !== 'string') return '';
  const TOKEN_MOEDA = '\u0000MOEDA_CIFRAO\u0000';
  let processado = texto.replace(/\b(R|US|U\$S|C)\s*\$/gi, `$1${TOKEN_MOEDA}`);
  processado = processado.replace(/\$\$([\s\S]+?)\$\$/g, (_, f) => (f || '').trim());
  processado = processado.replace(/\$(?!\s*\d+[.,]\d+)([^\n$]+?)\$/g, (_, f) => (f || '').trim());
  processado = processado.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1/$2');
  return processado.replaceAll(TOKEN_MOEDA, '$');
}

function extrairTextoVisivelPlano(fragmentoHtml = '') {
  return fragmentoHtml
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function removerEspacoAntesDePontuacaoAposFormula(texto = '') {
  if (!texto) return '';
  const TOKEN_MOEDA = '\u0000MOEDA_CIFRAO\u0000';
  return texto
    .replace(/\b(R|US|U\$S|C)\s*\$/gi, `$1${TOKEN_MOEDA}`)
    .replace(/(\$\$[\s\S]+?\$\$|\$(?!\s*\d+[.,]\d+)[^\n$]+?\$)\s+([,.;:?!)\]])/g, '$1$2')
    .replaceAll(TOKEN_MOEDA, '$');
}
// no meio de uma frase em prosa (que deve virar espaço), preservando poemas, listas, itens I/II/III e parágrafos.
function ehQuebraVisualNoMeioDaFrase(htmlAntes = '', htmlDepois = '') {
  if (/<(?:img|table|ul|ol|blockquote|hr)\b/i.test(htmlAntes) || /<(?:img|table|ul|ol|blockquote|hr)\b/i.test(htmlDepois)) {
    return false;
  }

  const antes = extrairTextoVisivelPlano(htmlAntes);
  const depois = extrairTextoVisivelPlano(htmlDepois);

  if (!antes || !depois) return false;

  if (/\[IMAGEM_\d+\]|\[COLE A IMAGEM/i.test(antes) || /\[IMAGEM_\d+\]|\[COLE A IMAGEM/i.test(depois)) {
    return false;
  }

  // Preserva quebra após pontuação final de frase/cláusula estrutural (ex: "...vazamento." -> novo parágrafo/linha)
  if (/[.!?:;…»"”')\]—–]$/.test(antes)) {
    return false;
  }

  // Preserva listas, tópicos, alternativas internas e algarismos romanos (I, II, III, IV, V...)
  if (
    /^[-–—•*▪▸]/.test(depois) ||
    /^\(\s*[a-zA-Z0-9VFvf ]?\s*\)/.test(depois) ||
    /^[a-zA-Z0-9]{1,3}\s*[).\-–—]/.test(depois) ||
    /^(?:I|II|III|IV|V|VI|VII|VIII|IX|X)\b(?:\s*[.)\-–—:]|\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ])/.test(depois)
  ) {
    return false;
  }

  // Preserva equações isoladas em linha própria (sem texto de frase antes/depois naquela linha)
  const ehEquacaoLatexIsolada = /^(?:\$\$[\s\S]+?\$\$|\$[^$]+\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))\s*$/.test(depois);
  const ehEquacaoTextoIsolada = /^[A-Za-z]\s*(?:\([^)]+\))?\s*=\s*[^,;:!?]+$/.test(depois) && !/\.\s+[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(depois);
  if (ehEquacaoLatexIsolada || ehEquacaoTextoIsolada) {
    return false;
  }

  // Expressões matemáticas inline em texto puro (ex: "V(t) = a · t + 15. A equipe...") ou valores monetários ("R$ 100")
  // começam com letra maiúscula ASCII, mas fazem parte da frase anterior quando não há pontuação final antes deles
  const iniciaComFormulaOuMoedaInline = /^(?:[A-Z]\s*\(|[A-Z]\s*[=<>]|(?:R|US)\s*\$)/.test(depois);

  // Preserva início com letra maiúscula (títulos, versos iniciados em maiúscula, "Fonte:", "Disponível em:", comando da questão)
  if (!iniciaComFormulaOuMoedaInline && /^[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(depois)) {
    return false;
  }

  // Se o trecho anterior termina com artigo/preposição/conjunção/vírgula/parêntese aberto,
  // ou se os segmentos têm comprimento típico de prosa (não versos curtos de poema), une com espaço.
  const terminaComConector =
    /(?:,\s*|\(\s*|\b(?:de|do|da|dos|das|em|no|na|nos|nas|um|uma|uns|umas|o|a|os|as|ao|aos|à|às|por|pelo|pela|pelos|pelas|para|com|sem|sob|sobre|entre|após|até|que|se|ou|e|mas|como|cujo|cuja|cujos|cujas|qual|quais|sua|seu|suas|seus|este|esta|esse|essa|isso|isto)\s*)$/i.test(
      antes
    );
  const ehProsa = antes.length >= 42 || depois.length >= 42;

  return iniciaComFormulaOuMoedaInline || terminaComConector || ehProsa;
}

// Normaliza quebras de linha e parágrafos vindos da IA antes de converter LaTeX:
// - Evita que \n crus colem palavras no SunEditor (cujo htmlCompress remove \n sem espaço)
// - Remove <br> acidentais gerados por quebra visual de coluna/margem do PDF no meio de frases
// - Remove espaços espúrios antes de vírgulas/pontos logo após fórmulas (ex: "$$t$$ ," -> "$$t$$,")
export function limparQuebrasDeLinhaEnunciado(html = '') {
  if (!html || typeof html !== 'string') return '';
  let texto = html.trim();
  if (!texto) return '';

  const possuiTagsBlocoOuBr = /<(?:p|br|div|ul|ol|li|table|blockquote|h[1-6])\b/i.test(texto);

  if (!possuiTagsBlocoOuBr) {
    // Texto veio sem tags HTML: quebras duplas viram parágrafos <p>, quebras simples viram <br> temporário para avaliação
    const paragrafos = texto
      .split(/\r?\n\s*\r?\n+/)
      .map((p) => p.trim().replace(/\r?\n/g, '<br>'))
      .filter(Boolean);
    texto = paragrafos.map((p) => `<p>${p}</p>`).join('');
  } else {
    // Remove \n estruturais entre tags de bloco e converte \n restantes no meio do texto em espaço
    texto = texto
      .replace(/(<\/(?:p|div|li|ul|ol|table|blockquote)>)\s*[\r\n]+\s*(<(?:p|div|li|ul|ol|table|blockquote)\b)/gi, '$1$2')
      .replace(/(<(?:p|div|li)[^>]*>)\s*[\r\n]+\s*/gi, '$1')
      .replace(/\s*[\r\n]+\s*(<\/(?:p|div|li)>)/gi, '$1')
      .replace(/<br\s*\/?>\s*[\r\n]+\s*/gi, '<br>')
      .replace(/\s*[\r\n]+\s*<br\s*\/?>/gi, '<br>')
      .replace(/[\r\n]+/g, ' ');
  }

  // Converte <br><br>+ (linha em branco explícita) em separação real de parágrafos ou preserva como token
  const TOKEN_DUPLO_BR = '\uE000DUPLO_BR\uE000';
  texto = texto.replace(/(?:<br\s*\/?>\s*){2,}/gi, TOKEN_DUPLO_BR);

  // Avalia cada <br> individualmente e desfaz quebras visuais de margem/coluna no meio de frases
  const partesBr = texto.split(/<br\s*\/?>/i);
  if (partesBr.length > 1) {
    let reconstruido = partesBr[0];
    for (let i = 1; i < partesBr.length; i++) {
      const prox = partesBr[i];
      const segmentoAnterior = reconstruido.split(/<\/?(?:p|div|li|ul|ol|table|blockquote)[^>]*>|<br>|\uE000DUPLO_BR\uE000/i).pop() || '';
      const segmentoPosterior = prox.split(/<\/?(?:p|div|li|ul|ol|table|blockquote)[^>]*>|\uE000DUPLO_BR\uE000/i)[0] || '';

      if (ehQuebraVisualNoMeioDaFrase(segmentoAnterior, segmentoPosterior)) {
        const esqSemEspaco = reconstruido.replace(/\s+$/, '');
        const dirSemEspaco = prox.replace(/^\s+/, '');
        const separador = /[a-záàâãéêíóôõúçA-ZÁÀÂÃÉÊÍÓÔÕÚÇ]-$/.test(esqSemEspaco) ? '' : ' ';
        reconstruido = `${esqSemEspaco}${separador}${dirSemEspaco}`;
      } else {
        reconstruido = `${reconstruido}<br>${prox}`;
      }
    }
    texto = reconstruido;
  }

  // Restaura quebras duplas como separação limpa
  if (/<p\b/i.test(texto)) {
    texto = texto.replaceAll(TOKEN_DUPLO_BR, '</p><p>');
  } else {
    texto = texto.replaceAll(TOKEN_DUPLO_BR, '<br><br>');
  }

  // Remove espaços múltiplos comuns fora de tags e espaços soltos antes de pontuação após delimitadores LaTeX
  texto = removerEspacoAntesDePontuacaoAposFormula(texto)
    .replace(/ {2,}/g, ' ')
    .replace(/<p>\s*<\/p>/gi, '');

  return texto.trim();
}

export function extrairNumeroQuestao(valor) {
  if (typeof valor === 'number' && Number.isFinite(valor) && valor > 0) {
    return Math.trunc(valor);
  }
  if (typeof valor === 'string') {
    const match = valor.match(/\d+/);
    if (match) {
      const n = parseInt(match[0], 10);
      if (n > 0) return n;
    }
  }
  return null;
}

function normalizarColunaPdf(colunaRaw) {
  if (!colunaRaw || typeof colunaRaw !== 'string') return 'unica';
  const c = colunaRaw.trim().toLowerCase();
  if (c.includes('esq') || c === 'left' || c === '1') return 'esquerda';
  if (c.includes('dir') || c === 'right' || c === '2') return 'direita';
  return 'unica';
}

function obterPesoColuna(coluna) {
  if (coluna === 'esquerda') return 1;
  if (coluna === 'direita') return 2;
  return 0;
}

/**
 * Ordena as questões extraídas para refletir fielmente a sequência do PDF:
 * 1) Na mesma página de um PDF em duas colunas, garante toda a coluna da esquerda antes da direita;
 * 2) Respeita a sequência numérica original da prova ("numeroOriginal": 1, 2, 3...), tratando inclusive
 *    provas multidisciplinares onde a numeração reinicia em um novo bloco/caderno.
 */
export function ordenarQuestoesExtraidas(questoes = []) {
  if (!Array.isArray(questoes) || questoes.length <= 1) return questoes;

  const indexadas = questoes.map((q, idx) => ({
    ...q,
    _idxOriginal: idx
  }));

  // Passo 1: dentro de cada página inicial, desfaz eventual intercalação horizontal esquerda-direita em PDFs de 2 colunas
  const preOrdenadas = [...indexadas].sort((a, b) => {
    const pagA = a.paginaInicioPdf || a.paginaPdf || 1;
    const pagB = b.paginaInicioPdf || b.paginaPdf || 1;
    if (pagA !== pagB) return pagA - pagB;

    const colA = obterPesoColuna(a.colunaPdf);
    const colB = obterPesoColuna(b.colunaPdf);
    if (colA !== colB && colA > 0 && colB > 0) return colA - colB;

    return a._idxOriginal - b._idxOriginal;
  });

  // Passo 2: agrupa em blocos contínuos de numeração (caso a prova reinicie 1..N em outra disciplina)
  // e ordena estritamente por numeroOriginal dentro de cada bloco
  let blocoAtual = 0;
  const vistosNoBloco = new Set();
  let ultimoNumeroConhecido = 0;

  const comChaves = preOrdenadas.map((q) => {
    const num = extrairNumeroQuestao(q.numeroOriginal);
    let chaveNumero;

    if (num !== null) {
      if (vistosNoBloco.has(num)) {
        blocoAtual++;
        vistosNoBloco.clear();
      }
      vistosNoBloco.add(num);
      ultimoNumeroConhecido = num;
      chaveNumero = num;
    } else {
      chaveNumero = ultimoNumeroConhecido + 0.5;
    }

    return {
      ...q,
      _bloco: blocoAtual,
      _chaveNumero: chaveNumero
    };
  });

  const temAlgumNumero = comChaves.some((q) => extrairNumeroQuestao(q.numeroOriginal) !== null);

  const ordenadas = temAlgumNumero
    ? [...comChaves].sort((a, b) => {
        if (a._bloco !== b._bloco) return a._bloco - b._bloco;
        if (a._chaveNumero !== b._chaveNumero) return a._chaveNumero - b._chaveNumero;
        const pagA = a.paginaInicioPdf || a.paginaPdf || 1;
        const pagB = b.paginaInicioPdf || b.paginaPdf || 1;
        if (pagA !== pagB) return pagA - pagB;
        const colA = obterPesoColuna(a.colunaPdf);
        const colB = obterPesoColuna(b.colunaPdf);
        if (colA !== colB) return colA - colB;
        return a._idxOriginal - b._idxOriginal;
      })
    : comChaves;

  return ordenadas.map((q) => {
    const copia = { ...q };
    delete copia._idxOriginal;
    delete copia._bloco;
    delete copia._chaveNumero;
    return copia;
  });
}

// Normaliza e formata uma questão recém-extraída pela IA de acordo com o modo escolhido (LaTeX ou Texto Limpo)
export function processarQuestaoExtraidaIA(questao, usarLatex = false) {
  const qSegura = questao && typeof questao === 'object' ? questao : {};

  let enunciadoProcessado = normalizarCaracteresMatematicos(
    typeof qSegura.enunciado === 'string' ? qSegura.enunciado : String(qSegura.enunciado || '')
  );
  enunciadoProcessado = limparQuebrasDeLinhaEnunciado(enunciadoProcessado);

  if (usarLatex) {
    enunciadoProcessado = converterLatexParaSunEditor(enunciadoProcessado);
  } else {
    // No modo texto puro, remove eventuais blocos $$...$$ / $...$ e converte potências (x^2 -> x²)
    enunciadoProcessado = removerDelimitadoresLatex(enunciadoProcessado);
    enunciadoProcessado = converterExpoentesParaUnicode(enunciadoProcessado);
  }

  const opcoesLimpa = {};
  if (Array.isArray(qSegura.opcoes)) {
    qSegura.opcoes.forEach((valor, idx) => {
      if (valor === null || valor === undefined || idx >= 26) return;
      const letra = String.fromCharCode(65 + idx);
      const textoBruto = typeof valor === 'object' ? (valor.texto || valor.text || valor.valor || '') : String(valor);
      let textoOpcao = normalizarCaracteresMatematicos(textoBruto)
        .replace(/[\r\n]+/g, ' ')
        .replace(/ {2,}/g, ' ')
        .trim();
      if (!textoOpcao) return;
      textoOpcao = removerEspacoAntesDePontuacaoAposFormula(textoOpcao);
      if (usarLatex) {
        textoOpcao = converterLatexParaSunEditor(textoOpcao);
      } else {
        textoOpcao = removerDelimitadoresLatex(textoOpcao);
        textoOpcao = converterExpoentesParaUnicode(textoOpcao);
      }
      opcoesLimpa[letra] = textoOpcao;
    });
  } else if (qSegura.opcoes && typeof qSegura.opcoes === 'object') {
    const entradasOrdenadas = Object.entries(qSegura.opcoes).sort(([a], [b]) =>
      a.trim().toUpperCase().localeCompare(b.trim().toUpperCase())
    );
    for (const [letraRaw, valor] of entradasOrdenadas) {
      if (valor === null || valor === undefined) continue;
      const letra = letraRaw.trim().toUpperCase();
      if (!letra) continue;

      let textoOpcao = normalizarCaracteresMatematicos(String(valor))
        .replace(/[\r\n]+/g, ' ')
        .replace(/ {2,}/g, ' ')
        .trim();

      if (!textoOpcao) continue;

      textoOpcao = removerEspacoAntesDePontuacaoAposFormula(textoOpcao);

      if (usarLatex) {
        textoOpcao = converterLatexParaSunEditor(textoOpcao);
      } else {
        textoOpcao = removerDelimitadoresLatex(textoOpcao);
        textoOpcao = converterExpoentesParaUnicode(textoOpcao);
      }
      opcoesLimpa[letra] = textoOpcao;
    }
  }

  const opcoesFinais = Object.keys(opcoesLimpa).length >= 2 ? opcoesLimpa : { ...ESTADO_INICIAL_QUESTAO.opcoes };
  const letraCorretaRaw = typeof qSegura.respostaCorreta === 'string'
    ? qSegura.respostaCorreta.trim().toUpperCase().replace(/[^A-Z]/g, '')[0]
    : '';
  const respostaCorreta = letraCorretaRaw && opcoesFinais[letraCorretaRaw] !== undefined ? letraCorretaRaw : 'A';
  const tipo = qSegura.tipo === 'discursiva' ? 'discursiva' : 'multipla';
  const espelhoResposta = typeof qSegura.espelhoResposta === 'string' ? qSegura.espelhoResposta : '';

  const numeroOriginal = extrairNumeroQuestao(qSegura.numeroOriginal ?? qSegura.numero);
  const paginaInicioPdf =
    Math.max(
      1,
      Number(qSegura.paginaInicio || qSegura.paginaPdf || qSegura.paginaImagem || qSegura.imagens?.[0]?.pagina) || 1
    );
  const paginaFimPdf = Math.max(
    paginaInicioPdf,
    Number(qSegura.paginaFim || qSegura.paginaInicio || qSegura.paginaPdf) || paginaInicioPdf
  );
  const paginaPdf = paginaInicioPdf;
  const colunaPdf = normalizarColunaPdf(qSegura.coluna);

  const imagensIA = Array.isArray(qSegura.imagens)
    ? qSegura.imagens
    : Array.isArray(qSegura.imagensIA)
      ? qSegura.imagensIA
      : [];

  return {
    ...ESTADO_INICIAL_QUESTAO,
    ...qSegura,
    tipo,
    respostaCorreta,
    espelhoResposta,
    temImagem: Boolean(qSegura.temImagem || imagensIA.length > 0),
    numeroOriginal,
    paginaInicioPdf,
    paginaFimPdf,
    paginaPdf,
    colunaPdf,
    imagensIA,
    enunciado: enunciadoProcessado,
    opcoes: opcoesFinais
  };
}

// Centraliza a montagem do documento que vai para o Firestore.
// Assim, nenhum componente precisa repetir essa lógica de formatação.
export function formatarQuestaoParaBanco(
  dados,
  { professorId, avaliacaoId = null, avaliacaoNome = null, origem = 'manual', dataCriacao = new Date() }
) {
  const isDiscursiva = dados.tipo === 'discursiva';
  // Remove propriedades temporárias de controle da UI (como id local, temImagem, metadados de recorte/ordem do PDF)
  const camposQuestao = { ...dados };
  delete camposQuestao.id;
  delete camposQuestao.temImagem;
  delete camposQuestao.esFormularioManual;
  delete camposQuestao.imagens;
  delete camposQuestao.imagensIA;
  delete camposQuestao.boxImagem;
  delete camposQuestao.paginaImagem;
  delete camposQuestao.paginaPdf;
  delete camposQuestao.paginaInicio;
  delete camposQuestao.paginaFim;
  delete camposQuestao.paginaInicioPdf;
  delete camposQuestao.paginaFimPdf;
  delete camposQuestao.paginaImagemDetectada;
  delete camposQuestao.paginaImagemRecente;
  delete camposQuestao.numeroOriginal;
  delete camposQuestao.numero;
  delete camposQuestao.coluna;
  delete camposQuestao.colunaPdf;
  delete camposQuestao.imagensRecortadasCount;
  delete camposQuestao.versaoImagem;

  return {
    ...camposQuestao,
    tipo: dados.tipo || 'multipla',
    enunciado: dados.enunciado || '',
    opcoes: isDiscursiva ? null : (dados.opcoes || ESTADO_INICIAL_QUESTAO.opcoes),
    respostaCorreta: isDiscursiva ? null : (dados.respostaCorreta || 'A'),
    espelhoResposta: isDiscursiva ? (dados.espelhoResposta || '') : '',
    avaliacaoId,
    avaliacaoNome,
    professorId,
    dataCriacao,
    origem
  };
}
