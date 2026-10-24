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

// Renderiza uma expressão LaTeX isolada na estrutura HTML exata do plugin 'math' do SunEditor.
function renderizarExpressaoKatex(expressaoRaw = '') {
  const expressao = (expressaoRaw || '').trim();
  if (!expressao) return '';

  try {
    const katexRenderizado = katex.renderToString(expressao, {
      throwOnError: false,
      displayMode: true
    });

    // Extrai apenas o miolo da tag .katex (como o próprio SunEditor faz internamente)
    const containerTemp = document.createElement('div');
    containerTemp.innerHTML = katexRenderizado;
    const mioloKatex = containerTemp.querySelector('.katex')?.innerHTML || katexRenderizado;

    const expEscapada = expressao
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    return `<span class="__se__katex katex" contenteditable="false" data-exp="${expEscapada}" data-font-size="1em" style="font-size: 1em;">${mioloKatex}</span>`;
  } catch {
    return expressao;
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
  processado = processado.replace(/\$\$([\s\S]+?)\$\$/g, (_, formula) =>
    renderizarExpressaoKatex(formula)
  );

  // 2. Converte delimitadores LaTeX \[...\] e \(...\) caso a IA os utilize
  processado = processado.replace(/\\\[([\s\S]+?)\\\]/g, (_, formula) =>
    renderizarExpressaoKatex(formula)
  );
  processado = processado.replace(/\\\(([\s\S]+?)\\\)/g, (_, formula) =>
    renderizarExpressaoKatex(formula)
  );

  // 3. Converte expressões com cifrão simples: $...$ (muito comum em alternativas geradas pela IA)
  processado = processado.replace(/\$(?!\s*\d+[.,]\d+)([^\n$]+?)\$/g, (_, formula) =>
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

// Normaliza e formata uma questão recém-extraída pela IA de acordo com o modo escolhido (LaTeX ou Texto Limpo)
export function processarQuestaoExtraidaIA(questao, usarLatex = false) {
  let enunciadoProcessado = normalizarCaracteresMatematicos(questao.enunciado || '');

  if (usarLatex) {
    enunciadoProcessado = converterLatexParaSunEditor(enunciadoProcessado);
  } else {
    // No modo texto puro, remove eventuais blocos $$...$$ / $...$ e converte potências (x^2 -> x²)
    enunciadoProcessado = removerDelimitadoresLatex(enunciadoProcessado);
    enunciadoProcessado = converterExpoentesParaUnicode(enunciadoProcessado);
  }

  const opcoesLimpa = {};
  if (questao.opcoes && typeof questao.opcoes === 'object') {
    for (const [letra, valor] of Object.entries(questao.opcoes)) {
      let textoOpcao = normalizarCaracteresMatematicos(String(valor || ''));
      if (usarLatex) {
        textoOpcao = converterLatexParaSunEditor(textoOpcao);
      } else {
        textoOpcao = removerDelimitadoresLatex(textoOpcao);
        textoOpcao = converterExpoentesParaUnicode(textoOpcao);
      }
      opcoesLimpa[letra] = textoOpcao;
    }
  }

  const paginaPdf = Number(questao.paginaPdf || questao.paginaImagem || questao.imagens?.[0]?.pagina) || 1;
  const imagensIA = Array.isArray(questao.imagens)
    ? questao.imagens
    : Array.isArray(questao.imagensIA)
      ? questao.imagensIA
      : [];

  return {
    ...ESTADO_INICIAL_QUESTAO,
    ...questao,
    paginaPdf,
    imagensIA,
    enunciado: enunciadoProcessado,
    opcoes: Object.keys(opcoesLimpa).length > 0 ? opcoesLimpa : { ...ESTADO_INICIAL_QUESTAO.opcoes }
  };
}

// Centraliza a montagem do documento que vai para o Firestore.
// Assim, nenhum componente precisa repetir essa lógica de formatação.
export function formatarQuestaoParaBanco(
  dados,
  { professorId, avaliacaoId = null, avaliacaoNome = null, origem = 'manual', dataCriacao = new Date() }
) {
  const isDiscursiva = dados.tipo === 'discursiva';
  // Remove propriedades temporárias de controle da UI (como id local, temImagem, metadados de recorte do PDF)
  const camposQuestao = { ...dados };
  delete camposQuestao.id;
  delete camposQuestao.temImagem;
  delete camposQuestao.esFormularioManual;
  delete camposQuestao.imagens;
  delete camposQuestao.imagensIA;
  delete camposQuestao.boxImagem;
  delete camposQuestao.paginaImagem;
  delete camposQuestao.paginaPdf;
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
