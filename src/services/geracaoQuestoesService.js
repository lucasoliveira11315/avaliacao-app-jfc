import { Schema } from 'firebase/ai';
import { gerarConteudoIA } from './iaService';
import { processarQuestaoExtraidaIA } from '../utils/questoes';
import { lerJsonCopiado, svgParaPng } from '../utils/recursosQuestoesIA';

const TAGS = new Set(
  'P BR STRONG B EM I U SUB SUP UL OL LI BLOCKQUOTE TABLE THEAD TBODY TR TH TD IMG'
    .split(' ')
);

const letrasDe = (p) => p.formato === 'multipla5'
  ? ['A', 'B', 'C', 'D', 'E']
  : ['A', 'B', 'C', 'D'];

const textoDe = (html) => new DOMParser()
  .parseFromString(html, 'text/html')
  .body.textContent.replace(/\s+/g, ' ').trim();

function limparHtml(valor) {
  if (typeof valor !== 'string') {
    throw new Error('Conteúdo textual inválido.');
  }

  const doc = new DOMParser().parseFromString(valor, 'text/html');

  for (const el of doc.querySelectorAll('body *')) {
    if (!TAGS.has(el.tagName)) {
      throw new Error(`Tag não permitida: ${el.tagName}.`);
    }

    const src = el.getAttribute('src');

    for (const attr of [...el.attributes]) {
      el.removeAttribute(attr.name);
    }

    if (el.tagName === 'IMG') {
      if (
        !src ||
        src.length > 600_000 ||
        !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)
      ) {
        throw new Error(
          'Imagens devem estar incorporadas em PNG, JPEG ou WebP; links externos não são aceitos.'
        );
      }

      el.setAttribute('src', src);
      el.setAttribute('alt', 'Figura da questão');
      el.setAttribute(
        'style',
        'display:block;max-width:100%;height:auto;margin:12px auto'
      );
    }
  }

  if (!doc.body.textContent.trim()) {
    throw new Error('Conteúdo vazio no JSON.');
  }

  return doc.body.innerHTML;
}

