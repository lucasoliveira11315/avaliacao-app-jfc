export function dataEmMilissegundos(valor) {
  let tempo;

  if (typeof valor?.toMillis === 'function') {
    tempo = valor.toMillis();
  } else if (valor instanceof Date) {
    tempo = valor.getTime();
  } else if (typeof valor === 'number') {
    tempo = valor;
  } else if (typeof valor === 'string' && valor.trim()) {
    tempo = Date.parse(valor);
  }

  return Number.isFinite(tempo) ? tempo : 0;
}

export function compararPorDataCriacaoCrescente(a, b) {
  return dataEmMilissegundos(a.dataCriacao) -
    dataEmMilissegundos(b.dataCriacao);
}

export function compararPorDataCriacaoDecrescente(a, b) {
  return compararPorDataCriacaoCrescente(b, a);
}