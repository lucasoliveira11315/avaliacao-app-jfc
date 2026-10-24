import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const LARGURA_MAXIMA_IMAGEM = 900;

/**
 * Abre um arquivo PDF (File/Blob) usando pdfjs-dist e retorna o documento carregado.
 */
export async function carregarDocumentoPdf(arquivoPdf) {
  const arrayBuffer = await arquivoPdf.arrayBuffer();
  const tarefaCarregamento = pdfjsLib.getDocument({ data: arrayBuffer });
  return await tarefaCarregamento.promise;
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

  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await pagina.render({
    canvasContext: ctx,
    canvas,
    viewport,
    background: '#ffffff'
  }).promise;

  return {
    canvas,
    largura: canvas.width,
    altura: canvas.height,
    paginaRenderizada: paginaSegura,
    totalPaginas
  };
}

/**
 * Recorta uma região em pixels { x, y, largura, altura } de um canvas de origem
 * e retorna um Data URL JPEG otimizado para armazenamento no Firestore.
 */
export function recortarRegiaoPixels(canvasOrigem, { x, y, largura, altura }, qualidade = 0.88) {
  if (!canvasOrigem || largura <= 4 || altura <= 4) return null;

  const xSeguro = Math.max(0, Math.round(x));
  const ySeguro = Math.max(0, Math.round(y));
  const largSegura = Math.min(canvasOrigem.width - xSeguro, Math.round(largura));
  const altSegura = Math.min(canvasOrigem.height - ySeguro, Math.round(altura));

  if (largSegura <= 4 || altSegura <= 4) return null;

  // Redimensiona proporcionalmente caso ultrapasse a largura máxima recomendada
  const fatorEscala = largSegura > LARGURA_MAXIMA_IMAGEM ? LARGURA_MAXIMA_IMAGEM / largSegura : 1;
  const largFinal = Math.max(1, Math.round(largSegura * fatorEscala));
  const altFinal = Math.max(1, Math.round(altSegura * fatorEscala));

  const canvasRecorte = document.createElement('canvas');
  canvasRecorte.width = largFinal;
  canvasRecorte.height = altFinal;

  const ctx = canvasRecorte.getContext('2d', { alpha: false });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, largFinal, altFinal);

  ctx.drawImage(
    canvasOrigem,
    xSeguro,
    ySeguro,
    largSegura,
    altSegura,
    0,
    0,
    largFinal,
    altFinal
  );

  return canvasRecorte.toDataURL('image/jpeg', qualidade);
}

/**
 * Converte coordenadas normalizadas [ymin, xmin, ymax, xmax] (escala 0..1000 do Gemini)
 * em um recorte de imagem Base64 a partir do canvas da página renderizada.
 */
export function recortarCaixaNormalizada(canvasPagina, box2d, margemPercentual = 0.012) {
  if (!canvasPagina || !Array.isArray(box2d) || box2d.length < 4) return null;

  let [ymin, xmin, ymax, xmax] = box2d.map((n) => Number(n));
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

  if (ymax - ymin < 10 || xmax - xmin < 10) return null;

  const padX = canvasPagina.width * margemPercentual;
  const padY = canvasPagina.height * margemPercentual;

  const x1 = Math.max(0, (xmin / 1000) * canvasPagina.width - padX);
  const y1 = Math.max(0, (ymin / 1000) * canvasPagina.height - padY);
  const x2 = Math.min(canvasPagina.width, (xmax / 1000) * canvasPagina.width + padX);
  const y2 = Math.min(canvasPagina.height, (ymax / 1000) * canvasPagina.height + padY);

  return recortarRegiaoPixels(canvasPagina, {
    x: x1,
    y: y1,
    largura: x2 - x1,
    altura: y2 - y1
  });
}

