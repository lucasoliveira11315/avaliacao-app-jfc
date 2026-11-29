import {
  browserSessionPersistence,
  setPersistence,
  signInAnonymously,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { auth, db } from '../firebase';

const DURACAO_SESSAO_MS = 6 * 60 * 60 * 1000;

// Lotes pequenos respeitam os limites de consultas das regras.
const TAMANHO_LOTE = 3;

export const configuracaoConvidadosRef = doc(
  db,
  'configuracoes',
  'convidados'
);

export function sessaoConvidadoValida(configuracao, sessao) {
  return Boolean(
    configuracao?.ativo &&
    sessao?.pronta &&
    sessao.versao === configuracao.versao &&
    sessao.expiraEm?.toMillis() > Date.now()
  );
}

export async function verificarAcessoConvidado(uid) {
  const [configuracao, sessao] = await Promise.all([
    getDocFromServer(configuracaoConvidadosRef),
    getDocFromServer(doc(db, 'sessoesConvidado', uid))
  ]);

  return sessaoConvidadoValida(
    configuracao.data(),
    sessao.data()
  );
}

function selecionarCampos(dados, campos) {
  return Object.fromEntries(
    campos
      .filter((campo) => dados[campo] !== undefined)
      .map((campo) => [campo, dados[campo]])
  );
}

async function carregarModelos(ids, professorId) {
  const modelos = [];

  for (const id of ids) {
    const avaliacao = await getDocFromServer(
      doc(db, 'avaliacoes', id)
    );

    if (
      !avaliacao.exists() ||
      avaliacao.data().professorId !== professorId
    ) {
      throw new Error(
        'Selecione apenas avaliações do seu próprio banco.'
      );
    }

    const questoes = await getDocsFromServer(query(
      collection(db, 'questoes'),
      where('avaliacaoId', '==', id),
      limit(301)
    ));

    if (questoes.empty) {
      throw new Error(
        `A avaliação "${avaliacao.data().nome}" não possui questões.`
      );
    }

    if (questoes.docs.some(
      (questao) => questao.data().professorId !== professorId
    )) {
      throw new Error(
        'Uma avaliação contém questões de outro professor.'
      );
    }

    modelos.push({
      avaliacao: avaliacao.data(),
      questoes: questoes.docs.map((questao) => questao.data())
    });
  }

  const total = modelos.reduce(
    (soma, modelo) => soma + modelo.questoes.length,
    0
  );

  const tamanho = new TextEncoder()
    .encode(JSON.stringify(modelos))
    .byteLength;

  if (total > 300 || tamanho > 7_000_000) {
    throw new Error(
      'Seleção muito grande. Use até 300 questões e reduza imagens grandes.'
    );
  }

  return modelos;
}

async function gravarEmLotes(registros) {
  for (let inicio = 0; inicio < registros.length; inicio += TAMANHO_LOTE) {
    const lote = writeBatch(db);

    registros
      .slice(inicio, inicio + TAMANHO_LOTE)
      .forEach(({ referencia, dados }) => lote.set(referencia, dados));

    await lote.commit();
  }
}

async function excluirEmLotes(documentos) {
  for (let inicio = 0; inicio < documentos.length; inicio += TAMANHO_LOTE) {
    const lote = writeBatch(db);

    documentos
      .slice(inicio, inicio + TAMANHO_LOTE)
      .forEach((documento) => lote.delete(documento.ref));

    await lote.commit();
  }
}

export async function salvarConfiguracaoConvidados({
  ativo,
  avaliacaoIds
}) {
  const usuario = auth.currentUser;

  if (!usuario?.email) {
    throw new Error('Entre com sua conta de administrador.');
  }

  const ids = [...new Set(avaliacaoIds)];

  if (
    ids.length > 5 ||
    ids.some((id) => typeof id !== 'string' || !id || id.includes('/'))
  ) {
    throw new Error('Selecione até cinco avaliações válidas.');
  }

  if (ativo) {
    if (ids.length === 0) {
      throw new Error('Selecione pelo menos uma avaliação.');
    }

    await carregarModelos(ids, usuario.uid);
  }

  return runTransaction(db, async (transaction) => {
    const atual = await transaction.get(configuracaoConvidadosRef);
    const versao = (atual.data()?.versao || 0) + 1;

    transaction.set(configuracaoConvidadosRef, {
      ativo,
      avaliacaoIds: ids,
      professorId: usuario.uid,
      versao,
      atualizadoEm: serverTimestamp()
    });

    return { ativo, versao };
  });
}

export async function entrarComoConvidado() {
  await signOut(auth);
  await setPersistence(auth, browserSessionPersistence);

  try {
    const { user } = await signInAnonymously(auth);
    await updateProfile(user, { displayName: 'Convidado' });

    const configuracao = await getDocFromServer(
      configuracaoConvidadosRef
    );

    const config = configuracao.data();

    if (!config?.ativo) {
      throw new Error('O acesso de convidados está desabilitado.');
    }

    const sessaoRef = doc(db, 'sessoesConvidado', user.uid);

    await setDoc(sessaoRef, {
      versao: config.versao,
      criadaEm: serverTimestamp(),
      pronta: false
    });

    const sessao = await getDocFromServer(sessaoRef);
    const criadaEm = sessao.data().criadaEm;

    // Preserva a precisão do horário atribuído pelo servidor.
    const expiraEm = new Timestamp(
      criadaEm.seconds + 6 * 60 * 60,
      criadaEm.nanoseconds
    );

    const modelos = await carregarModelos(
      config.avaliacaoIds,
      config.professorId
    );

    const avaliacoes = [];
    const questoes = [];
    const agora = Timestamp.now();
    let indiceQuestao = 0;

    for (const modelo of modelos) {
      const referencia = doc(collection(db, 'avaliacoes'));

      const dados = {
        ...selecionarCampos(modelo.avaliacao, [
          'nome',
          'tempoLimite',
          'limiteAlertas',
          'embaralharQuestoes',
          'embaralharOpcoes'
        ]),
        nome: modelo.avaliacao.nome || 'Avaliação de demonstração',
        professorId: user.uid,
        dataCriacao: agora,
        modoAcesso: 'livre',
        dataInicio: '',
        dataFim: '',
        exibirGabarito: true
      };

      avaliacoes.push({ referencia, dados });

      for (const questao of modelo.questoes) {
        questoes.push({
          referencia: doc(collection(db, 'questoes')),
          dados: {
            ...selecionarCampos(questao, [
              'tipo',
              'enunciado',
              'opcoes',
              'respostaCorreta',
              'espelhoResposta'
            ]),
            dataCriacao: questao.dataCriacao ||
              Timestamp.fromMillis(agora.toMillis() + indiceQuestao),
            professorId: user.uid,
            avaliacaoId: referencia.id,
            avaliacaoNome: dados.nome,
            origem: 'demonstracao'
          }
        });

        indiceQuestao++;
      }
    }

    // As avaliações precisam existir antes das questões vinculadas.
    await gravarEmLotes(avaliacoes);
    await gravarEmLotes(questoes);

    await setDoc(doc(collection(db, 'turmas')), {
      nome: 'Turma de demonstração',
      professorId: user.uid,
      dataCriacao: agora
    });

    // O painel só é liberado depois de terminar a preparação.
    await updateDoc(sessaoRef, {
      pronta: true,
      expiraEm
    });
  } catch (erro) {
    if (auth.currentUser?.isAnonymous) {
      await signOut(auth);
    }

    throw erro;
  }
}

export async function limparDadosConvidados() {
  const configuracao = await getDocFromServer(
    configuracaoConvidadosRef
  );

  const config = configuracao.data();

  const sessoes = await getDocsFromServer(
    collection(db, 'sessoesConvidado')
  );

  let removidas = 0;

  for (const sessao of sessoes.docs) {
    const dados = sessao.data();

    const expirada = (
      dados.criadaEm.toMillis() + DURACAO_SESSAO_MS
    ) <= Date.now();

    const encerrada = (
      !config?.ativo ||
      dados.versao !== config.versao ||
      expirada
    );

    if (!encerrada) continue;

    for (const colecao of [
      'submissoes',
      'questoes',
      'avaliacoes',
      'turmas'
    ]) {
      let registros;

      do {
        registros = await getDocsFromServer(query(
          collection(db, colecao),
          where('professorId', '==', sessao.id),
          limit(100)
        ));

        await excluirEmLotes(registros.docs);
      } while (!registros.empty);
    }

    // Remove a identificação somente após limpar todos os registros.
    await deleteDoc(sessao.ref);
    removidas++;
  }

  return removidas;
}