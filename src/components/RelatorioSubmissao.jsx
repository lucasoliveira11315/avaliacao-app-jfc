import React from 'react';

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

  questoes.forEach((q) => {
    const resp = submissao.respostas?.[q.id];
    if (q.tipo === 'discursiva') {
      const notaDisc = modo === 'professor' 
        ? (notasDiscursivas[q.id] !== undefined ? notasDiscursivas[q.id] : submissao.notasDiscursivas?.[q.id])
        : submissao.notasDiscursivas?.[q.id];
      if (notaDisc === 1) acertosCalculados++;
      else if (notaDisc === 0) errosCalculados++;
    } else {
      if (resp === q.respostaCorreta) {
        acertosCalculados++;
      } else if (resp) {
        errosCalculados++;
      }
    }
  });

  const acertosCount = submissao.acertos !== undefined ? submissao.acertos : acertosCalculados;
  const errosCount = total - acertosCount;
  const notaAtual = Number(submissao.nota || 0).toFixed(1);
  const percentual = total > 0 ? Math.round((Number(submissao.nota || 0) / 10) * 100) : 0;
  const eventosAntiCola = submissao.relatorioAntiCola?.eventos || [];
  const totalInfracoes = submissao.relatorioAntiCola?.totalInfracoes || eventosAntiCola.length || 0;

  return (
    <div className="relatorio-submissao-container" style={{ width: '100%', fontFamily: 'sans-serif' }}>
      <style>{`
        .quill-content { overflow-wrap: break-word; word-break: break-word; max-width: 100%; color: #333; }
        .quill-content img { max-width: 100%; height: auto; display: block; margin-top: 8px; border-radius: 4px; }
      `}</style>

      {/* BANNER EXCLUSIVO DO ALUNO */}
      {modo === 'aluno' && (
        <div style={{ textAlign: 'center', marginBottom: '25px' }}>
          <h1 style={{ color: '#10b981', margin: '0 0 8px 0', fontSize: '26px' }}>🎉 Prova Enviada com Sucesso!</h1>
          <p style={{ color: '#64748b', margin: 0, fontSize: '15px' }}>Confira abaixo seu resumo de desempenho, relatório e gabarito.</p>
        </div>
      )}

      {/* CABEÇALHO EXCLUSIVO DO PROFESSOR */}
      {modo === 'professor' && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #f1f5f9', paddingBottom: '15px', marginBottom: '20px' }}>
          <div>
            <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#4f46e5', textTransform: 'uppercase' }}>Relatório Individual do Aluno</span>
            <h2 style={{ margin: '4px 0 0 0', color: '#1e293b', fontSize: '22px' }}>{submissao.alunoNome || 'Aluno Não Identificado'}</h2>
            <span style={{ fontSize: '13px', color: '#64748b' }}>
              Turma: {submissao.turmaNome || 'Geral'} • Enviado em: {submissao.dataEnvioFormatada || 'Data não registrada'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }} className="no-print">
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px', marginBottom: '25px' }}>
        <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', padding: '14px', borderRadius: '8px', textAlign: 'center' }}>
          <span style={{ fontSize: '12px', color: '#166534', fontWeight: 'bold' }}>Nota Final</span>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#15803d', marginTop: '4px' }}>{notaAtual} <span style={{ fontSize: '13px', color: '#166534', fontWeight: 'normal' }}>/ 10</span></div>
        </div>

        <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '14px', borderRadius: '8px', textAlign: 'center' }}>
          <span style={{ fontSize: '12px', color: '#1e40af', fontWeight: 'bold' }}>Acertos</span>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1d4ed8', marginTop: '4px' }}>{acertosCount} <span style={{ fontSize: '13px', color: '#1e40af', fontWeight: 'normal' }}>de {total}</span></div>
        </div>

        <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', padding: '14px', borderRadius: '8px', textAlign: 'center' }}>
          <span style={{ fontSize: '12px', color: '#991b1b', fontWeight: 'bold' }}>Erros</span>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#b91c1c', marginTop: '4px' }}>{errosCount}</div>
        </div>

        <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', padding: '14px', borderRadius: '8px', textAlign: 'center' }}>
          <span style={{ fontSize: '12px', color: '#475569', fontWeight: 'bold' }}>Rendimento</span>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#334155', marginTop: '4px' }}>{percentual}%</div>
        </div>

        <div style={{ backgroundColor: '#fff5f5', border: '1px solid #fee2e2', padding: '14px', borderRadius: '8px', textAlign: 'center' }}>
          <span style={{ fontSize: '12px', color: '#991b1b', fontWeight: 'bold' }}>Alertas Anti-Cola</span>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#b91c1c', marginTop: '4px' }}>{totalInfracoes}</div>
        </div>
      </div>

      {/* TABELA DE DESEMPENHO RÁPIDO */}
      <h3 style={{ color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', fontSize: '16px', marginBottom: '12px', textAlign: 'left' }}>
        📊 Tabela de Desempenho Rápido
      </h3>
      <div style={{ overflowX: 'auto', marginBottom: '25px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
              <th style={{ padding: '8px 12px', color: '#475569' }}>Questão</th>
              <th style={{ padding: '8px 12px', color: '#475569' }}>Tipo</th>
              <th style={{ padding: '8px 12px', color: '#475569' }}>{modo === 'aluno' ? 'Sua Resposta' : 'Resposta do Aluno'}</th>
              <th style={{ padding: '8px 12px', color: '#475569' }}>Gabarito / Esperado</th>
              <th style={{ padding: '8px 12px', color: '#475569' }}>Resultado</th>
            </tr>
          </thead>
          <tbody>
            {questoes.map((q, idx) => {
              const resp = submissao.respostas?.[q.id];
              const isDiscursiva = q.tipo === 'discursiva';
              const acertou = !isDiscursiva && resp === q.respostaCorreta;
              const notaDisc = modo === 'professor' ? notasDiscursivas[q.id] : submissao.notasDiscursivas?.[q.id];

              let resultadoTexto = '';
              let resultadoCor = '#334155';

              if (isDiscursiva) {
                if (notaDisc === undefined) {
                  resultadoTexto = '⏳ Pendente';
                  resultadoCor = '#b45309';
                } else {
                  resultadoTexto = `✏️ ${notaDisc * 100}% dos pontos`;
                  resultadoCor = notaDisc > 0 ? '#15803d' : '#b91c1c';
                }
              } else {
                resultadoTexto = acertou ? '✅ Acertou' : (resp ? '❌ Errou' : '⚠️ Em branco');
                resultadoCor = acertou ? '#15803d' : (resp ? '#b91c1c' : '#c2410c');
              }

              return (
                <tr key={q.id} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: isDiscursiva ? '#fefce8' : (acertou ? '#f0fdf4' : (resp ? '#fef2f2' : '#fff7ed')) }}>
                  <td style={{ padding: '8px 12px', fontWeight: 'bold' }}>Questão {idx + 1}</td>
                  <td style={{ padding: '8px 12px', fontWeight: 'bold', color: isDiscursiva ? '#b45309' : '#4338ca' }}>
                    {isDiscursiva ? '✏️ Subjetiva' : '🔘 Objetiva'}
                  </td>
                  <td style={{ padding: '8px 12px', fontWeight: 'bold', color: resp ? '#1e293b' : '#9ca3af', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {resp || 'Sem resposta'}
                  </td>
                  <td style={{ padding: '8px 12px', fontWeight: 'bold', color: '#15803d', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {isDiscursiva ? (q.espelhoResposta || 'Correção do Professor') : q.respostaCorreta}
                  </td>
                  <td style={{ padding: '8px 12px', fontWeight: 'bold', color: resultadoCor }}>
                    {resultadoTexto}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* RELATÓRIO ANTI-COLA (MONITORAMENTO) */}
      {eventosAntiCola.length > 0 && (
        <div style={{ marginBottom: '25px', textAlign: 'left' }}>
          <h3 style={{ color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', fontSize: '16px', marginBottom: '12px' }}>
            🛡️ Relatório de Monitoramento (Anti-Cola)
          </h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#fef2f2', color: '#991b1b', borderBottom: '2px solid #fecaca' }}>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Alerta #</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Horário</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Tipo de Infração</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left' }}>Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {eventosAntiCola.map((e, idx) => (
                  <tr key={e.id || idx} style={{ borderBottom: '1px solid #fee2e2' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 'bold', color: '#991b1b' }}>#{idx + 1}</td>
                    <td style={{ padding: '8px 12px', color: '#475569' }}>{e.horario}</td>
                    <td style={{ padding: '8px 12px', fontWeight: 'bold', color: '#b91c1c' }}>{e.tipo}</td>
                    <td style={{ padding: '8px 12px', color: '#334155' }}>{e.detalhes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CORREÇÃO E AVALIAÇÃO INDIVIDUAL DAS QUESTÕES */}
      <div style={{ textAlign: 'left' }}>
        <h3 style={{ color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', fontSize: '16px', marginBottom: '15px' }}>
          📝 Correção e Respostas Registradas
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {questoes.map((q, idx) => {
            const respAluno = submissao.respostas?.[q.id];
            const isDiscursiva = q.tipo === 'discursiva';
            const acertouObjetiva = !isDiscursiva && respAluno === q.respostaCorreta;

            return (
              <div key={q.id} style={{ border: '1px solid', borderColor: isDiscursiva ? '#fcd34d' : (acertouObjetiva ? '#86efac' : '#fca5a5'), borderRadius: '8px', padding: '16px', backgroundColor: isDiscursiva ? '#fefce8' : (acertouObjetiva ? '#f0fdf4' : '#fef2f2') }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <strong style={{ fontSize: '15px', color: '#1e293b' }}>
                    Questão {idx + 1} ({isDiscursiva ? 'Subjetiva' : 'Múltipla Escolha'})
                  </strong>
                  {!isDiscursiva && (
                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: acertouObjetiva ? '#15803d' : '#b91c1c' }}>
                      {acertouObjetiva ? '✅ Correto' : '❌ Incorreto'}
                    </span>
                  )}
                </div>

                <div className="quill-content" style={{ fontSize: '14px', marginBottom: '12px' }} dangerouslySetInnerHTML={{ __html: q.enunciado }} />

                {isDiscursiva ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ backgroundColor: 'white', padding: '12px', borderRadius: '6px', border: '1px solid #fde68a' }}>
                      <strong style={{ color: '#92400e', fontSize: '13px', display: 'block', marginBottom: '4px' }}>
                        {modo === 'aluno' ? 'Sua Resposta:' : 'Resposta do Aluno:'}
                      </strong>
                      <p style={{ margin: 0, color: '#1e293b', whiteSpace: 'pre-wrap', fontSize: '14px' }}>{respAluno || 'Nenhuma resposta informada.'}</p>
                    </div>

                    {q.espelhoResposta && (
                      <div style={{ backgroundColor: '#f0fdf4', padding: '10px', borderRadius: '6px', border: '1px solid #bbf7d0', fontSize: '13px' }}>
                        <strong style={{ color: '#166534', display: 'block', marginBottom: '2px' }}>Espelho de Resposta do Professor:</strong>
                        <span style={{ color: '#15803d' }}>{q.espelhoResposta}</span>
                      </div>
                    )}

                    {modo === 'professor' && setNotasDiscursivas && (
                      <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '15px', marginTop: '5px', backgroundColor: '#fff', padding: '10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        <strong style={{ fontSize: '13px', color: '#334155' }}>Avaliação do Professor:</strong>
                        <select 
                          value={notasDiscursivas[q.id] !== undefined ? notasDiscursivas[q.id] : (submissao.notasDiscursivas?.[q.id] || 0)}
                          onChange={(e) => setNotasDiscursivas({ ...notasDiscursivas, [q.id]: Number(e.target.value) })}
                          style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 'bold', fontSize: '13px', color: '#1e293b' }}
                        >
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
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px', fontSize: '13px' }}>
                    {Object.entries(q.opcoes || {}).map(([letra, texto]) => {
                      const isGabarito = q.respostaCorreta === letra;
                      const isMarcarAluno = respAluno === letra;

                      let bg = '#fff';
                      let border = '#cbd5e1';
                      let label = '';

                      if (isGabarito) { bg = '#dcfce7'; border = '#22c55e'; label = ' (Gabarito)'; }
                      if (isMarcarAluno && !isGabarito) { bg = '#fee2e2'; border = '#ef4444'; label = modo === 'aluno' ? ' (Sua Resposta)' : ' (Resposta do Aluno)'; }
                      if (isMarcarAluno && isGabarito) { label = modo === 'aluno' ? ' (Sua Resposta - Correta)' : ' (Resposta do Aluno - Correta)'; }

                      return (
                        <div key={letra} style={{ padding: '8px 12px', borderRadius: '6px', border: `1px solid ${border}`, backgroundColor: bg, fontWeight: (isGabarito || isMarcarAluno) ? 'bold' : 'normal' }}>
                          <strong>{letra})</strong> {texto} <span style={{ fontSize: '11px', color: isGabarito ? '#15803d' : '#b91c1c' }}>{label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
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