import classes from './RelatorioSubmissao.module.css';

function CelulaRelatorio({
  rotulo,
  abreviar = false,
  style,
  children
}) {
  return (
    <td className={classes.celula} role="cell" style={style}>
      <span className={classes.rotulo} aria-hidden="true">
        {rotulo}
      </span>

      <span className={abreviar ? classes.valorAbreviado : classes.valor}>
        {children}
      </span>
    </td>
  );
}
export default function RelatorioSubmissao({
  submissao,
  questoes = [],
  avaliacao,
  modo = 'aluno', // 'aluno' ou 'professor'
  notasDiscursivas = {},
  setNotasDiscursivas,
  onSalvarCorrecao,
  onExportarCSV,
  onImprimir,
  onFechar
}) {
  if (!submissao) return null;

  const total = questoes.length;
  let acertosCalculados = 0;
  let errosCalculados = 0;
  let pendentesCount = 0;

  questoes.forEach((q) => {
    const resp = submissao.respostas?.[q.id];

    if (q.tipo === 'discursiva') {
      const notaDisc = submissao.notasDiscursivas?.[q.id];

      if (notaDisc == null) {
        pendentesCount++;
      } else if (Number(notaDisc) === 1) {
        acertosCalculados++;
      } else if (Number(notaDisc) === 0) {
        errosCalculados++;
      }
    } else if (resp && resp === q.respostaCorreta) {
      acertosCalculados++;
    } else if (resp) {
      errosCalculados++;
    }
  });

  const acertosCount = submissao.acertos ?? acertosCalculados;
  const errosCount = errosCalculados;
  const notaAtual = Number(submissao.nota || 0).toFixed(1);
  const percentual = total > 0
    ? Math.round((Number(submissao.nota || 0) / 10) * 100)
    : 0;
  const temRascunho = modo === 'professor' &&
    Object.entries(notasDiscursivas).some(
      ([idQuestao, nota]) => nota !== submissao.notasDiscursivas?.[idQuestao]
    );

  const eventosAntiCola = submissao.relatorioAntiCola?.eventos || [];
  const totalInfracoes = submissao.relatorioAntiCola?.totalInfracoes || eventosAntiCola.length || 0;

  return (
    <div className={`relatorio-submissao-container ${classes.raiz}`} style={{ width: '100%', fontFamily: 'sans-serif' }}>
      {avaliacao?.nome && (
        <p style={{ margin: '0 0 12px', fontWeight: 'bold', color: '#334155' }}>
          {avaliacao.nome}
        </p>
      )}

      {temRascunho && (
        <p role="status" style={{ color: '#92400e', marginBottom: '16px' }}>
          Há alterações de correção ainda não salvas. A nota do resumo e o CSV
          correspondem à última versão salva.
        </p>
      )}

      {/* BANNER EXCLUSIVO DO ALUNO */}
      {modo === 'aluno' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <h2 style={{ color: '#10b981', margin: '0 0 5px 0', fontSize: '26px' }}>🎉 Prova Enviada com Sucesso!</h2>
            <p style={{ color: '#4b5563', fontSize: '15px', margin: 0 }}>Confira abaixo seu resumo de desempenho, relatório e gabarito.</p>
          </div>
          {onImprimir && (
            <button onClick={onImprimir} className="btn-no-print" style={{ padding: '10px 18px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '14px', cursor: 'pointer', boxShadow: '0 2px 6px rgba(79, 70, 229, 0.3)' }}>
              🖨️ Imprimir Relatório
            </button>
          )}
        </div>
      )}

      {/* CABEÇALHO EXCLUSIVO DO PROFESSOR */}
      {modo === 'professor' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #f1f5f9', paddingBottom: '15px', marginBottom: '20px' }}>
          <div>
            <span className={classes.cabecalhoProfessor}style={{ fontSize: '12px', fontWeight: 'bold', color: '#4f46e5', textTransform: 'uppercase' }}>Relatório Individual do Aluno</span>
            <h2 style={{ margin: '4px 0 0 0', color: '#1e293b', fontSize: '22px' }}>{submissao.alunoNome || 'Aluno Não Identificado'}</h2>
            <span style={{ fontSize: '13px', color: '#64748b' }}>
              Turma: {submissao.turmaNome || 'Geral'} • Enviado em: {submissao.dataEnvioFormatada || 'Data não registrada'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }} className={`no-print ${classes.acoes}`}>
            {onExportarCSV && (
              <button onClick={() => onExportarCSV(submissao)} style={{ padding: '8px 14px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                📥 CSV Aluno
              </button>
            )}
            {onSalvarCorrecao && (
              <button onClick={onSalvarCorrecao} style={{ padding: '8px 16px', backgroundColor: '#059669', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                💾 Salvar Correção
              </button>
            )}
            {onImprimir && (
              <button onClick={onImprimir} style={{ padding: '8px 14px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                🖨️ Imprimir
              </button>
            )}
            {onFechar && (
              <button onClick={onFechar} style={{ padding: '8px 14px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                ✖ Fechar
              </button>
            )}
          </div>
        </div>
      )}

      {/* METRICAS DE DESEMPENHO */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '15px', marginBottom: '30px' }}>
        <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '18px', borderRadius: '10px', textAlign: 'center' }}>
          <span style={{ fontSize: '13px', color: '#166534', fontWeight: 'bold' }}>
            {pendentesCount > 0 ? 'Nota parcial' : 'Nota Final'}
          </span>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#15803d', marginTop: '4px' }}>
            {notaAtual} <span style={{ fontSize: '14px', color: '#166534', fontWeight: 'normal' }}>/ 10</span>
          </div>
        </div>

        <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '18px', borderRadius: '10px', textAlign: 'center' }}>
          <span style={{ fontSize: '13px', color: '#1e40af', fontWeight: 'bold' }}>Acertos</span>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#1d4ed8', marginTop: '4px' }}>
            {acertosCount} <span style={{ fontSize: '14px', color: '#1e40af', fontWeight: 'normal' }}>de {total}</span>
          </div>
        </div>

        <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', padding: '18px', borderRadius: '10px', textAlign: 'center' }}>
          <span style={{ fontSize: '13px', color: '#991b1b', fontWeight: 'bold' }}>Erros</span>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#b91c1c', marginTop: '4px' }}>
            {errosCount < 0 ? 0 : errosCount}
          </div>
        </div>

        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '18px', borderRadius: '10px', textAlign: 'center' }}>
          <span style={{ fontSize: '13px', color: '#475569', fontWeight: 'bold' }}>Rendimento</span>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#334155', marginTop: '4px' }}>
            {percentual}%
          </div>
        </div>

        <div style={{ backgroundColor: '#fff5f5', border: '1px solid #fee2e2', padding: '18px', borderRadius: '10px', textAlign: 'center' }}>
          <span style={{ fontSize: '13px', color: '#991b1b', fontWeight: 'bold' }}>Alertas Anti-Cola</span>
          <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#b91c1c', marginTop: '4px' }}>
            {totalInfracoes}
          </div>
        </div>
      </div>

      {/* TABELA DE DESEMPENHO RÁPIDO */}
      <h3 style={{ color: '#1f2937', borderBottom: '2px solid #e5e7eb', paddingBottom: '8px', marginTop: '20px', marginBottom: '15px', fontSize: '18px', textAlign: 'left' }}>
        📊 Tabela de Desempenho Rápido
      </h3>
      <div className={classes.areaTabela}>
        <table className={classes.tabela} role="table">
          <thead role="rowgroup">
            <tr
              role="row"
              style={{
                backgroundColor: '#f3f4f6',
                borderBottom: '2px solid #e5e7eb'
              }}
            >
              <th scope="col" style={{ padding: '10px', color: '#374151' }}>
                Questão
              </th>
              <th scope="col" style={{ padding: '10px', color: '#374151' }}>
                Tipo
              </th>
              <th scope="col" style={{ padding: '10px', color: '#374151' }}>
                {modo === 'aluno' ? 'Sua Resposta' : 'Resposta do Aluno'}
              </th>
              <th scope="col" style={{ padding: '10px', color: '#374151' }}>
                Gabarito / Esperado
              </th>
              <th scope="col" style={{ padding: '10px', color: '#374151' }}>
                Resultado
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {questoes.map((q, idx) => {
              const resp = submissao.respostas?.[q.id];
              const isDiscursiva = q.tipo === 'discursiva';
              const acertou = !isDiscursiva && Boolean(resp) &&
                resp === q.respostaCorreta;
              const notaDisc = modo === 'professor'
                ? (notasDiscursivas[q.id] ?? submissao.notasDiscursivas?.[q.id])
                : submissao.notasDiscursivas?.[q.id];

              let resultadoTexto;
              let resultadoCor;

              if (isDiscursiva) {
                if (notaDisc == null) {
                  resultadoTexto = '⏳ Pendente';
                  resultadoCor = '#b45309';
                } else {
                  resultadoTexto = `✏️ ${notaDisc * 100}% dos pontos`;
                  resultadoCor = notaDisc > 0 ? '#15803d' : '#b91c1c';
                }
              } else {
                resultadoTexto = acertou
                  ? '✅ Acertou'
                  : (resp ? '❌ Errou' : '⚠️ Em branco');
                resultadoCor = acertou
                  ? '#15803d'
                  : (resp ? '#b91c1c' : '#c2410c');
              }
              return (
                <tr role="row" key={q.id} style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: isDiscursiva ? '#fefce8' : (acertou ? '#f0fdf4' : (resp ? '#fef2f2' : '#fff7ed')) }}>
                  <CelulaRelatorio rotulo="Questão" style={{ fontWeight: 'bold' }}>
                    Questão {idx + 1}
                  </CelulaRelatorio>

                  <CelulaRelatorio
                    rotulo="Tipo"
                    style={{
                      fontWeight: 'bold',
                      color: isDiscursiva ? '#b45309' : '#4338ca'
                    }}
                  >
                    {isDiscursiva ? '✏️ Subjetiva' : '🔘 Objetiva'}
                  </CelulaRelatorio>

                  <CelulaRelatorio
                    rotulo={modo === 'aluno' ? 'Sua Resposta' : 'Resposta do Aluno'}
                    abreviar
                    style={{ color: resp ? '#1f2937' : '#9ca3af' }}
                  >
                    {resp || 'Sem resposta'}
                  </CelulaRelatorio>

                  <CelulaRelatorio
                    rotulo="Gabarito / Esperado"
                    abreviar
                    style={{ fontWeight: 'bold', color: '#15803d' }}
                  >
                    {isDiscursiva
                      ? (q.espelhoResposta || 'Correção do Professor')
                      : q.respostaCorreta}
                  </CelulaRelatorio>

                  <CelulaRelatorio
                    rotulo="Resultado"
                    style={{ fontWeight: 'bold', color: resultadoCor }}
                  >
                    {resultadoTexto}
                  </CelulaRelatorio>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* RELATÓRIO ANTI-COLA (MONITORAMENTO) */}
      <h3 style={{ color: '#1f2937', borderBottom: '2px solid #e5e7eb', paddingBottom: '8px', marginTop: '30px', marginBottom: '15px', fontSize: '18px', textAlign: 'left' }}>
        🛡️ Relatório de Monitoramento (Anti-Cola)
      </h3>
      {eventosAntiCola.length === 0 ? (
        <div style={{ padding: '15px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', color: '#166534', fontSize: '14px', marginBottom: '30px', fontWeight: '500', textAlign: 'left' }}>
          ✅ Nenhuma infração detectada. O estudante manteve a tela em foco e em modo tela cheia do início ao fim da prova.
        </div>
      ) : (
        <div className={classes.areaTabela}>
          <table className={classes.tabela} role="table">
            <thead role="rowgroup">
              <tr
                role="row"
                style={{
                  backgroundColor: '#fef2f2',
                  borderBottom: '2px solid #fecaca'
                }}
              >
                <th scope="col" style={{ padding: '10px', color: '#991b1b' }}>
                  Alerta #
                </th>
                <th scope="col" style={{ padding: '10px', color: '#991b1b' }}>
                  Horário
                </th>
                <th scope="col" style={{ padding: '10px', color: '#991b1b' }}>
                  Tipo de Infração
                </th>
                <th scope="col" style={{ padding: '10px', color: '#991b1b' }}>
                  Detalhes
                </th>
              </tr>
            </thead>

            <tbody role="rowgroup">
              {eventosAntiCola.map((ev, idx) => (
                <tr
                  key={ev.id || idx}
                  role="row"
                  style={{
                    borderBottom: '1px solid #fee2e2',
                    backgroundColor: '#fff5f5'
                  }}
                >
                  <CelulaRelatorio
                    rotulo="Alerta #"
                    style={{ fontWeight: 'bold', color: '#b91c1c' }}
                  >
                    #{ev.alertaNumero || (idx + 1)}
                  </CelulaRelatorio>

                  <CelulaRelatorio
                    rotulo="Horário"
                    style={{ color: '#374151' }}
                  >
                    {ev.horario}
                  </CelulaRelatorio>

                  <CelulaRelatorio
                    rotulo="Tipo de Infração"
                    style={{ fontWeight: 'bold', color: '#991b1b' }}
                  >
                    {ev.tipo}
                  </CelulaRelatorio>

                  <CelulaRelatorio
                    rotulo="Detalhes"
                    style={{ color: '#4b5563' }}
                  >
                    {ev.descricao || ev.detalhes}
                  </CelulaRelatorio>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* CORREÇÃO DETALHADA E RESPOSTAS REGISTRADAS */}
      <h3 style={{ color: '#1f2937', borderBottom: '2px solid #e5e7eb', paddingBottom: '8px', marginTop: '20px', marginBottom: '15px', fontSize: '18px', textAlign: 'left' }}>
        📝 Correção e Respostas Registradas
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', textAlign: 'left' }}>
        {questoes.map((q, idx) => {
          const respAluno = submissao.respostas?.[q.id];
          const isDiscursiva = q.tipo === 'discursiva';
          const acertouObjetiva = !isDiscursiva && Boolean(respAluno) &&
            respAluno === q.respostaCorreta;
          const notaDisc = modo === 'professor'
            ? (notasDiscursivas[q.id] ?? submissao.notasDiscursivas?.[q.id])
            : submissao.notasDiscursivas?.[q.id];

          return (
            <div key={q.id} style={{ border: '1px solid', borderColor: isDiscursiva ? '#fcd34d' : (acertouObjetiva ? '#86efac' : '#fca5a5'), borderRadius: '10px', padding: '20px', backgroundColor: isDiscursiva ? '#fefce8' : (acertouObjetiva ? '#f0fdf4' : '#fef2f2') }}>
              <div className={classes.cabecalhoQuestao}>
                <strong style={{ fontSize: '16px', color: '#1f2937' }}>
                  Questão {idx + 1} ({isDiscursiva ? 'Subjetiva' : 'Múltipla Escolha'})
                </strong>
                {!isDiscursiva ? (
                  acertouObjetiva ? (
                    <span style={{ backgroundColor: '#dcfce7', color: '#15803d', padding: '4px 12px', borderRadius: '20px', fontSize: '13px', fontWeight: 'bold' }}>✅ Acertou</span>
                  ) : (
                    <span
                      style={{
                        backgroundColor: respAluno ? '#fee2e2' : '#ffedd5',
                        color: respAluno ? '#b91c1c' : '#c2410c',
                        padding: '4px 12px',
                        borderRadius: '20px',
                        fontSize: '13px',
                        fontWeight: 'bold'
                      }}
                    >
                      {respAluno ? '❌ Errou' : '⚠️ Em branco'}
                    </span>
                  )
                ) : (
                  <span style={{ backgroundColor: '#fef3c7', color: '#b45309', padding: '4px 12px', borderRadius: '20px', fontSize: '13px', fontWeight: 'bold' }}>
                    {notaDisc != null
                      ? `✏️ Corrigido (${Number(notaDisc) * 100}%)`
                      : '⏳ Aguardando Correção'}
                  </span>
                )}
              </div>

              <div className="quill-content" style={{ fontSize: '16px', marginBottom: '15px' }} dangerouslySetInnerHTML={{ __html: q.enunciado }} />

              {isDiscursiva ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ padding: '12px', backgroundColor: 'white', borderRadius: '6px', border: '1px solid #fde68a' }}>
                    <strong style={{ display: 'block', color: '#92400e', marginBottom: '4px', fontSize: '13px' }}>
                      {modo === 'aluno' ? 'Sua Resposta:' : 'Resposta do Aluno:'}
                    </strong>
                    <p style={{ margin: 0, color: '#1f2937', whiteSpace: 'pre-wrap', fontSize: '15px' }}>{respAluno || 'Nenhuma resposta enviada.'}</p>
                  </div>

                  {q.espelhoResposta && (
                    <div style={{ backgroundColor: '#f0fdf4', padding: '10px 14px', borderRadius: '6px', border: '1px solid #bbf7d0', fontSize: '13px' }}>
                      <strong style={{ color: '#166534', display: 'block', marginBottom: '2px' }}>Espelho de Resposta do Professor:</strong>
                      <span style={{ color: '#15803d' }}>{q.espelhoResposta}</span>
                    </div>
                  )}

                  {modo === 'professor' && setNotasDiscursivas && (
                    <div
                      className={`no-print ${classes.correcao}`}
                      style={{
                        display: 'flex',
                        gap: '15px',
                        marginTop: '8px',
                        backgroundColor: '#fff',
                        padding: '12px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1'
                      }}
                    >
                      <strong style={{ fontSize: '13px', color: '#334155' }}>Avaliação do Professor:</strong>
                      <select
                        value={
                          notasDiscursivas[q.id] ??
                          submissao.notasDiscursivas?.[q.id] ??
                          ''
                        }
                        onChange={(e) => setNotasDiscursivas({ ...notasDiscursivas, [q.id]: Number(e.target.value) })}
                        style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 'bold', color: '#1e293b' }}
                      >
                        <option value="" disabled>
                          ⏳ Aguardando correção
                        </option>
                        <option value={1}>✅ Totalmente Correta (100% dos pontos)</option>
                        <option value={0.75}>🟧 Parcialmente Correta (75% dos pontos)</option>
                        <option value={0.5}>🟨 Parcialmente Correta (50% dos pontos)</option>
                        <option value={0.25}>🟫 Parcialmente Correta (25% dos pontos)</option>
                        <option value={0}>❌ Incorreta (0% dos pontos)</option>
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {Object.entries(q.opcoes || {})
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([letra, texto]) => {
                      const isCorreta = q.respostaCorreta === letra;
                      const isEscolhida = respAluno === letra;

                      let borderColor = '#e5e7eb';
                      let bgColor = '#ffffff';
                      let badge = null;

                      if (isCorreta) {
                        borderColor = '#22c55e';
                        bgColor = '#f0fdf4';
                        badge = (
                          <span
                            className={classes.selo}
                            style={{
                              fontSize: '12px',
                              fontWeight: 'bold',
                              color: '#15803d'
                            }}
                          >
                            ✅ Gabarito
                          </span>
                        );
                      } else if (isEscolhida) {
                        borderColor = '#ef4444';
                        bgColor = '#fef2f2';
                        badge = (
                          <span
                            className={classes.selo}
                            style={{
                              fontSize: '12px',
                              fontWeight: 'bold',
                              color: '#b91c1c'
                            }}
                          >
                            {modo === 'aluno' ? '❌ Sua escolha' : '❌ Resposta do Aluno'}
                          </span>
                        );
                      }

                      return (
                        <div
                          key={letra}
                          className={classes.alternativa}
                          style={{
                            padding: '12px 14px',
                            borderRadius: '6px',
                            border: `1px solid ${borderColor}`,
                            backgroundColor: bgColor,
                            fontSize: '15px'
                          }}
                        >
                          <strong>{letra})</strong>
                          <span className="quill-content opcao-conteudo" dangerouslySetInnerHTML={{ __html: texto }} />
                          {badge}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {modo === 'professor' && onSalvarCorrecao && (
        <div style={{ marginTop: '25px', textAlign: 'right' }} className="no-print">
          <button onClick={onSalvarCorrecao} style={{ padding: '12px 24px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '15px', cursor: 'pointer', boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3)' }}>
            💾 Salvar Alterações de Correção
          </button>
        </div>
      )}
    </div>
  );
}