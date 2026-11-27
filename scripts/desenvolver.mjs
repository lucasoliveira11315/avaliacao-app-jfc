import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const raiz = dirname(dirname(fileURLToPath(import.meta.url)));
const configPath = join(raiz, 'firebase.json');
const dadosPath = join(raiz, '.emulator-data');

const entrada = createInterface({
  input: process.stdin,
  output: process.stdout
});

let modo = null;
let processos = [];
let fila = Promise.resolve();
let encerrando = false;
let paradaIntencional = false;

function argumentosFirebase() {
  const argumentos = [
    'emulators:start',
    '--config', configPath,
    '--project', 'demo-avaliacao',
    '--only', 'auth,firestore,functions',
    '--export-on-exit', dadosPath
  ];

  const manifesto = join(dadosPath, 'firebase-export-metadata.json');

  if (existsSync(manifesto)) {
    argumentos.push('--import', dadosPath);
  }

  return argumentos;
}

function agendar(acao) {
  fila = fila.then(acao).catch(async (erro) => {
    console.error('\nFalha:', erro.message);
    await finalizar(1);
  });
}

function executar(nome, comando, argumentos, sinal, env) {
  const filho = spawn(comando, argumentos, {
    cwd: raiz,
    env,
    detached: true,
    stdio: ['ignore', 'inherit', 'inherit']
  });

  const processo = { nome, filho, sinal, finalizado: false };

  processo.termino = new Promise((resolve) => {
    filho.once('error', (erro) => {
      processo.finalizado = true;
      console.error(nome + ': ' + erro.message);
      resolve();
      solicitarSaida(1);
    });

    filho.once('close', (codigo) => {
      processo.finalizado = true;
      resolve();

      if (!paradaIntencional && !encerrando) {
        console.error(nome + ' encerrou. Finalizando os demais serviços.');
        solicitarSaida(codigo || 1);
      }
    });
  });

  processos.push(processo);
}

async function parar() {
  paradaIntencional = true;

  for (const processo of [...processos].reverse()) {
    if (!processo.finalizado) {
      console.log('Encerrando ' + processo.nome + '...');
      processo.filho.kill(processo.sinal);
      await processo.termino;
    }
  }

  processos = [];
  paradaIntencional = false;
}

async function iniciar(proximoModo) {
  if (encerrando) return;

  await parar();
  if (encerrando) return;

  const local = proximoModo === '1';

  const env = {
    ...process.env,
    NODE_ENV: 'development',
    VITE_USAR_EMULADORES: local ? 'true' : 'false'
  };

  modo = proximoModo;

  console.log(local
    ? '\nAmbiente: EMULADORES LOCAIS'
    : '\nAmbiente: FIREBASE REAL — gravações afetam os dados reais'
  );

  if (local) {
    executar(
      'Firebase',
      'firebase',
      argumentosFirebase(),
      'SIGINT',
      env
    );
  }

  executar(
    'Vite',
    process.execPath,
    [
      join(raiz, 'node_modules', 'vite', 'bin', 'vite.js'),
      '--host', '127.0.0.1',
      '--port', '5173',
      '--strictPort'
    ],
    'SIGTERM',
    env
  );

  console.log(
    '\nComandos + Enter: r = reiniciar | 1 = local | 2 = real | q = sair'
  );
}

async function finalizar(codigo = 0) {
  encerrando = true;
  entrada.close();
  await parar();
  process.exit(codigo);
}

function solicitarSaida(codigo = 0) {
  if (encerrando) return;

  encerrando = true;
  agendar(() => finalizar(codigo));
}

entrada.on('line', (linha) => {
  if (encerrando) return;

  const comando = linha.trim().toLowerCase();

  if (comando === 'q') {
    solicitarSaida();
  } else if (comando === '1' || comando === '2') {
    agendar(() => iniciar(comando));
  } else if (comando === 'r' && modo) {
    agendar(() => iniciar(modo));
  } else {
    console.log('Escolha 1 ou 2. Depois use r para reiniciar ou q para sair.');
  }
});

entrada.on('SIGINT', () => solicitarSaida());
entrada.on('close', () => solicitarSaida());

process.on('SIGINT', () => solicitarSaida());
process.on('SIGTERM', () => solicitarSaida());
process.on('SIGHUP', () => solicitarSaida());

console.log('1 = Vite + emuladores locais');
console.log('2 = Vite + Firebase real');
console.log('Digite a opção e pressione Enter:');