export function criarTagImgHtml(dataUrl) {
  return `<img src="${dataUrl}" alt="Figura da questão" style="max-width: 100%; height: auto; display: block; margin: 10px 0;" />`;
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

  const precisaAbrirPdf = questoes.some(
    (q) =>
      (Array.isArray(q.imagensIA) && q.imagensIA.length > 0) ||
      (q.temImagem && Array.isArray(q.boxImagem) && q.boxImagem.length === 4)
  );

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
    for (const q of questoes) {
      const listaImagens = Array.isArray(q.imagensIA) && q.imagensIA.length > 0
        ? q.imagensIA
        : (Array.isArray(q.boxImagem) && q.boxImagem.length === 4
          ? [{ pagina: q.paginaPdf || 1, box_2d: q.boxImagem }]
          : []);

      if (listaImagens.length === 0) {
        questoesAtualizadas.push({
          ...q,
          enunciado: normalizarMarcadoresRestantes(q.enunciado || '')
        });
        continue;
      }

      let novoEnunciado = q.enunciado || '';
      let extraidasComSucesso = 0;

      for (let i = 0; i < listaImagens.length; i++) {
        const infoImg = listaImagens[i];
        const paginaAlvo = infoImg?.pagina || q.paginaPdf || 1;
        const box = infoImg?.box_2d || infoImg?.boxImagem;
        if (!Array.isArray(box) || box.length < 4) continue;

        try {
          const canvasPag = await obterCanvasPagina(paginaAlvo);
          const dataUrl = recortarCaixaNormalizada(canvasPag, box);
          if (!dataUrl) continue;

          const tagImg = criarTagImgHtml(dataUrl);
          const marcadorEspecifico = `[IMAGEM_${i + 1}]`;

          if (novoEnunciado.includes(marcadorEspecifico)) {
            novoEnunciado = novoEnunciado.replace(marcadorEspecifico, tagImg);
          } else if (novoEnunciado.includes('[COLE A IMAGEM AQUI]')) {
            novoEnunciado = novoEnunciado.replace('[COLE A IMAGEM AQUI]', tagImg);
          } else {
            novoEnunciado = `${novoEnunciado}<br>${tagImg}`;
          }

          extraidasComSucesso++;
        } catch (erroRecorte) {
          console.warn('Falha ao recortar imagem automática da questão:', erroRecorte);
        }
      }

      // Caso reste algum marcador [IMAGEM_X] não preenchido, padroniza para [COLE A IMAGEM AQUI]
      novoEnunciado = novoEnunciado.replace(/\[IMAGEM_\d+\]/g, '[COLE A IMAGEM AQUI]');

      questoesAtualizadas.push({
        ...q,
        enunciado: novoEnunciado,
        imagensRecortadasCount: extraidasComSucesso
      });
    }

    return questoesAtualizadas;
  } catch (erro) {
    console.error('Erro ao abrir PDF para recorte automático de imagens:', erro);
    return questoes;
  } finally {
    cachePaginas.clear();
    if (pdfDoc) {
      try {
        await pdfDoc.destroy();
      } catch {
        // Ignora erro de limpeza
      }
    }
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

  // Se houver marcador pendente de imagem, prioriza substituí-lo
  if (/\[COLE A IMAGEM AQUI\]|\[IMAGEM_\d+\]/.test(enunciadoHtml)) {
    return enunciadoHtml.replace(/\[COLE A IMAGEM AQUI\]|\[IMAGEM_\d+\]/, tagImg);
  }

  if (modo === 'substituir') {
    const container = document.createElement('div');
    container.innerHTML = enunciadoHtml || '';
    const imgs = container.querySelectorAll('img');
    if (imgs.length > 0) {
      const idx = Math.min(Math.max(0, indiceAlvo), imgs.length - 1);
      imgs[idx].setAttribute('src', dataUrl);
      imgs[idx].removeAttribute('srcset');
      return container.innerHTML;
    }
  }

  // Modo 'adicionar' ou caso ainda não exista nenhuma <img> no enunciado
  if (!enunciadoHtml.trim()) return `<p>${tagImg}</p>`;
  return `${enunciadoHtml}<p>${tagImg}</p>`;
}
