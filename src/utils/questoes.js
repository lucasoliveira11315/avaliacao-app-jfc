// ============================================================================
// MODELO ÚNICO E UTILITÁRIOS DE QUESTÕES
// Se no futuro você quiser adicionar um campo novo (ex: dificuldade: 'media'),
// basta incluí-lo em ESTADO_INICIAL_QUESTAO e adicionar o componente visual
// no FormularioQuestao.jsx.
// ============================================================================

export const ESTADO_INICIAL_QUESTAO = {
  tipo: 'multipla',
  enunciado: '',
  opcoes: { A: '', B: '', C: '', D: '' },
  respostaCorreta: 'A',
  espelhoResposta: ''
};

export const htmlEstaVazio = (html = '') => !html.replace(/<[^>]*>|&nbsp;/g, '').trim(); // Remove tags vazias do SunEditor

// Centraliza a montagem do documento que vai para o Firestore.
// Assim, nenhum componente precisa repetir essa lógica de formatação.
export function formatarQuestaoParaBanco(
  dados,
  { professorId, avaliacaoId = null, avaliacaoNome = null, origem = 'manual', dataCriacao = new Date() }
) {
  const isDiscursiva = dados.tipo === 'discursiva';
  // Remove propriedades temporárias de controle da UI (como id local, temImagem, esFormularioManual)
  const camposQuestao = { ...dados };
  delete camposQuestao.id;
  delete camposQuestao.temImagem;
  delete camposQuestao.esFormularioManual;

  return {
    ...camposQuestao,
    tipo: dados.tipo || 'multipla',
    enunciado: dados.enunciado || '',
    opcoes: isDiscursiva ? null : (dados.opcoes || ESTADO_INICIAL_QUESTAO.opcoes),
    respostaCorreta: isDiscursiva ? null : (dados.respostaCorreta || 'A'),
    espelhoResposta: isDiscursiva ? (dados.espelhoResposta || '') : '',
    avaliacaoId,
    avaliacaoNome,
    professorId,
    dataCriacao,
    origem
  };
}
