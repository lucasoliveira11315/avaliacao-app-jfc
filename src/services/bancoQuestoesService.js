import {
  addDoc, collection, deleteDoc, doc, getDocs, getDocsFromServer,
  query, Timestamp, updateDoc, where, writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  formatarConteudoQuestao,
  formatarQuestaoParaBanco
} from '../utils/questoes';

const converterDocumentos = (resultado) =>
  resultado.docs.map((item) => ({
    ...item.data(),
    id: item.id
  }));

export async function buscarAvaliacoes(professorId) {
  const consulta = query(
    collection(db, 'avaliacoes'),
    where('professorId', '==', professorId)
  );

  const resultado = await getDocs(consulta);

  return converterDocumentos(resultado).sort(
    (a, b) => b.dataCriacao.toMillis() - a.dataCriacao.toMillis()
  );
}

export async function buscarQuestoesDoBanco({
  professorId,
  tipo,
  avaliacaoId
}) {
  const consulta = tipo === 'avaliacao'
    ? query(
      collection(db, 'questoes'),
      where('avaliacaoId', '==', avaliacaoId)
    )
    : query(
      collection(db, 'questoes'),
      where('professorId', '==', professorId)
    );

  const resultado = await getDocs(consulta);
  const questoes = converterDocumentos(resultado);

  const filtradas = tipo === 'avulsas'
    ? questoes.filter((questao) => !questao.avaliacaoId)
    : questoes;

  return filtradas.sort(
    (a, b) => a.dataCriacao.toMillis() - b.dataCriacao.toMillis()
  );
}

export async function buscarQuestoesParaImportacao(
  professorId,
  avaliacaoId
) {
  if (!professorId) {
    throw new Error('Usuário não autenticado.');
  }

  const consulta = query(
    collection(db, 'questoes'),
    where('professorId', '==', professorId)
  );

  const resultado = await getDocs(consulta);

  const obterTempo = (questao) =>
    questao.dataCriacao?.toMillis?.() ??
    new Date(questao.dataCriacao || 0).getTime();

  return converterDocumentos(resultado)
    .filter((questao) => questao.avaliacaoId !== avaliacaoId)
    .sort((a, b) => obterTempo(b) - obterTempo(a));
}

export async function salvarConfiguracoesDaAvaliacao(
  avaliacaoId,
  dadosAtualizados
) {
  await updateDoc(
    doc(db, 'avaliacoes', avaliacaoId),
    dadosAtualizados
  );
}

export async function criarQuestaoNoBanco(dados) {
  const referencia = await addDoc(collection(db, 'questoes'), dados);

  return { ...dados, id: referencia.id };
}

export async function atualizarConteudoQuestao(questaoId, dados) {
  const conteudo = formatarConteudoQuestao(dados);

  await updateDoc(doc(db, 'questoes', questaoId), conteudo);

  return conteudo;
}

export async function excluirQuestaoDoBanco(questaoId) {
  await deleteDoc(doc(db, 'questoes', questaoId));
}

export async function excluirQuestoesDoBanco(idsQuestoes) {
  const ids = new Set(idsQuestoes);
  if (ids.size === 0) return;

  const lote = writeBatch(db);

  ids.forEach((id) => {
    lote.delete(doc(db, 'questoes', id));
  });

  await lote.commit();
}

export async function excluirAvaliacaoDoBanco({
  professorId,
  avaliacaoId,
  apagarQuestoesJunto
}) {
  const consulta = query(
    collection(db, 'questoes'),
    where('avaliacaoId', '==', avaliacaoId)
  );

  const resultado = await getDocsFromServer(consulta);

  if (resultado.docs.some((item) =>
    item.data().professorId !== professorId
  )) {
    throw new Error(
      'A avaliação possui questões de outro professor.'
    );
  }

  const lote = writeBatch(db);

  lote.delete(doc(db, 'avaliacoes', avaliacaoId));

  resultado.docs.forEach((item) => {
    if (apagarQuestoesJunto) {
      lote.delete(item.ref);
    } else {
      lote.update(item.ref, {
        avaliacaoId: null,
        avaliacaoNome: null
      });
    }
  });

  await lote.commit();
}

function adicionarCopiasAoLote(
  lote,
  professorId,
  destino,
  escolhidas
) {
  if (!professorId || !destino?.id || !escolhidas.length) {
    throw new Error('Cópia inválida.');
  }

  const tempoBase = Date.now();

  return escolhidas.map((questao, indice) => {
    const referencia = doc(collection(db, 'questoes'));

    const dados = {
      ...formatarQuestaoParaBanco(questao, {
        professorId,
        avaliacaoId: destino.id,
        avaliacaoNome: destino.nome,
        origem: 'copia_banco',
        dataCriacao: new Date(tempoBase + indice * 50)
      }),
      questaoOrigemId: questao.id
    };

    lote.set(referencia, dados);

    return { ...dados, id: referencia.id };
  });
}

export async function copiarQuestoesParaAvaliacao({
  professorId,
  destino,
  escolhidas
}) {
  const lote = writeBatch(db);

  const novasSalvas = adicionarCopiasAoLote(
    lote,
    professorId,
    destino,
    escolhidas
  );

  await lote.commit();

  return novasSalvas;
}

export async function criarAvaliacaoComQuestoes({
  professorId,
  nome,
  escolhidas
}) {
  const referencia = doc(collection(db, 'avaliacoes'));

  const dadosAvaliacao = {
    nome,
    professorId,
    dataCriacao: Timestamp.now()
  };

  const novaAvaliacao = {
    ...dadosAvaliacao,
    id: referencia.id
  };

  const lote = writeBatch(db);

  lote.set(referencia, dadosAvaliacao);

  adicionarCopiasAoLote(
    lote,
    professorId,
    novaAvaliacao,
    escolhidas
  );

  await lote.commit();

  return novaAvaliacao;
}