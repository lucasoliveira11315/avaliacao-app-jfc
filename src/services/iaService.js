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

export async function gerarConteudoIA({ model, contents, config }) {
  verificarConfiguracao();

  const modelos = await listarModelosIA();

  if (!modelos.includes(model)) {
    throw new Error('Selecione um modelo configurado para AI Logic.');
  }

  if (!instanciaIA) {
    instanciaIA = getAI(app, {
      backend: new GoogleAIBackend(),
      useLimitedUseAppCheckTokens: true
    });
  }

  const modelo = getGenerativeModel(instanciaIA, {
    model,
    generationConfig: config
  });

  const resultado = await modelo.generateContent(contents);
  return { text: resultado.response.text() };
}