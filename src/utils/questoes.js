import katex from 'katex';

// ============================================================================
// MODELO ÚNICO E UTILITÁRIOS DE QUESTÕES
// Novos campos persistidos devem ser declarados também em formatarQuestaoParaBanco.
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

// Preserva as tags e seus atributos, inclusive valores contendo > entre aspas.
function transformarTextoHtml(html, transformar) {
  return html.split(/(<!--[\s\S]*?-->|<\/?[a-z](?:"[^"]*"|'[^']*'|[^'">])*>)/gi)
    .map((trecho, indice) => indice % 2 === 0 ? transformar(trecho) : trecho)
    .join('');
}

// Converte notações de potência simples (ex: x^2, x^{2}, 10^-3) para caracteres sobrescritos Unicode (x², 10⁻³)
export function converterExpoentesParaUnicode(texto = '') {
  if (!texto || typeof texto !== 'string') return '';
  return transformarTextoHtml(texto, (trecho) =>
    trecho.replace(/\^(?:\{([+-]?\d+)\}|([+-]?\d+))/g, (_, entreChaves, simples) =>
      Array.from(entreChaves ?? simples, (ch) => MAPA_SOBRESCRITO[ch]).join('')
    )
  );
}

// Normaliza macros matemáticos em português (ex: \sen -> \sin, \tg -> \tan) e % não escapado
export function normalizarExpressaoLatex(expressao = '') {
  return String(expressao || '')
    .replace(/\$lt;/g, '<')
    .replace(/\$gt;/g, '>')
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

function comMoedasProtegidas(texto, transformar) {
  const TOKEN_MOEDA = '\u0000MOEDA_CIFRAO\u0000';
  const protegido = texto.replace(/\b(R|US|U\$S|C)\s*\$/gi, `$1${TOKEN_MOEDA}`);
  return transformar(protegido).replaceAll(TOKEN_MOEDA, '$');
}

// Um único passe evita reprocessar o HTML das fórmulas recém-renderizadas.
function transformarFormulas(texto, transformar) {
  return transformarTextoHtml(texto, (trecho) => comMoedasProtegidas(trecho, (protegido) =>
    protegido.replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?!\s*\d+[.,]\d+)([^$\n<>]+?)\$/g,
      (_, bloco, colchetes, parenteses, inline) => transformar(bloco ?? colchetes ?? parenteses ?? inline))
  ));
}

// Converte $$...$$, $...$, \[...\] e \(...\), preservando atributos HTML e moedas.
export function converterLatexParaSunEditor(html = '') {
  if (!html || typeof html !== 'string') return '';
  return transformarFormulas(html, renderizarExpressaoKatex);
}

