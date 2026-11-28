import {
  addDoc, collection, doc, getDocs, query, updateDoc, where
} from 'firebase/firestore';
import { db } from '../firebase';
import { formatarConteudoQuestao } from '../utils/questoes';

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