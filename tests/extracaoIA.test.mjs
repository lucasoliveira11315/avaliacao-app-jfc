import test from 'node:test';
import assert from 'node:assert/strict';
import { ThinkingLevel, SchemaType, getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai';
import { initializeApp, deleteApp } from 'firebase/app';
import { criarLeitorQuestoesStream } from '../src/utils/jsonQuestoesStream.js';
import { validarQuestaoExtraida, metadadosGabaritoParaBanco } from '../src/utils/extracaoQuestoes.js';
import { thinkingParaModelo, classificarFalhaIA, aguardarNovaTentativa } from '../src/services/politicaIA.js';
import { executarExtracaoIA } from '../src/services/executarExtracaoIA.js';
import { schemaExtracaoIA, instrucaoSistemaExtracao } from '../src/services/schemaExtracaoIA.js';
import { formatarConteudoQuestao, formatarQuestaoParaBanco } from '../src/utils/questoes.js';

function questao(overrides = {}) {
  return {
    numeroOriginal: 1, paginaInicio: 1, paginaFim: 2, coluna: 'direita',
    enunciado: '<p>Calcule \\(f(x) = \\frac{1}{2}\\), "teste" [x] {y}. Árvore 🌳</p>',
    opcoes: { A: '1', B: '2' }, respostaCorreta: 'B',
    situacaoGabarito: 'identificado', paginaGabarito: 5,
    referenciaGabarito: '01 - B', caderno: 'Azul', temImagem: false, imagens: [],
    ...overrides
  };
}

function pendencia() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

function resposta(texto, usageMetadata, motivo = 'STOP') {
  return { text: () => texto, usageMetadata, candidates: [{ finishReason: motivo }] };
}

function resultadoStream(texto, { motivo, falhaDepois, usageMetadata } = {}) {
  return {
    response: Promise.resolve(resposta(texto, usageMetadata, motivo)),
    stream: (async function* () {
      for (let i = 0; i < texto.length; i += 7) {
        yield resposta(texto.slice(i, i + 7));
      }
      if (falhaDepois) throw falhaDepois;
    })()
  };
}

function executar(criarModelo, extras = {}) {
  return executarExtracaoIA({
    modelos: ['modelo-1', 'modelo-2', 'modelo-3'],
    contents: 'PDF de teste', criarModelo,
    validarQuestao: (q) => validarQuestaoExtraida(q, 5),
    esperar: async () => {}, ...extras
  });
}

test('parser preserva LaTeX, strings, chaves e Unicode em qualquer fronteira de chunk', () => {
  const itens = [questao(), questao({ numeroOriginal: 2, enunciado: 'barra \\ e aspas \\" } ]' })];
  const texto = ` \n${JSON.stringify(itens)}\n `;
  for (const tamanho of [1, 2, 3, 7, 31, texto.length]) {
    const leitor = criarLeitorQuestoesStream();
    const recebidos = [];
    for (let i = 0; i < texto.length; i += tamanho) recebidos.push(...leitor.adicionar(texto.slice(i, i + tamanho)));
    assert.equal(leitor.finalizar(), 2);
    assert.deepEqual(recebidos, itens);
  }
});

test('parser rejeita truncamento, cercas Markdown, vírgulas extras e texto após JSON', () => {
  for (const texto of ['[{"x":1}', '[{"x":1},]', '```json\n[]', '[{}] lixo', '[null]', '[{} {}]']) {
    const leitor = criarLeitorQuestoesStream();
    assert.throws(() => { [...leitor.adicionar(texto)]; leitor.finalizar(); });
  }
  const leitor = criarLeitorQuestoesStream();
  [...leitor.adicionar('[]')];
  assert.throws(() => leitor.finalizar(), /não encontrou/);
});

test('thinking usa valores reais do SDK e preserva o padrão de modelos desconhecidos', () => {
  assert.equal(thinkingParaModelo('gemini-4-hydrogen').thinkingLevel, ThinkingLevel.LOW);
  assert.equal(thinkingParaModelo('gemini-3.8-flash').thinkingLevel, ThinkingLevel.LOW);
  assert.equal(thinkingParaModelo('gemini-3.6-flash').thinkingLevel, ThinkingLevel.LOW);
  assert.equal(thinkingParaModelo('gemini-3.1-flash-lite').thinkingLevel, ThinkingLevel.MINIMAL);
  assert.equal(thinkingParaModelo('gemini-3.5-flash-lite').thinkingLevel, ThinkingLevel.MINIMAL);
  assert.equal(thinkingParaModelo('gemini-4-desconhecido'), undefined);
  assert.equal(thinkingParaModelo('gemini-2.5-pro'), undefined);
  assert.equal(thinkingParaModelo('gemini-3.8-flash').includeThoughts, false);
});

test('schema serializa pelo SDK e instrui a buscar o gabarito sem resolver', () => {
  const serializado = schemaExtracaoIA.toJSON();
  assert.equal(serializado.type, SchemaType.ARRAY);
  assert.equal(serializado.items.properties.respostaCorreta.nullable, true);
  assert.equal(serializado.items.properties.opcoes.properties.Z.type, SchemaType.STRING);
  assert.equal(serializado.items.properties.imagens.items.properties.box_2d.maxItems, 4);
  assert.match(instrucaoSistemaExtracao, /Nunca calcule/);
  assert.match(instrucaoSistemaExtracao, /TODAS as páginas/);
});

test('validação aceita duas alternativas e gabarito em página posterior', () => {
  assert.equal(validarQuestaoExtraida(questao(), 5).respostaOriginalGabarito, 'B');
});

test('validação não permite resposta inventada, evidência ausente ou alternativa inexistente', () => {
  for (const alteracao of [
    { situacaoGabarito: 'ausente' }, { situacaoGabarito: 'ambiguo' },
    { respostaCorreta: 'C' }, { paginaGabarito: 6 }, { referenciaGabarito: null },
    { opcoes: { A: 'a' } }, { paginaFim: 0 }, { numeroOriginal: '1' },
    { imagens: [{ pagina: 5, box_2d: [10, 10, 50, 50] }] },
    { imagens: [{ pagina: 1, box_2d: [900, 0, 100, 200] }] }
  ]) assert.throws(() => validarQuestaoExtraida(questao(alteracao), 5));
  for (const situacaoGabarito of ['ausente', 'ambiguo', 'anulada']) {
    assert.equal(validarQuestaoExtraida(questao({ situacaoGabarito, respostaCorreta: null, paginaGabarito: null, referenciaGabarito: null }), 5).respostaCorreta, null);
  }
});

test('proveniência distingue gabarito extraído, revisão manual e inserção manual', () => {
  const q = { ...validarQuestaoExtraida(questao(), 5), modeloIA: 'modelo' };
  assert.equal(metadadosGabaritoParaBanco(q).gabaritoIA.origemResposta, 'pdf');
  const revisada = metadadosGabaritoParaBanco({ ...q, respostaCorreta: 'A' }).gabaritoIA;
  assert.equal(revisada.origemResposta, 'revisao_manual');
  assert.equal(revisada.respostaExtraida, 'B');
  assert.deepEqual(metadadosGabaritoParaBanco(questao()), {});
});

test('stream publica antes de terminar e não sobrescreve a edição nem republica no final', async () => {
  const primeira = pendencia();
  const continuar = pendencia();
  const publicadas = [];
  const itens = [questao(), questao({ numeroOriginal: 2 })];
  const uso = { promptTokenCount: 100, candidatesTokenCount: 200, thoughtsTokenCount: 30, totalTokenCount: 330 };
  const completo = resposta(JSON.stringify(itens), uso);
  const resultado = executar(() => ({
    generationConfig: { thinkingConfig: { thinkingLevel: 'LOW' } },
    generateContentStream: async () => ({
      response: continuar.promise.then(() => completo),
      stream: (async function* () {
        yield resposta(`[${JSON.stringify(itens[0])}`, { totalTokenCount: 50 });
        await continuar.promise;
        yield resposta(`,${JSON.stringify(itens[1])}]`, uso);
      })()
    })
  }), {
    onQuestao: (q) => { publicadas.push({ ...q }); primeira.resolve(); }
  });
  await primeira.promise;
  assert.equal(publicadas.length, 1);
  publicadas[0].enunciado = 'Edição feita durante o streaming';
  continuar.resolve();
  const final = await resultado;
  assert.equal(publicadas.length, 2);
  assert.equal(publicadas[0].enunciado, 'Edição feita durante o streaming');
  assert.equal(final.metricas.length, 1);
  assert.deepEqual(final.metricas[0].usageMetadata, uso);
  assert.equal(final.metricas[0].thinkingConfig.thinkingLevel, 'LOW');
  assert.notEqual(final.metricas[0].primeiraQuestaoMs, null);
});

test('falha transitória antes de qualquer questão repete uma vez e usa só um modelo alternativo', async () => {
  const chamadas = [];
  const esperas = [];
  const metricas = [];
  const final = await executar((model) => ({
    generateContentStream: async () => {
      chamadas.push(model);
      if (chamadas.length < 3) throw Object.assign(new Error('Indisponível'), { customErrorData: { status: 503 } });
      return resultadoStream(JSON.stringify([questao()]));
    }
  }), { esperar: async (ms) => esperas.push(ms), onMetrica: (m) => metricas.push(m) });
  assert.deepEqual(chamadas, ['modelo-1', 'modelo-1', 'modelo-2']);
  assert.deepEqual(esperas, [1000, 2000]);
  assert.equal(final.model, 'modelo-2');
  assert.equal(metricas.length, 3);
  assert.equal(metricas[0].usageMetadata, null);
  assert.equal(metricas[0].sucesso, false);
});

test('erros definitivos e quota diária não reenviam o PDF', async () => {
  for (const [status, message] of [[400, 'Schema inválido'], [401, 'Sem acesso'], [403, 'App Check'], [404, 'Modelo ausente'], [413, 'PDF grande'], [429, 'RequestsPerDay quota exceeded']]) {
    let chamadas = 0;
    const erro = Object.assign(new Error(message), { customErrorData: { status } });
    await assert.rejects(executar(() => ({
      generateContentStream: async () => { chamadas++; throw erro; }
    })), (recebido) => recebido === erro);
    assert.equal(chamadas, 1);
  }
  assert.equal(classificarFalhaIA(Object.assign(new Error('RPM exceeded'), { status: 429 })), 'transitoria');
});

test('falha após publicar preserva o item e impede fallback que duplicaria resultados', async () => {
  let chamadas = 0;
  const publicadas = [];
  const erro = Object.assign(new Error('Queda de conexão'), { status: 503 });
  await assert.rejects(executar(() => ({
    generateContentStream: async () => {
      chamadas++;
      return resultadoStream(`[${JSON.stringify(questao())}`, { falhaDepois: erro });
    }
  }), { onQuestao: (q) => publicadas.push(q) }), (e) => e.questoesRecebidas === 1);
  assert.equal(publicadas.length, 1);
  assert.equal(chamadas, 1);
});

test('JSON completo com término MAX_TOKENS não é apresentado como sucesso', async () => {
  const metricas = [];
  await assert.rejects(executar(() => ({
    generateContentStream: async () => resultadoStream(JSON.stringify([questao()]), { motivo: 'MAX_TOKENS' })
  }), { onMetrica: (m) => metricas.push(m) }), /não terminou normalmente/);
  assert.equal(metricas[0].sucesso, false);
  assert.equal(metricas[0].questoesRecebidas, 1);
});

test('cancelar durante publicação interrompe a chamada sem trocar de modelo', async () => {
  const controller = new AbortController();
  let chamadas = 0;
  await assert.rejects(executar(() => ({
    generateContentStream: async () => {
      chamadas++;
      return resultadoStream(JSON.stringify([questao(), questao({ numeroOriginal: 2 })]));
    }
  }), { signal: controller.signal, onQuestao: () => controller.abort() }), { name: 'AbortError' });
  assert.equal(chamadas, 1);
});

test('cancelamento interrompe a espera entre tentativas', async () => {
  const controller = new AbortController();
  const espera = aguardarNovaTentativa(10000, controller.signal);
  controller.abort();
  await assert.rejects(espera, { name: 'AbortError' });
});

test('um erro no fim do mesmo chunk não descarta o objeto completo anterior', async () => {
  const publicadas = [];
  await assert.rejects(executar(() => ({
    generateContentStream: async () => ({
      response: Promise.resolve(resposta('inválida')),
      stream: (async function* () { yield resposta(`[${JSON.stringify(questao())},ERRO]`); })()
    })
  }), { onQuestao: (q) => publicadas.push(q) }), /JSON inválida/);
  assert.equal(publicadas.length, 1);
});

test('resposta agregada divergente não sobrescreve a questão já publicada', async () => {
  const publicadas = [];
  await assert.rejects(executar(() => ({
    generateContentStream: async () => ({
      response: Promise.resolve(resposta(JSON.stringify([questao({ enunciado: 'Outro texto' })]))),
      stream: (async function* () { yield resposta(JSON.stringify([questao()])); })()
    })
  }), { onQuestao: (q) => publicadas.push(q) }), /diverge/);
  assert.equal(publicadas[0].enunciado, questao().enunciado);
});

test('referência do gabarito acompanha cópia e edição de questão já salva', () => {
  const original = metadadosGabaritoParaBanco({ ...validarQuestaoExtraida(questao(), 5), modeloIA: 'modelo' });
  const copiada = metadadosGabaritoParaBanco({ ...original, respostaCorreta: 'A' });
  assert.equal(copiada.gabaritoIA.origemResposta, 'revisao_manual');
  assert.equal(copiada.gabaritoIA.referencia, '01 - B');
  const documento = formatarQuestaoParaBanco({ ...original, respostaCorreta: 'A' }, { professorId: 'professor-teste' });
  assert.equal(documento.gabaritoIA.origemResposta, 'revisao_manual');
  assert.equal(formatarConteudoQuestao({ ...documento, respostaCorreta: 'B' }).gabaritoIA.origemResposta, 'pdf');
  assert.equal(Object.hasOwn(formatarConteudoQuestao({ respostaCorreta: 'A' }), 'gabaritoIA'), false);
});

test('integração com SDK real: schema, thinking, SSE e usageMetadata, sem acesso à rede', async () => {
  const app = initializeApp({ apiKey: 'chave-ficticia', projectId: 'demo-extracao-tests', appId: 'app-ficticio' }, 'teste-stream-local');
  const fetchOriginal = globalThis.fetch;
  const requisicoes = [];
  const uso = { promptTokenCount: 90, candidatesTokenCount: 60, thoughtsTokenCount: 5, totalTokenCount: 155 };
  const texto = JSON.stringify([questao()]);
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /streamGenerateContent/);
    requisicoes.push(JSON.parse(options.body));
    const evento = (partes) => `data: ${JSON.stringify(partes)}\n\n`;
    return new Response(
      evento({ candidates: [{ content: { role: 'model', parts: [{ text: texto.slice(0, 80) }] } }] }) +
      evento({ candidates: [{ content: { role: 'model', parts: [{ text: texto.slice(80) }] }, finishReason: 'STOP' }], usageMetadata: uso }),
      { headers: { 'Content-Type': 'text/event-stream' } }
    );
  };
  try {
    const ia = getAI(app, { backend: new GoogleAIBackend() });
    const publicadas = [];
    const final = await executarExtracaoIA({
      modelos: ['gemini-3.5-flash-lite'],
      contents: [{ inlineData: { mimeType: 'application/pdf', data: 'JVBERi0=' } }, 'Extrair'],
      criarModelo: (model) => getGenerativeModel(ia, {
        model,
        systemInstruction: instrucaoSistemaExtracao,
        generationConfig: { responseMimeType: 'application/json', responseSchema: schemaExtracaoIA, thinkingConfig: thinkingParaModelo(model) }
      }),
      validarQuestao: (q) => validarQuestaoExtraida(q, 5),
      onQuestao: (q) => publicadas.push(q)
    });
    assert.equal(requisicoes.length, 1);
    assert.equal(requisicoes[0].generationConfig.thinkingConfig.thinkingLevel, ThinkingLevel.MINIMAL);
    assert.ok(requisicoes[0].generationConfig.responseSchema);
    assert.equal(publicadas.length, 1);
    assert.deepEqual(final.metricas[0].usageMetadata, uso);
    assert.equal(final.metricas[0].usageMetadataCompleta, true);
  } finally {
    globalThis.fetch = fetchOriginal;
    await deleteApp(app);
  }
});
