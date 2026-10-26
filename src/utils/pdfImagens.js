import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const LARGURA_MAXIMA_IMAGEM = 900;

/**
 * Abre um arquivo PDF (File/Blob) usando pdfjs-dist e retorna o documento carregado.
 */
export async function carregarDocumentoPdf(arquivoPdf) {
  const arrayBuffer = await arquivoPdf.arrayBuffer();
  const dados = new Uint8Array(arrayBuffer);
  const tarefaCarregamento = pdfjsLib.getDocument({ data: dados });
  return await tarefaCarregamento.promise;
}

/**
 * Finaliza com segurança uma instância de documento do pdfjs-dist (compatível com v4/v5/v6).
 * Nunca lança exceção síncrona nem rejeição não tratada.
 */
export async function destruirDocumentoPdf(pdfDoc) {
  if (!pdfDoc) return;
  try {
    if (typeof pdfDoc.destroy === 'function') {
      await pdfDoc.destroy();
    } else if (pdfDoc.loadingTask && typeof pdfDoc.loadingTask.destroy === 'function') {
      await pdfDoc.loadingTask.destroy();
    } else if (typeof pdfDoc.cleanup === 'function') {
      await pdfDoc.cleanup();
    }
  } catch {
    // Ignora eventuais erros de encerramento do worker em segundo plano
  }
}

/**
 * Renderiza uma página específica do PDF em um elemento <canvas> com fundo branco sólido.
 */
export async function renderizarPaginaEmCanvas(pdfDoc, numeroPagina = 1, escala = 2.0) {
  const totalPaginas = pdfDoc.numPages || 1;
  const paginaSegura = Math.min(Math.max(1, Number(numeroPagina) || 1), totalPaginas);

  const pagina = await pdfDoc.getPage(paginaSegura);
  const viewport = pagina.getViewport({ scale: escala });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tarefaRender = pagina.render({
    canvasContext: ctx,
    canvas,
    viewport,
    background: '#ffffff'
  });

  await tarefaRender.promise;

  return {
    canvas,
    largura: canvas.width,
    altura: canvas.height,
    paginaRenderizada: paginaSegura,
    totalPaginas
  };
}

/**
 * Remove excesso de bordas totalmente brancas ao redor de um canvas recortado,
 * mantendo um respiro uniforme (margemPx) e verificando se a imagem não está em branco.
 */
