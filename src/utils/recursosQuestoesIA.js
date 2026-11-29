export function lerJsonCopiado(texto) {
  if (typeof texto !== 'string' || texto.length > 8_000_000) {
    throw new Error('Cole um JSON com até 8 MB.');
  }

  const original = texto.trim()
    .replace(/^\uFEFF/, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  try {
    const valor = JSON.parse(original);
    return typeof valor === 'string' ? JSON.parse(valor) : valor;
  } catch {
    // Tenta somente reparos conhecidos de cópia abaixo.
  }

  let limpo = '';
  let emString = false;

  for (let i = 0; i < original.length; i++) {
    const ch = original[i];

    if (emString) {
      if (ch === '\\') {
        // \< e \> não são escapes válidos em JSON.
        if (['<', '>'].includes(original[i + 1])) continue;

        // Preserva os demais escapes, incluindo LaTeX já escapado.
        limpo += ch + (original[++i] || '');
        continue;
      }

      if (ch === '"') emString = false;
    } else {
      if (ch === '"') emString = true;

      // Remove barras de continuação fora das strings.
      if (ch === '\\' && /^\r?\n/.test(original.slice(i + 1))) {
        continue;
      }

      if (/[\u200B\uFEFF]/.test(ch)) continue;

      if (ch === '\u00a0') {
        limpo += ' ';
        continue;
      }

      // Converte entidades de espaço somente fora das strings.
      const entidade = original.slice(i).match(
        /^&(?:#x(?:20|a|d|9|a0)|#(?:32|10|13|9|160)|nbsp);/i
      );

      if (entidade) {
        limpo += ' ';
        i += entidade[0].length - 1;
        continue;
      }
    }

    limpo += ch;
  }

  try {
    return JSON.parse(limpo);
  } catch {
    throw new Error(
      'JSON inválido. Copie apenas o bloco de código, começando em [ e terminando em ], sem explicações.'
    );
  }
}

export async function svgParaPng(svg) {
  if (typeof svg !== 'string' || svg.length > 150_000) {
    throw new Error('Figura SVG ausente ou acima de 150 KB.');
  }

  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const raiz = doc.documentElement;

  const tags = new Set(
    'svg g defs lineargradient radialgradient stop clippath rect circle ellipse line polyline polygon path text tspan title desc'
      .split(' ')
  );

  const atributos = new Set(
    'xmlns viewbox width height x y x1 y1 x2 y2 cx cy r rx ry d points fill stroke stroke-width stroke-dasharray stroke-linecap stroke-linejoin transform font-size font-family font-weight text-anchor dominant-baseline id offset stop-color stop-opacity opacity fill-opacity stroke-opacity clip-path gradientunits gradienttransform'
      .split(' ')
  );

  if (doc.querySelector('parsererror') || raiz.localName !== 'svg') {
    throw new Error('A IA retornou um SVG inválido.');
  }

  for (const el of [raiz, ...raiz.querySelectorAll('*')]) {
    if (!tags.has(el.localName.toLowerCase())) {
      throw new Error('Elemento não permitido na figura SVG.');
    }

    for (const a of [...el.attributes]) {
      const atributoDesconhecido = !atributos.has(a.name.toLowerCase());
      const referenciaExterna =
        /(?:javascript:|https?:|data:|\/\/)/i.test(a.value) &&
        a.name !== 'xmlns';
      const urlNaoLocal = /url\(\s*(?!#[\w-]+\))/.test(a.value);

      if (atributoDesconhecido || referenciaExterna || urlNaoLocal) {
        el.removeAttribute(a.name);
      }
    }
  }

  raiz.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  const vb = (raiz.getAttribute('viewBox') || '')
    .trim().split(/[\s,]+/).map(Number);

  const largura = vb.length === 4
    ? vb[2]
    : Number.parseFloat(raiz.getAttribute('width'));

  const altura = vb.length === 4
    ? vb[3]
    : Number.parseFloat(raiz.getAttribute('height'));

  if (!(largura > 0 && altura > 0 && Number.isFinite(largura / altura))) {
    throw new Error('A figura precisa de viewBox ou dimensões válidas.');
  }

  if (!raiz.hasAttribute('viewBox')) {
    raiz.setAttribute('viewBox', `0 0 ${largura} ${altura}`);
  }

  const escala = Math.min(1200 / largura, 900 / altura);
  const canvas = document.createElement('canvas');

  canvas.width = Math.max(1, Math.round(largura * escala));
  canvas.height = Math.max(1, Math.round(altura * escala));

  raiz.setAttribute('width', String(canvas.width));
  raiz.setAttribute('height', String(canvas.height));

  const url = URL.createObjectURL(new Blob(
    [new XMLSerializer().serializeToString(raiz)],
    { type: 'image/svg+xml' }
  ));

  try {
    const imagem = new Image();
    imagem.src = url;

    await imagem.decode();
    canvas.getContext('2d').drawImage(imagem, 0, 0);

    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function lerImagemAnexada(arquivo) {
  if (!arquivo) return null;

  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type) ||
    arquivo.size > 2_000_000
  ) {
    throw new Error('Use PNG, JPEG ou WebP de até 2 MB.');
  }

  const url = URL.createObjectURL(arquivo);

  try {
    const imagem = new Image();
    imagem.src = url;

    await imagem.decode();

    const escala = Math.min(
      1,
      1200 / Math.max(imagem.width, imagem.height)
    );

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(imagem.width * escala));
    canvas.height = Math.max(1, Math.round(imagem.height * escala));

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

    if (dataUrl.length > 600_000) {
      throw new Error(
        'Reduza a imagem: o arquivo convertido ficou muito grande.'
      );
    }

    return {
      dataUrl,
      mimeType: 'image/jpeg',
      base64: dataUrl.split(',')[1]
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}