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

export const htmlEstaVazio = (html = '') => !html.replace(/<[^>]*>|&nbsp;/g, '').trim(); // Remove tags vazias do SunEditor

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

// Converte expressões LaTeX ($$...$$) para a estrutura HTML exata do plugin 'math' do SunEditor.
// Usa apenas $$...$$ (cifrão duplo) para nunca confundir o símbolo monetário R$ com LaTeX.
export function converterLatexParaSunEditor(html = '') {
  if (!html || typeof html !== 'string') return '';

  return html.replace(/\$\$([\s\S]+?)\$\$/g, (_, formulaDupla) => {
    const expressao = (formulaDupla || '').trim();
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
  });
}

// Normaliza e formata uma questão recém-extraída pela IA de acordo com o modo escolhido (LaTeX ou Texto Limpo)
export function processarQuestaoExtraidaIA(questao, usarLatex = false) {
  let enunciadoProcessado = normalizarCaracteresMatematicos(questao.enunciado || '');

  if (usarLatex) {
    enunciadoProcessado = converterLatexParaSunEditor(enunciadoProcessado);
  } else {
    // No modo texto puro, remove apenas eventuais blocos $$...$$ e converte potências (x^2 -> x²)
    enunciadoProcessado = enunciadoProcessado.replace(/\$\$([\s\S]+?)\$\$/g, (_, f1) => (f1 || '').trim());
    enunciadoProcessado = converterExpoentesParaUnicode(enunciadoProcessado);
  }

  const opcoesLimpa = {};
  if (questao.opcoes && typeof questao.opcoes === 'object') {
    for (const [letra, valor] of Object.entries(questao.opcoes)) {
      const textoNormalizado = normalizarCaracteresMatematicos(String(valor || ''))
        .replace(/\$\$([\s\S]+?)\$\$/g, (_, f1) => (f1 || '').trim());
      opcoesLimpa[letra] = converterExpoentesParaUnicode(textoNormalizado);
    }
  }

  return {
    ...ESTADO_INICIAL_QUESTAO,
    ...questao,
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
  // Remove propriedades temporárias de controle da UI (como id local, temImagem, esFormularioManual)
  const camposQuestao = { ...dados };
  delete camposQuestao.id;
  delete camposQuestao.temImagem;
  delete camposQuestao.esFormularioManual;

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