function apararMargensBrancas(canvas, margemPx = 12) {
  const larg = canvas.width;
  const alt = canvas.height;
  if (larg <= 8 || alt <= 8) return canvas;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  const { data } = ctx.getImageData(0, 0, larg, alt);
  const limiarBranco = 246;

  let minX = larg;
  let minY = alt;
  let maxX = -1;
  let maxY = -1;
  let pixelsEscuros = 0;

  for (let y = 0; y < alt; y++) {
    const offsetLinha = y * larg * 4;
    for (let x = 0; x < larg; x++) {
      const idx = offsetLinha + x * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (r < limiarBranco || g < limiarBranco || b < limiarBranco) {
        pixelsEscuros++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Se praticamente não há pixels visíveis na região recortada, retorna null
  if (pixelsEscuros < 25 || maxX <= minX || maxY <= minY) {
    return null;
  }

  const x1 = Math.max(0, minX - margemPx);
  const y1 = Math.max(0, minY - margemPx);
  const x2 = Math.min(larg, maxX + 1 + margemPx);
  const y2 = Math.min(alt, maxY + 1 + margemPx);

  const novaLarg = x2 - x1;
  const novaAlt = y2 - y1;

  if (novaLarg <= 4 || novaAlt <= 4) return canvas;

  const canvasAparado = document.createElement('canvas');
  canvasAparado.width = novaLarg;
  canvasAparado.height = novaAlt;
  const ctxAparado = canvasAparado.getContext('2d', { alpha: false });
  ctxAparado.fillStyle = '#ffffff';
  ctxAparado.fillRect(0, 0, novaLarg, novaAlt);
  ctxAparado.drawImage(canvas, x1, y1, novaLarg, novaAlt, 0, 0, novaLarg, novaAlt);

  return canvasAparado;
}

/**
 * Caso a caixa estimada pela IA tenha cortado a borda da figura (linha superior ou inferior
 * ainda contém traços escuros), expande suavemente até encontrar o espaço em branco entre a figura e o texto.
 */
function ajustarCaixaAoConteudo(canvasPagina, caixaInicial) {
  const largPag = canvasPagina.width;
  const altPag = canvasPagina.height;
  let { x1, y1, x2, y2 } = caixaInicial;

  const ctx = canvasPagina.getContext('2d', { willReadFrequently: true });
  if (!ctx) return caixaInicial;

  const maxExpansaoY = Math.round(altPag * 0.045);
  const maxExpansaoX = Math.round(largPag * 0.04);
  const limiarBranco = 244;

  const xIniBusca = Math.max(0, Math.round(x1));
  const xFimBusca = Math.min(largPag - 1, Math.round(x2));
  const largBusca = Math.max(1, xFimBusca - xIniBusca);

  const imagemDados = ctx.getImageData(0, 0, largPag, altPag).data;

  const linhaEhBranca = (y) => {
    if (y < 0 || y >= altPag) return true;
    const offset = y * largPag * 4;
    let escuros = 0;
    for (let x = xIniBusca; x <= xFimBusca; x += 2) {
      const i = offset + x * 4;
      if (imagemDados[i] < limiarBranco || imagemDados[i + 1] < limiarBranco || imagemDados[i + 2] < limiarBranco) {
        escuros++;
        if (escuros > 2) return false;
      }
    }
    return true;
  };

  // Se o topo (y1) está cortando pixels não-brancos, sobe até achar uma linha em branco (respiro)
  let yTopo = Math.round(y1);
  if (!linhaEhBranca(yTopo)) {
    for (let passo = 1; passo <= maxExpansaoY; passo++) {
      if (linhaEhBranca(yTopo - passo)) {
        y1 = Math.max(0, yTopo - passo);
        break;
      }
    }
  }

  // Se a base (y2) está cortando pixels não-brancos, desce até achar uma linha em branco
  let yBase = Math.round(y2);
  if (!linhaEhBranca(yBase)) {
    for (let passo = 1; passo <= maxExpansaoY; passo++) {
      if (linhaEhBranca(yBase + passo)) {
        y2 = Math.min(altPag, yBase + passo);
        break;
      }
    }
  }

  const yIniBusca = Math.max(0, Math.round(y1));
  const yFimBusca = Math.min(altPag - 1, Math.round(y2));

  const colunaEhBranca = (x) => {
    if (x < 0 || x >= largPag || largBusca <= 0) return true;
    let escuros = 0;
    for (let y = yIniBusca; y <= yFimBusca; y += 2) {
      const i = (y * largPag + x) * 4;
      if (imagemDados[i] < limiarBranco || imagemDados[i + 1] < limiarBranco || imagemDados[i + 2] < limiarBranco) {
        escuros++;
        if (escuros > 2) return false;
      }
    }
    return true;
  };

  let xEsq = Math.round(x1);
  if (!colunaEhBranca(xEsq)) {
    for (let passo = 1; passo <= maxExpansaoX; passo++) {
      if (colunaEhBranca(xEsq - passo)) {
        x1 = Math.max(0, xEsq - passo);
        break;
      }
    }
  }

  let xDir = Math.round(x2);
  if (!colunaEhBranca(xDir)) {
    for (let passo = 1; passo <= maxExpansaoX; passo++) {
      if (colunaEhBranca(xDir + passo)) {
        x2 = Math.min(largPag, xDir + passo);
        break;
      }
    }
  }

  return { x1, y1, x2, y2 };
}

/**
 * Recorta uma região em pixels { x, y, largura, altura } de um canvas de origem
 * e retorna um Data URL JPEG otimizado para armazenamento no Firestore.
 */
export function recortarRegiaoPixels(
  canvasOrigem,
  { x, y, largura, altura },
  qualidade = 0.88,
  apararBordas = false
) {
  if (!canvasOrigem || largura <= 4 || altura <= 4) return null;

  const xSeguro = Math.max(0, Math.round(x));
  const ySeguro = Math.max(0, Math.round(y));
  const largSegura = Math.min(canvasOrigem.width - xSeguro, Math.round(largura));
  const altSegura = Math.min(canvasOrigem.height - ySeguro, Math.round(altura));

  if (largSegura <= 4 || altSegura <= 4) return null;

  const canvasBruto = document.createElement('canvas');
  canvasBruto.width = largSegura;
  canvasBruto.height = altSegura;
  const ctxBruto = canvasBruto.getContext('2d', { alpha: false, willReadFrequently: true });
  ctxBruto.fillStyle = '#ffffff';
  ctxBruto.fillRect(0, 0, largSegura, altSegura);
  ctxBruto.drawImage(canvasOrigem, xSeguro, ySeguro, largSegura, altSegura, 0, 0, largSegura, altSegura);

  const canvasBase = apararBordas ? apararMargensBrancas(canvasBruto, 12) : canvasBruto;
  if (!canvasBase) return null;

  // Redimensiona proporcionalmente caso ultrapasse a largura máxima recomendada
  const fatorEscala = canvasBase.width > LARGURA_MAXIMA_IMAGEM ? LARGURA_MAXIMA_IMAGEM / canvasBase.width : 1;
  if (fatorEscala >= 1) {
    return canvasBase.toDataURL('image/jpeg', qualidade);
  }

  const largFinal = Math.max(1, Math.round(canvasBase.width * fatorEscala));
  const altFinal = Math.max(1, Math.round(canvasBase.height * fatorEscala));

  const canvasFinal = document.createElement('canvas');
  canvasFinal.width = largFinal;
  canvasFinal.height = altFinal;
  const ctxFinal = canvasFinal.getContext('2d', { alpha: false });
  ctxFinal.fillStyle = '#ffffff';
  ctxFinal.fillRect(0, 0, largFinal, altFinal);
  ctxFinal.drawImage(canvasBase, 0, 0, canvasBase.width, canvasBase.height, 0, 0, largFinal, altFinal);

  return canvasFinal.toDataURL('image/jpeg', qualidade);
}

/**
 * Normaliza diferentes formatos de coordenadas retornados por modelos de IA
 * (array [ymin, xmin, ymax, xmax], objeto {ymin, xmin, ymax, xmax}, string, etc.)
 */
function normalizarBox2d(entrada) {
  if (!entrada) return null;

  if (typeof entrada === 'string') {
    const numeros = entrada.match(/-?\d+(?:\.\d+)?/g);
    if (numeros && numeros.length >= 4) {
      return numeros.slice(0, 4).map(Number);
    }
    return null;
  }

  if (Array.isArray(entrada)) {
    if (entrada.length >= 4 && entrada.slice(0, 4).every((v) => !Number.isNaN(Number(v)))) {
      return entrada.slice(0, 4).map(Number);
    }
    return null;
  }

  if (typeof entrada === 'object') {
    if ('ymin' in entrada && 'xmin' in entrada && 'ymax' in entrada && 'xmax' in entrada) {
      return [Number(entrada.ymin), Number(entrada.xmin), Number(entrada.ymax), Number(entrada.xmax)];
    }
    if ('top' in entrada && 'left' in entrada && 'bottom' in entrada && 'right' in entrada) {
      return [Number(entrada.top), Number(entrada.left), Number(entrada.bottom), Number(entrada.right)];
    }
    const subBox = entrada.box_2d || entrada.box2d || entrada.bbox || entrada.box || entrada.coordenadas;
    if (subBox) return normalizarBox2d(subBox);
  }

  return null;
}

/**
 * Inspeciona rapidamente as páginas do PDF via pdfjs-dist para identificar
 * o total de páginas e quais páginas possuem diagramação em duas colunas.
 */
export async function detectarEstruturaPaginasPdf(arquivoPdf) {
  if (!arquivoPdf) return { totalPaginas: 0, paginasDuasColunas: [] };

  let pdfDoc = null;
  try {
    pdfDoc = await carregarDocumentoPdf(arquivoPdf);
    const totalPaginas = pdfDoc.numPages || 0;
    const paginasDuasColunas = [];

    for (let numPag = 1; numPag <= totalPaginas; numPag++) {
      const pagina = await pdfDoc.getPage(numPag);
      const viewport = pagina.getViewport({ scale: 1.0 });
      const largPag = viewport.width || 595;
      const altPag = viewport.height || 842;

      const textContent = await pagina.getTextContent();
      const itensBrutos = textContent?.items || [];
      if (itensBrutos.length < 10) continue;

      const itensValidos = [];
      for (const item of itensBrutos) {
        const str = (item.str || '').trim();
        if (!str) continue;
        const xIni = item.transform?.[4] ?? 0;
        const yPdf = item.transform?.[5] ?? 0;
        const yTopo = altPag - yPdf;
        if (yTopo < altPag * 0.12 || yTopo > altPag * 0.90) continue;
        const largItem = Math.max(item.width || 0, str.length * 3.5);
        itensValidos.push({ yTopo, xIni, xFim: xIni + largItem, str });
      }

      itensValidos.sort((a, b) => (Math.abs(a.yTopo - b.yTopo) <= 4 ? a.xIni - b.xIni : a.yTopo - b.yTopo));

      const linhas = [];
      for (const it of itensValidos) {
        let anexado = false;
        for (const linha of linhas) {
          if (Math.abs(linha.yTopo - it.yTopo) <= 5) {
            const gap = Math.max(it.xIni - linha.xFim, linha.xIni - it.xFim);
            const cruzaCorredorComVao =
              gap > 10 &&
              Math.min(linha.xFim, it.xFim) <= largPag * 0.54 &&
              Math.max(linha.xIni, it.xIni) >= largPag * 0.46;

            if (gap <= largPag * 0.06 && !cruzaCorredorComVao) {
              linha.xIni = Math.min(linha.xIni, it.xIni);
              linha.xFim = Math.max(linha.xFim, it.xFim);
              linha.texto += ` ${it.str}`;
              anexado = true;
              break;
            }
          }
        }
        if (!anexado) {
          linhas.push({ yTopo: it.yTopo, xIni: it.xIni, xFim: it.xFim, texto: it.str });
        }
      }

      let linhasEsq = 0;
      let linhasDir = 0;
      let linhasLarguraTotal = 0;

      for (const l of linhas) {
        const largLinha = l.xFim - l.xIni;
        if (largLinha < largPag * 0.14) continue;

        if (l.xIni < largPag * 0.36 && l.xFim > largPag * 0.62) {
          linhasLarguraTotal++;
        } else if (l.xFim <= largPag * 0.54 && l.xIni < largPag * 0.30) {
          linhasEsq++;
        } else if (l.xIni >= largPag * 0.46) {
          linhasDir++;
        }
      }

      if (linhasEsq >= 4 && linhasDir >= 4 && linhasEsq + linhasDir > linhasLarguraTotal * 1.8) {
        paginasDuasColunas.push(numPag);
      }
    }

    return { totalPaginas, paginasDuasColunas };
  } catch (erro) {
    console.warn('Não foi possível inspecionar a estrutura de colunas do PDF:', erro);
    return { totalPaginas: 0, paginasDuasColunas: [] };
  } finally {
    await destruirDocumentoPdf(pdfDoc);
  }
}

/**
 * Extrai a lista de figuras [{ pagina, box_2d }] de um objeto de questão vindo da IA,
 * tolerando variações de estrutura de modelos leves (como gemini-flash-lite).
 */
function extrairListaCaixasDaQuestao(q) {
  const paginaPadrao = Number(q.paginaInicioPdf || q.paginaPdf || q.paginaImagem || q.pagina) || 1;
  const resultado = [];

  const fontesCandidatas = [
    ...(Array.isArray(q.imagensIA) ? q.imagensIA : []),
    ...(Array.isArray(q.imagens) ? q.imagens : [])
  ];

  // Evita duplicar se q.imagensIA e q.imagens apontarem para a mesma referência
  const candidatosUnicos = Array.isArray(q.imagensIA) && q.imagensIA.length > 0
    ? q.imagensIA
    : Array.isArray(q.imagens) && q.imagens.length > 0
      ? q.imagens
      : fontesCandidatas;

  for (const item of candidatosUnicos) {
    if (!item) continue;
    // Caso a IA tenha retornado diretamente [[ymin, xmin, ymax, xmax]]
    const boxDireto = normalizarBox2d(item);
    if (boxDireto) {
      const pagItem = (typeof item === 'object' && !Array.isArray(item) && Number(item.pagina || item.page)) || paginaPadrao;
      resultado.push({ pagina: pagItem, box_2d: boxDireto });
    }
  }

  // Fallback: caso a IA tenha colocado box_2d / boxImagem diretamente na raiz da questão
  if (resultado.length === 0) {
    const boxRaiz = normalizarBox2d(q.box_2d || q.box2d || q.boxImagem || q.bbox || q.coordenadas);
    if (boxRaiz) {
      resultado.push({ pagina: paginaPadrao, box_2d: boxRaiz });
    }
  }

  return resultado;
}

/**
 * Converte coordenadas normalizadas [ymin, xmin, ymax, xmax] (escala 0..1000 do Gemini)
 * em um recorte de imagem Base64 a partir do canvas da página renderizada.
 */
export function recortarCaixaNormalizada(canvasPagina, boxRaw, margemPercentual = 0.018) {
  const box2d = normalizarBox2d(boxRaw);
  if (!canvasPagina || !box2d || box2d.length < 4) return null;

  let [ymin, xmin, ymax, xmax] = box2d;
  if ([ymin, xmin, ymax, xmax].some((n) => Number.isNaN(n))) return null;

  // Caso o modelo tenha retornado coordenadas entre 0 e 1 em vez de 0 a 1000
  if (ymin <= 1 && xmin <= 1 && ymax <= 1 && xmax <= 1 && (ymax > 0 || xmax > 0)) {
    ymin *= 1000;
    xmin *= 1000;
    ymax *= 1000;
    xmax *= 1000;
  }

  // Corrige eventuais inversões
  if (ymin > ymax) [ymin, ymax] = [ymax, ymin];
  if (xmin > xmax) [xmin, xmax] = [xmax, xmin];

  ymin = Math.max(0, Math.min(1000, ymin));
  xmin = Math.max(0, Math.min(1000, xmin));
  ymax = Math.max(0, Math.min(1000, ymax));
  xmax = Math.max(0, Math.min(1000, xmax));

  if (ymax - ymin < 8 || xmax - xmin < 8) return null;

  const padX = canvasPagina.width * margemPercentual;
  const padY = canvasPagina.height * margemPercentual;

  const caixaInicial = {
    x1: Math.max(0, (xmin / 1000) * canvasPagina.width - padX),
    y1: Math.max(0, (ymin / 1000) * canvasPagina.height - padY),
    x2: Math.min(canvasPagina.width, (xmax / 1000) * canvasPagina.width + padX),
    y2: Math.min(canvasPagina.height, (ymax / 1000) * canvasPagina.height + padY)
  };

  const { x1, y1, x2, y2 } = ajustarCaixaAoConteudo(canvasPagina, caixaInicial);

  return recortarRegiaoPixels(
    canvasPagina,
    {
      x: x1,
      y: y1,
      largura: x2 - x1,
      altura: y2 - y1
    },
    0.88,
    true
  );
}

export function criarTagImgHtml(dataUrl) {
  return `<img src="${dataUrl}" alt="Figura da questão" data-align="none" style="max-width: 100%; height: auto; display: block; margin: 10px 0;" />`;
}

// Garante que tags <img> fiquem no nível raiz do SunEditor (fora de <p>) e que, se uma imagem
// estiver no final do enunciado, exista um parágrafo vazio após ela para evitar que o focusEdge(null)
// do SunEditor tente ativar o controlador de redimensionamento durante a montagem inicial.
function normalizarEstruturaHtmlComImagem(html = '') {
  if (!html || typeof html !== 'string') return '';
  let ajustado = html.replace(/<p>\s*(<img\b[^>]*>)\s*<\/p>/gi, '$1');
  if (/<img\b[^>]*>\s*$/i.test(ajustado)) {
    ajustado = `${ajustado}<p><br></p>`;
  }
  return ajustado;
}

/**
 * Extrai automaticamente todas as imagens detectadas pela IA nas questões usando pdfjs-dist
 * e injeta as tags <img> diretamente nos enunciados.
 */
export async function extrairImagensDasQuestoesPdf(arquivoPdf, questoes = []) {
  if (!arquivoPdf || !Array.isArray(questoes) || questoes.length === 0) {
    return questoes;
  }

  const normalizarMarcadoresRestantes = (texto = '') =>
    texto.replace(/\[IMAGEM_\d+\]/g, '[COLE A IMAGEM AQUI]');

  const listasPorQuestao = questoes.map((q) => extrairListaCaixasDaQuestao(q));
  const precisaAbrirPdf = listasPorQuestao.some((lista) => lista.length > 0);

  if (!precisaAbrirPdf) {
    return questoes.map((q) => ({
      ...q,
      enunciado: normalizarMarcadoresRestantes(q.enunciado || '')
    }));
  }

  let pdfDoc = null;
  const cachePaginas = new Map();

  const obterCanvasPagina = async (numPagina) => {
    const p = Math.max(1, Number(numPagina) || 1);
    if (!cachePaginas.has(p)) {
      const renderizada = await renderizarPaginaEmCanvas(pdfDoc, p, 2.0);
      cachePaginas.set(p, renderizada.canvas);
    }
    return cachePaginas.get(p);
  };

  try {
    pdfDoc = await carregarDocumentoPdf(arquivoPdf);

    const questoesAtualizadas = [];
    for (let idxQ = 0; idxQ < questoes.length; idxQ++) {
      const q = questoes[idxQ];
      const listaImagens = listasPorQuestao[idxQ];

      if (listaImagens.length === 0) {
        questoesAtualizadas.push({
          ...q,
          enunciado: normalizarMarcadoresRestantes(q.enunciado || '')
        });
        continue;
      }

      let novoEnunciado = q.enunciado || '';
      let extraidasComSucesso = 0;
      let primeiraPaginaDetectada = null;

      const pagIniQuestao = Number(q.paginaInicioPdf || q.paginaPdf) || 1;
      const pagFimQuestao = Math.max(pagIniQuestao, Number(q.paginaFimPdf) || pagIniQuestao);

      for (let i = 0; i < listaImagens.length; i++) {
        const infoImg = listaImagens[i];
        const paginaPreferida = Number(infoImg?.pagina) || pagIniQuestao;
        const box = infoImg?.box_2d;
        if (!box) continue;

        // Em questões quebradas entre páginas (ex: págs. 1 e 2), caso a página indicada esteja em branco
        // naquela coordenada, tenta também as demais páginas ocupadas pela questão.
        const paginasTentativa = [paginaPreferida];
        for (let p = pagIniQuestao; p <= pagFimQuestao; p++) {
          if (!paginasTentativa.includes(p)) paginasTentativa.push(p);
        }

        try {
          let dataUrl = null;
          let paginaEncontrada = paginaPreferida;

          for (const pagTentativa of paginasTentativa) {
            const canvasPag = await obterCanvasPagina(pagTentativa);
            const recorte = recortarCaixaNormalizada(canvasPag, box);
            if (recorte) {
              dataUrl = recorte;
              paginaEncontrada = pagTentativa;
              break;
            }
          }

          if (!dataUrl) continue;

          if (!primeiraPaginaDetectada) {
            primeiraPaginaDetectada = paginaEncontrada;
          }

          const tagImg = criarTagImgHtml(dataUrl);
          const marcadorEspecifico = `[IMAGEM_${i + 1}]`;
          const regexParagrafoEspecifico = new RegExp(`<p>\\s*\\[IMAGEM_${i + 1}\\]\\s*<\\/p>`, 'i');

          if (regexParagrafoEspecifico.test(novoEnunciado)) {
            novoEnunciado = novoEnunciado
              .replace(regexParagrafoEspecifico, tagImg)
              .replaceAll(marcadorEspecifico, '');
          } else if (novoEnunciado.includes(marcadorEspecifico)) {
            novoEnunciado = novoEnunciado
              .replace(marcadorEspecifico, tagImg)
              .replaceAll(marcadorEspecifico, '');
          } else if (/<p>\s*\[IMAGEM_\d+\]\s*<\/p>/i.test(novoEnunciado)) {
            novoEnunciado = novoEnunciado.replace(/<p>\s*\[IMAGEM_\d+\]\s*<\/p>/i, tagImg);
          } else if (/\[IMAGEM_\d+\]/.test(novoEnunciado)) {
            novoEnunciado = novoEnunciado.replace(/\[IMAGEM_\d+\]/, tagImg);
          } else if (/<p>\s*\[COLE A IMAGEM AQUI\]\s*<\/p>/i.test(novoEnunciado)) {
            novoEnunciado = novoEnunciado.replace(/<p>\s*\[COLE A IMAGEM AQUI\]\s*<\/p>/i, tagImg);
          } else if (novoEnunciado.includes('[COLE A IMAGEM AQUI]')) {
            novoEnunciado = novoEnunciado.replace('[COLE A IMAGEM AQUI]', tagImg);
          } else {
            novoEnunciado = `${novoEnunciado}${tagImg}`;
          }

          extraidasComSucesso++;
        } catch (erroRecorte) {
          console.warn('Falha ao recortar imagem automática da questão:', erroRecorte);
        }
      }

      // Se todas as imagens previstas foram recortadas, limpa eventuais marcadores duplicados remanescentes;
      // caso alguma tenha falhado, converte o marcador pendente restante em [COLE A IMAGEM AQUI]
      if (extraidasComSucesso >= listaImagens.length && extraidasComSucesso > 0) {
        novoEnunciado = novoEnunciado
          .replace(/<p>\s*\[IMAGEM_\d+\]\s*<\/p>/gi, '')
          .replace(/\[IMAGEM_\d+\]/g, '')
          .replace(/<p>\s*\[COLE A IMAGEM AQUI\]\s*<\/p>/gi, '')
          .replace(/\[COLE A IMAGEM AQUI\]/g, '');
      } else {
        novoEnunciado = normalizarMarcadoresRestantes(novoEnunciado);
      }

      novoEnunciado = normalizarEstruturaHtmlComImagem(novoEnunciado);

      questoesAtualizadas.push({
        ...q,
        enunciado: novoEnunciado,
        imagensRecortadasCount: extraidasComSucesso,
        paginaImagemDetectada: primeiraPaginaDetectada || listaImagens[0]?.pagina || pagIniQuestao
      });
    }

    return questoesAtualizadas;
  } catch (erro) {
    console.error('Erro ao abrir PDF para recorte automático de imagens:', erro);
    return questoes.map((q) => ({
      ...q,
      enunciado: normalizarMarcadoresRestantes(q.enunciado || '')
    }));
  } finally {
    cachePaginas.clear();
    await destruirDocumentoPdf(pdfDoc);
  }
}

/**
 * Conta quantas tags <img> existem atualmente no HTML de um enunciado.
 */
export function contarImagensNoHtml(html = '') {
  if (!html || typeof html !== 'string') return 0;
  const matches = html.match(/<img\b[^>]*>/gi);
  return matches ? matches.length : 0;
}

/**
 * Insere ou substitui uma imagem recortada manualmente no HTML do enunciado.
 * - modo === 'substituir': substitui a imagem de índice `indiceAlvo` (ou o marcador [COLE A IMAGEM AQUI])
 * - modo === 'adicionar': substitui [COLE A IMAGEM AQUI] se existir, ou adiciona ao final do enunciado
 */
export function aplicarImagemNoEnunciado(enunciadoHtml = '', dataUrl, modo = 'substituir', indiceAlvo = 0) {
  if (!dataUrl) return enunciadoHtml;
  const tagImg = criarTagImgHtml(dataUrl);

  if (modo === 'substituir') {
    const container = document.createElement('div');
    container.innerHTML = enunciadoHtml || '';
    const imgs = container.querySelectorAll('img');
    if (imgs.length > 0) {
      const idx = Math.min(Math.max(0, indiceAlvo), imgs.length - 1);
      imgs[idx].setAttribute('src', dataUrl);
      imgs[idx].removeAttribute('srcset');
      return normalizarEstruturaHtmlComImagem(container.innerHTML);
    }
  }

  // Se houver marcador pendente de imagem, substitui o primeiro marcador encontrado
  // (preservando demais marcadores caso a questão possua mais de uma figura)
  if (/<p>\s*(?:\[COLE A IMAGEM AQUI\]|\[IMAGEM_\d+\])\s*<\/p>/i.test(enunciadoHtml)) {
    return normalizarEstruturaHtmlComImagem(
      enunciadoHtml.replace(/<p>\s*(?:\[COLE A IMAGEM AQUI\]|\[IMAGEM_\d+\])\s*<\/p>/i, tagImg)
    );
  }
  if (/\[COLE A IMAGEM AQUI\]|\[IMAGEM_\d+\]/.test(enunciadoHtml)) {
    return normalizarEstruturaHtmlComImagem(
      enunciadoHtml.replace(/\[COLE A IMAGEM AQUI\]|\[IMAGEM_\d+\]/, tagImg)
    );
  }

  // Modo 'adicionar' sem marcador pendente ou caso ainda não exista nenhuma <img> no enunciado
  if (!enunciadoHtml.trim()) return normalizarEstruturaHtmlComImagem(tagImg);
  return normalizarEstruturaHtmlComImagem(`${enunciadoHtml}${tagImg}`);
}
