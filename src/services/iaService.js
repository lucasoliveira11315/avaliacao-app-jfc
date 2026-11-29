import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend
} from 'firebase/ai';
import { app, appCheck, auth } from '../firebase';

let instanciaIA;

function verificarConfiguracao() {
  if (app.options.projectId.startsWith('demo-')) {
    throw new Error(
      'Para testar AI Logic, use a opção 2 do menu: Firebase real.'
    );
  }

  if (!appCheck) {
    throw new Error('Configure VITE_APPCHECK_SITE_KEY e reinicie o Vite.');
  }

  if (!auth.currentUser) {
    throw new Error('Entre na plataforma antes de utilizar a IA.');
  }
}

export async function listarModelosIA() {
  verificarConfiguracao();

  const configurados = import.meta.env.VITE_AI_LOGIC_MODELOS ||
    'gemini-4-hydrogen,gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite';

  return [...new Set(
    configurados.split(',').map((modelo) => modelo.trim()).filter(Boolean)
  )];
}

export async function gerarConteudoIA({
  model,
  contents,
  config,
  onStatus,
  validarResposta
}) {
  verificarConfiguracao();

  const modelos = await listarModelosIA();
  const indiceInicial = modelos.indexOf(model);

  if (indiceInicial === -1) {
    throw new Error('Selecione um modelo configurado para AI Logic.');
  }

  const ordem = [
    ...modelos.slice(indiceInicial),
    ...modelos.slice(0, indiceInicial)
  ];

  if (!instanciaIA) {
    instanciaIA = getAI(app, {
      backend: new GoogleAIBackend(),
      useLimitedUseAppCheckTokens: true
    });
  }

  for (let indice = 0; indice < ordem.length; indice++) {
    const nomeModelo = ordem[indice];
    const mensagem = indice === 0
      ? `Utilizando ${nomeModelo}... (Aguarde)`
      : `${ordem[indice - 1]} falhou. Utilizando ${nomeModelo}... (Aguarde)`;

    onStatus?.(mensagem);

    try {
      const modelo = getGenerativeModel(instanciaIA, {
        model: nomeModelo,
        generationConfig: config
      });

      const resultado = await modelo.generateContent(contents);
      const text = resultado.response.text();

      if (!text.trim()) {
        throw new Error('O modelo retornou uma resposta vazia.');
      }

      const dados = validarResposta ? await validarResposta(text) : undefined;

      return { text, model: nomeModelo, dados };
    } catch (erro) {
      console.warn(`Falha ao utilizar ${nomeModelo}:`, erro);
    }
  }

  throw new Error(
    `${ordem[ordem.length - 1]} falhou. ` +
    `Todos os ${ordem.length} modelos falharam. Consulte o console para detalhes.`
  );
}