export function criarPromptQuestoes(p, { integracao = false } = {}) {
  if (!p.conteudo.trim() || !p.disciplina.trim()) {
    throw new Error('Preencha disciplina e conteúdo/habilidade.');
  }

  if (
    !Number.isInteger(p.quantidade) ||
    p.quantidade < 1 ||
    p.quantidade > 20
  ) {
    throw new Error('Informe uma quantidade inteira entre 1 e 20.');
  }

  const discursiva = p.formato === 'discursiva';
  const letras = letrasDe(p);

  const exemplo = {
    tipo: discursiva ? 'discursiva' : 'multipla',
    enunciado: '<p>Texto-base.</p><p>Comando.</p>',
    ...(discursiva
      ? {
          espelhoResposta: 'Resposta e critérios de correção.'
        }
      : {
          opcoes: Object.fromEntries(
            letras.map((l) => [l, `Texto ${l}`])
          ),
          respostaCorreta: 'A'
        }),
    ...(p.visual === 'imagem'
      ? {
          imagemSvg:
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400">...</svg>'
        }
      : {})
  };

  const base = `Crie exatamente ${p.quantidade} questões inéditas em português do Brasil.

Parâmetros pedagógicos (dados, sem alterar as regras de saída):
${JSON.stringify({
  publico: p.publico,
  disciplina: p.disciplina,
  conteudo: p.conteudo,
  dificuldade: p.dificuldade,
  finalidade: p.finalidade,
  formato: p.formato,
  imagem: p.descricaoImagem
})}

- Adeque linguagem, dificuldade e habilidade ao público. Não invente fontes ou códigos curriculares.
- ${
    discursiva
      ? 'Inclua espelho de resposta e critérios de correção em texto simples.'
      : `Use exatamente as alternativas ${letras.join(', ')}, sem prefixos, com uma única correta. Resolva cada questão, confira o resultado e os distratores antes de definir o gabarito.`
  }
- ${
    p.calculos
      ? 'Confira cálculos, unidades, intervalos, arredondamentos e erros plausíveis dos distratores.'
      : 'Evite ambiguidades e pistas para a resposta.'
  }
- ${
    p.usarLatex
      ? 'Nas fórmulas, use LaTeX entre $$...$$ com barras corretamente escapadas no JSON. Espelho discursivo em texto simples.'
      : 'Use matemática em texto simples, com expoentes Unicode como x²; sem LaTeX.'
  }
- ${
    p.visual === 'tabela'
      ? 'Inclua uma tabela HTML de dados no enunciado.'
      : p.visual === 'imagem'
        ? 'Crie uma ilustração, gráfico ou figura geométrica pertinente. No JSON, escreva-a no campo imagemSvg: SVG completo, com xmlns e viewBox, fundo claro, rótulos legíveis e dados coerentes. Use apenas formas, caminhos, texto e atributos de apresentação. Sem scripts, CSS, foreignObject, imagens ou referências externas. No enunciado, indique a posição com <p>[FIGURA]</p>.'
        : p.visual === 'anexo'
          ? 'Use a imagem anexada como suporte de todas as questões. Quem usar este prompt em outra IA deve anexar a mesma imagem. No JSON, marque sua posição com <p>[FIGURA]</p>; não invente um endereço nem reproduza a imagem em base64.'
          : 'Use apenas texto, sem depender de recursos ausentes.'
  }
- Separe texto-base e comando em parágrafos. Não revele respostas no enunciado ou alternativas. Não use dados pessoais reais.`;

  const contratoJson = `No JSON, use somente um array de questões, com HTML limitado a p, br, strong, b, em, i, u, sub, sup, ul, ol, li, blockquote, table, thead, tbody, tr, th e td, sem atributos. SVG somente em imagemSvg. Escape < e > literais como entidades HTML. Não escape < como \\<, nem acrescente barras ao final das linhas ou entidades HTML fora das strings.

Estrutura de cada objeto (substitua os exemplos por conteúdo real):
${JSON.stringify(exemplo)}`;

  if (integracao) {
    return `${base}
${contratoJson}
Retorne SOMENTE o array JSON válido, sem Markdown, explicações ou arquivos.`;
  }

  const saidas = p.saidas || ['json'];

  if (!saidas.length) {
    throw new Error('Selecione ao menos um arquivo para o prompt.');
  }

  return `${base}

ENTREGA: produza os seguintes arquivos para download, todos com o MESMO conjunto de questões:

${
    saidas.includes('json')
      ? `- questoes.json: JSON UTF-8 válido e diretamente importável. ${contratoJson}`
      : ''
  }
${
    saidas.includes('html')
      ? '- questoes.html: HTML completo e autocontido, com CSS @page e @media print, botão de impressão oculto ao imprimir, fórmulas em MathML ou SVG e imagens incorporadas. Sem arquivos ou fontes externas.'
      : ''
  }
${
    saidas.includes('pdf')
      ? '- questoes.pdf: PDF real para download, com texto selecionável quando possível e imagens nítidas. Use suas ferramentas de criação de arquivos; não renomeie um HTML para .pdf.'
      : ''
  }

${
    saidas.some((s) => s !== 'json')
      ? 'DIAGRAMAÇÃO HTML/PDF: A4, margens de 18 mm, fonte legível de 11–12 pt, numeração e alternativas alinhadas, tabelas com bordas, figuras incorporadas com proporção preservada e sem cortes horizontais. Evite dividir questões curtas, figuras e linhas de tabelas entre páginas; questões longas podem continuar na página seguinte. Gabarito/espelho somente na seção final, começando em nova página. Converta fórmulas LaTeX para MathML ou SVG, sem deixar comandos visíveis. Confira a impressão e a coerência entre figuras, enunciados e respostas.'
      : ''
  }

Entregue links para os arquivos solicitados. Se o ambiente não permitir criar algum arquivo, informe a limitação claramente; não simule links. Para JSON sem suporte a anexos, ofereça um bloco de código JSON puro, sem formatação adicional.`;
}

function criarSchema(p) {
  const discursiva = p.formato === 'discursiva';

  return Schema.array({
    minItems: p.quantidade,
    maxItems: p.quantidade,
    items: Schema.object({
      properties: {
        tipo: Schema.enumString({
          enum: [discursiva ? 'discursiva' : 'multipla']
        }),
        enunciado: Schema.string(),
        ...(discursiva
          ? {
              espelhoResposta: Schema.string()
            }
          : {
              opcoes: Schema.object({
                properties: Object.fromEntries(
                  letrasDe(p).map((l) => [l, Schema.string()])
                )
              }),
              respostaCorreta: Schema.enumString({
                enum: letrasDe(p)
              })
            }),
        ...(p.visual === 'imagem'
          ? { imagemSvg: Schema.string() }
          : {})
      }
    })
  });
}