function processarConteudoMatematico(texto, usarLatex) {
  if (usarLatex) return converterLatexParaSunEditor(texto);
  const semDelimitadores = transformarFormulas(texto, (formula) => formula.trim());
  return converterExpoentesParaUnicode(transformarTextoHtml(semDelimitadores, (trecho) =>
    trecho.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1/$2')
  ));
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
  return transformarTextoHtml(texto, (trecho) => comMoedasProtegidas(trecho, (protegido) =>
    protegido.replace(/(\$\$[\s\S]+?\$\$|\$(?!\s*\d+[.,]\d+)[^\n$]+?\$)\s+([,.;:?!)\]])/g, '$1$2')
  ));
}
// Identifica quebras de coluna no meio da prosa, preservando poemas, listas e parágrafos.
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

  const temHifenDiscricionario = /\p{L}\u00ad$/u.test(antes) && /^\p{Ll}/u.test(depois);
  return temHifenDiscricionario || iniciaComFormulaOuMoedaInline || terminaComConector || ehProsa;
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
  const separadorBloco = /<\/?(?:p|div|li|ul|ol|table|blockquote)[^>]*>|\uE000DUPLO_BR\uE000/i;
  if (partesBr.length > 1) {
    const reconstruido = [partesBr[0]];
    let segmentoAnterior = partesBr[0].split(separadorBloco).at(-1) || '';
    for (let i = 1; i < partesBr.length; i++) {
      const prox = partesBr[i];
      const segmentos = prox.split(separadorBloco);

      if (ehQuebraVisualNoMeioDaFrase(segmentoAnterior, segmentos[0])) {
        // Só o hífen discricionário (U+00AD) indica uma divisão descartável.
        // O hífen comum permanece para preservar palavras compostas como guarda-chuva.
        const ultimo = reconstruido.length - 1;
        const semEspaco = reconstruido[ultimo].trimEnd();
        const separador = /\p{L}[-\u00ad]$/u.test(semEspaco) ? '' : ' ';
        reconstruido[ultimo] = semEspaco.replace(/\u00ad$/, '');
        reconstruido.push(separador, prox.trimStart());
        segmentoAnterior = segmentos.length > 1 ? segmentos.at(-1)
          : `${segmentoAnterior.trimEnd().replace(/\u00ad$/, '')}${separador}${prox.trimStart()}`;
      } else {
        reconstruido.push('<br>', prox);
        segmentoAnterior = segmentos.at(-1) || '';
      }
    }
    texto = reconstruido.join('');
  }

  // Restaura quebras duplas como separação limpa
  if (/<p\b/i.test(texto)) {
    texto = texto.replaceAll(TOKEN_DUPLO_BR, '</p><p>');
  } else {
    texto = texto.replaceAll(TOKEN_DUPLO_BR, '<br><br>');
  }

  // Remove espaços múltiplos comuns fora de tags e espaços soltos antes de pontuação após delimitadores LaTeX
  texto = transformarTextoHtml(removerEspacoAntesDePontuacaoAposFormula(texto), (trecho) =>
    trecho.replace(/ {2,}/g, ' ')
  ).replace(/<p>\s*<\/p>/gi, '');

  return texto.trim();
}

export function extrairNumeroQuestao(valor) {
  const numero = typeof valor === 'number'
    ? Math.trunc(valor)
    : typeof valor === 'string' ? Number(valor.match(/\d+/)?.[0]) : NaN;
  return Number.isFinite(numero) && numero > 0 ? numero : null;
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

  const indexadas = questoes.map((questao, indice) => ({
    questao,
    indice,
    pagina: questao.paginaInicioPdf || questao.paginaPdf || 1,
    coluna: obterPesoColuna(questao.colunaPdf),
    numero: extrairNumeroQuestao(questao.numeroOriginal)
  }));

  // Passo 1: dentro de cada página inicial, desfaz eventual intercalação horizontal esquerda-direita em PDFs de 2 colunas
  indexadas.sort((a, b) => {
    if (a.pagina !== b.pagina) return a.pagina - b.pagina;
    if (a.coluna !== b.coluna && a.coluna > 0 && b.coluna > 0) return a.coluna - b.coluna;
    return a.indice - b.indice;
  });

  // Passo 2: agrupa em blocos contínuos de numeração (caso a prova reinicie 1..N em outra disciplina)
  // e ordena estritamente por numeroOriginal dentro de cada bloco
  let blocoAtual = 0;
  const vistosNoBloco = new Set();
  let ultimoNumeroConhecido = 0;
  let temAlgumNumero = false;

  for (const item of indexadas) {
    if (item.numero !== null) {
      temAlgumNumero = true;
      if (vistosNoBloco.has(item.numero)) {
        blocoAtual++;
        vistosNoBloco.clear();
      }
      vistosNoBloco.add(item.numero);
      ultimoNumeroConhecido = item.numero;
    }
    item.bloco = blocoAtual;
    item.chaveNumero = item.numero ?? ultimoNumeroConhecido + 0.5;
  }

  if (temAlgumNumero) {
    indexadas.sort((a, b) => a.bloco - b.bloco || a.chaveNumero - b.chaveNumero ||
      a.pagina - b.pagina || a.coluna - b.coluna || a.indice - b.indice);
  }

  return indexadas.map((item) => item.questao);
}