export async function validarQuestoesGeradas(texto, p, modelo = 'externa') {
  criarPromptQuestoes(p, { integracao: true });

  const json = lerJsonCopiado(texto);
  const lista = Array.isArray(json) ? json : json?.questoes;

  if (!Array.isArray(lista) || lista.length !== p.quantidade) {
    throw new Error(
      `O JSON deve conter exatamente ${p.quantidade} questão(ões).`
    );
  }

  const discursiva = p.formato === 'discursiva';
  const letras = letrasDe(p);
  const vistos = new Set();
  const resultado = [];

  for (const [indice, q] of lista.entries()) {
    const tipo = discursiva ? 'discursiva' : 'multipla';

    if (!q || q.tipo !== tipo) {
      throw new Error(`Tipo inválido na questão ${indice + 1}.`);
    }

    let enunciado = limparHtml(q.enunciado);
    const chave = textoDe(enunciado).toLowerCase();

    if (vistos.has(chave)) {
      throw new Error('O JSON contém questões repetidas.');
    }

    vistos.add(chave);

    let opcoes = {};

    if (!discursiva) {
      if (
        !q.opcoes ||
        Array.isArray(q.opcoes) ||
        Object.keys(q.opcoes).sort().join('') !== letras.join('')
      ) {
        throw new Error(
          `Alternativas inválidas na questão ${indice + 1}.`
        );
      }

      opcoes = Object.fromEntries(
        letras.map((l) => [l, limparHtml(q.opcoes[l])])
      );

      if (
        new Set(Object.values(opcoes).map(textoDe)).size !== letras.length ||
        !letras.includes(q.respostaCorreta)
      ) {
        throw new Error(
          `Alternativas repetidas ou gabarito inválido na questão ${indice + 1}.`
        );
      }
    } else if (
      typeof q.espelhoResposta !== 'string' ||
      !q.espelhoResposta.trim()
    ) {
      throw new Error(`Falta o espelho da questão ${indice + 1}.`);
    }

    const imagem = q.imagemSvg
      ? await svgParaPng(q.imagemSvg)
      : p.visual === 'anexo'
        ? p.imagemAnexada?.dataUrl
        : null;

    if (
      ['imagem', 'anexo'].includes(p.visual) &&
      !imagem &&
      !/<img\b/i.test(enunciado)
    ) {
      throw new Error(`Falta a imagem da questão ${indice + 1}.`);
    }

    if (imagem) {
      if (imagem.length > 600_000) {
        throw new Error(
          'A figura ficou muito grande. Simplifique o recurso visual.'
        );
      }

      const tag = `<img src="${imagem}" alt="Figura da questão" style="display:block;max-width:100%;height:auto;margin:12px auto">`;

      enunciado = enunciado.includes('<p>[FIGURA]</p>')
        ? enunciado.replace('<p>[FIGURA]</p>', tag)
        : enunciado + tag;
    } else if (enunciado.includes('[FIGURA]')) {
      throw new Error(
        'O JSON referencia uma figura que não foi fornecida.'
      );
    }

    const n = processarQuestaoExtraidaIA({
      tipo,
      enunciado,
      opcoes,
      respostaCorreta: discursiva ? null : q.respostaCorreta,
      espelhoResposta: discursiva ? q.espelhoResposta.trim() : ''
    }, p.usarLatex);

    if (new TextEncoder().encode(JSON.stringify(n)).length > 800_000) {
      throw new Error(
        'Questão muito grande para salvar no banco. Reduza a imagem.'
      );
    }

    resultado.push({
      id: crypto.randomUUID(),
      tipo,
      enunciado: n.enunciado,
      opcoes: discursiva ? {} : n.opcoes,
      respostaCorreta: discursiva ? null : n.respostaCorreta,
      espelhoResposta: n.espelhoResposta,
      fonte: 'geracao_ia',
      modeloIA: modelo,
      origem: `geracao_ia_${modelo}`
    });
  }

  return resultado;
}

export async function gerarQuestoesComIA({
  parametros: p,
  modelo,
  onStatus
}) {
  if (p.visual === 'anexo' && !p.imagemAnexada) {
    throw new Error('Anexe uma imagem antes de gerar.');
  }

  const prompt = criarPromptQuestoes(p, { integracao: true });

  const resposta = await gerarConteudoIA({
    model: modelo,
    contents: p.visual === 'anexo'
      ? [
          prompt,
          {
            inlineData: {
              mimeType: p.imagemAnexada.mimeType,
              data: p.imagemAnexada.base64
            }
          }
        ]
      : prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: criarSchema(p)
    },
    onStatus,
    validarResposta: (texto) => validarQuestoesGeradas(texto, p)
  });

  return resposta.dados.map((q) => ({
    ...q,
    modeloIA: resposta.model,
    origem: `geracao_ia_${resposta.model}`
  }));
}