function extrairLetraAlternativa(valor) {
  if (typeof valor !== 'string') return null;
  const texto = valor.replace(/<[^>]*>/g, '').trim();
  const letra = texto.match(/^(?:(?:alternativa|opção|opcao|letra|resposta(?:\s+correta)?|gabarito)\s*[:=-]?\s*)*[([]?\s*([a-z])(?=$|[\s).:\]-])/i)?.[1];
  return letra ? letra.toUpperCase() : null;
}

function normalizarAlternativas(opcoes, usarLatex) {
  const entradas = Array.isArray(opcoes)
    ? opcoes.slice(0, 26).map((valor, indice) => [String.fromCharCode(65 + indice), valor])
    : Object.entries(opcoes && typeof opcoes === 'object' ? opcoes : {})
      .sort(([a], [b]) => a.trim().toUpperCase().localeCompare(b.trim().toUpperCase()));
  const opcoesLimpa = {};
  for (const [letraRaw, valor] of entradas) {
    if (valor === null || valor === undefined) continue;
    const letra = extrairLetraAlternativa(letraRaw);
    // Campos vazios não devem esconder um texto válido em outra propriedade; zero é válido.
    const conteudo = typeof valor === 'object'
      ? [valor.texto, valor.text, valor.valor].find((campo) =>
        campo !== null && campo !== undefined && typeof campo !== 'object' && String(campo).trim() !== '')
      : valor;
    const textoBruto = typeof conteudo === 'object' ? '' : String(conteudo ?? '');
    const textoOpcao = transformarTextoHtml(normalizarCaracteresMatematicos(textoBruto), (trecho) =>
      trecho.replace(/[\r\n]+/g, ' ').replace(/ {2,}/g, ' ')
    ).trim();
    if (!letra || !textoOpcao) continue;
    opcoesLimpa[letra] = processarConteudoMatematico(
      removerEspacoAntesDePontuacaoAposFormula(textoOpcao), usarLatex
    );
  }
  return Object.keys(opcoesLimpa).length >= 2 ? opcoesLimpa : { ...ESTADO_INICIAL_QUESTAO.opcoes };
}

// Normaliza e formata uma questão recém-extraída pela IA de acordo com o modo escolhido (LaTeX ou Texto Limpo)
export function processarQuestaoExtraidaIA(questao, usarLatex = false) {
  const qSegura = questao && typeof questao === 'object' ? questao : {};
  const enunciadoProcessado = processarConteudoMatematico(limparQuebrasDeLinhaEnunciado(
    normalizarCaracteresMatematicos(String(qSegura.enunciado ?? ''))
  ), usarLatex);
  const opcoesFinais = normalizarAlternativas(qSegura.opcoes, usarLatex);
  const letraCorretaRaw = extrairLetraAlternativa(qSegura.respostaCorreta ?? qSegura.gabarito);
  // Um gabarito ausente ou inválido deve ser revisado, nunca substituído silenciosamente por A.
  const respostaCorreta = letraCorretaRaw && Object.hasOwn(opcoesFinais, letraCorretaRaw) ? letraCorretaRaw : null;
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

// Campos de conteúdo usados tanto na criação quanto na edição.
export function formatarConteudoQuestao(dados) {
  const isDiscursiva = dados.tipo === 'discursiva';

  return {
    tipo: dados.tipo || 'multipla',
    enunciado: dados.enunciado || '',
    opcoes: isDiscursiva
      ? null
      : { ...(dados.opcoes || ESTADO_INICIAL_QUESTAO.opcoes) },
    respostaCorreta: isDiscursiva ? null : (dados.respostaCorreta ?? null),
    espelhoResposta: isDiscursiva ? (dados.espelhoResposta || '') : ''
  };
}

// Acrescenta os metadados necessários para criar um documento.
export function formatarQuestaoParaBanco(
  dados,
  {
    professorId,
    avaliacaoId = null,
    avaliacaoNome = null,
    origem = 'manual',
    dataCriacao = new Date()
  }
) {
  return {
    ...formatarConteudoQuestao(dados),
    avaliacaoId,
    avaliacaoNome,
    professorId,
    dataCriacao,
    origem
  };
}
