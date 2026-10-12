import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';

function ResultadosProfessor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [avaliacao, setAvaliacao] = useState(null);
  const [questoes, setQuestoes] = useState([]);
  const [submissoes, setSubmissoes] = useState([]);
  const [carregando, setCarregando] = useState(true);

  const [filtroTurma, setFiltroTurma] = useState('todas');
  const [termoBusca, setTermoBusca] = useState('');
  const [submissaoSelecionada, setSubmissaoSelecionada] = useState(null);

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      if (!user) navigate('/');
      else carregarDados();
    });
    return () => cancelar();
  }, [id, navigate]);

  const carregarDados = async () => {
    try {
      setCarregando(true);

      // 1. Carrega dados da avaliação
      const docRef = doc(db, "avaliacoes", id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setAvaliacao({ id: docSnap.id, ...docSnap.data() });
      }

      // 2. Carrega questões da avaliação
      const qQuestoes = query(collection(db, "questoes"), where("avaliacaoId", "==", id));
      const snapQuestoes = await getDocs(qQuestoes);
      const listaQuestoes = [];
      snapQuestoes.forEach((d) => listaQuestoes.push({ id: d.id, ...d.data() }));
      setQuestoes(listaQuestoes);

      // 3. Carrega submissões (CORRIGIDO: usando qSubmissoes)
      const qSubmissoes = query(collection(db, "submissoes"), where("avaliacaoId", "==", id));
      const snapSubmissoes = await getDocs(qSubmissoes);
      const listaSubmissoes = [];
      
      snapSubmissoes.forEach((d) => {
        const data = d.data();
        const dataMs = data.dataEnvio?.toMillis ? data.dataEnvio.toMillis() : new Date(data.dataEnvio).getTime();
        
        listaSubmissoes.push({
          id: d.id,
          ...data,
          dataEnvioMs: dataMs,
          dataEnvioFormatada: data.dataEnvio?.toDate 
            ? data.dataEnvio.toDate().toLocaleString('pt-BR') 
            : new Date(data.dataEnvio).toLocaleString('pt-BR')
        });
      });

      // Ordena pelas submissões mais recentes
      listaSubmissoes.sort((a, b) => b.dataEnvioMs - a.dataEnvioMs);
      setSubmissoes(listaSubmissoes);

    } catch (err) {
      console.error("Erro ao carregar resultados:", err);
    } finally {
      setCarregando(false);
    }
  };

  const excluirSubmissao = async (submissaoId, nomeAluno) => {
    if (!window.confirm(`Deseja realmente excluir a submissão de "${nomeAluno}"? Isso permitirá que o aluno refaça a prova.`)) return;
    try {
      await deleteDoc(doc(db, "submissoes", submissaoId));
      setSubmissoes(submissoes.filter(s => s.id !== submissaoId));
      if (submissaoSelecionada?.id === submissaoId) setSubmissaoSelecionada(null);
      alert("Submissão excluída com sucesso.");
    } catch (err) {
      console.error(err);
      alert("Erro ao excluir submissão.");
    }
  };

  if (carregando) {
    return <div style={{ textAlign: 'center', marginTop: '80px', fontFamily: 'sans-serif' }}><h2>📊 Carregando relatório de desempenho...</h2></div>;
  }

  if (!avaliacao) {
    return <div style={{ textAlign: 'center', marginTop: '80px', color: 'red', fontFamily: 'sans-serif' }}><h2>Avaliação não encontrada.</h2></div>;
  }

  const listaTurmasDisponiveis = Array.from(new Set(submissoes.map(s => s.turmaNome || 'Geral')));

  const submissoesPorTurma = filtroTurma === 'todas' 
    ? submissoes 
    : submissoes.filter(s => (s.turmaNome || 'Geral') === filtroTurma);

  const submissoesFiltradas = submissoesPorTurma.filter(s => 
    s.alunoNome?.toLowerCase().includes(termoBusca.toLowerCase())
  );

  const totalAlunos = submissoesPorTurma.length;
  const notas = submissoesPorTurma.map(s => Number(s.nota || 0));
  const mediaTurma = totalAlunos > 0 ? (notas.reduce((a, b) => a + b, 0) / totalAlunos).toFixed(1) : '0.0';
  const maiorNota = totalAlunos > 0 ? Math.max(...notas).toFixed(1) : '0.0';
  const menorNota = totalAlunos > 0 ? Math.min(...notas).toFixed(1) : '0.0';
  const totalInfracoesTurma = submissoesPorTurma.reduce((acc, s) => acc + (s.relatorioAntiCola?.totalInfracoes || 0), 0);

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', padding: '20px', fontFamily: 'sans-serif' }}>
      
      <style>{`
        * { box-sizing: border-box; }
        .quill-content { overflow-wrap: break-word; word-break: break-word; max-width: 100%; overflow-x: hidden; color: #333; }
        .quill-content img { max-width: 100%; height: auto; display: block; margin-top: 8px; border-radius: 4px; }
        
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; padding: 0 !important; overflow: visible !important; }
          .conteudo-principal-professor { display: ${submissaoSelecionada ? 'none !important' : 'block'}; }
          .modal-overlay { position: static !important; background: none !important; padding: 0 !important; margin: 0 !important; overflow: visible !important; height: auto !important; max-height: none !important; width: 100% !important; }
          .modal-container { position: static !important; width: 100% !important; max-width: 100% !important; max-height: none !important; height: auto !important; overflow: visible !important; box-shadow: none !important; padding: 0 !important; border: none !important; }
          tr { page-break-inside: avoid; }
          .questao-card { page-break-inside: avoid; margin-bottom: 15px; }
        }
      `}</style>

      {/* CONTEÚDO PRINCIPAL */}
      <div className="conteudo-principal-professor">
        {/* CABEÇALHO */}
        <div className="no-print" style={{ maxWidth: '1200px', margin: '0 auto 20px auto', backgroundColor: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#4f46e5', textTransform: 'uppercase' }}>Relatório de Desempenho</span>
            <h1 style={{ margin: '4px 0 0 0', color: '#1e293b', fontSize: '22px' }}>{avaliacao.nome}</h1>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={() => navigate('/banco')} style={{ padding: '10px 18px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
              ⬅ Banco de Questões
            </button>
            <button onClick={() => window.print()} style={{ padding: '10px 18px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
              🖨️ Imprimir Resumo
            </button>
          </div>
        </div>

        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

          {/* FILTRO DE TURMAS */}
          <div className="no-print" style={{ backgroundColor: 'white', padding: '15px 20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 'bold', color: '#334155', fontSize: '14px' }}>🏫 Filtrar por Turma:</span>
            <select 
              value={filtroTurma} 
              onChange={(e) => setFiltroTurma(e.target.value)}
              style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', fontWeight: 'bold', color: '#1e293b', backgroundColor: '#f8fafc' }}
            >
              <option value="todas">🌐 Todas as Turmas ({submissoes.length} submissões)</option>
              {listaTurmasDisponiveis.map(t => (
                <option key={t} value={t}>Turma: {t}</option>
              ))}
            </select>
          </div>

          {/* MÉTRICAS */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '15px', marginBottom: '25px' }}>
            <div style={{ backgroundColor: 'white', borderLeft: '5px solid #3b82f6', padding: '18px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 'bold' }}>Média {filtroTurma === 'todas' ? 'Geral' : 'da Turma'}</span>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#1e3a8a', marginTop: '4px' }}>{mediaTurma} <span style={{ fontSize: '14px', color: '#64748b', fontWeight: 'normal' }}>/ 10</span></div>
            </div>

            <div style={{ backgroundColor: 'white', borderLeft: '5px solid #10b981', padding: '18px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 'bold' }}>Maior Nota</span>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#065f46', marginTop: '4px' }}>{maiorNota}</div>
            </div>

            <div style={{ backgroundColor: 'white', borderLeft: '5px solid #f59e0b', padding: '18px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 'bold' }}>Menor Nota</span>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#92400e', marginTop: '4px' }}>{menorNota}</div>
            </div>

            <div style={{ backgroundColor: 'white', borderLeft: '5px solid #8b5cf6', padding: '18px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 'bold' }}>Provas Enviadas</span>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#5b21b6', marginTop: '4px' }}>{totalAlunos}</div>
            </div>

            <div style={{ backgroundColor: 'white', borderLeft: '5px solid #ef4444', padding: '18px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
              <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 'bold' }}>Alertas Anti-Cola</span>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#991b1b', marginTop: '4px' }}>{totalInfracoesTurma}</div>
            </div>
          </div>

          {/* DIAGNÓSTICO POR QUESTÃO */}
          {questoes.length > 0 && totalAlunos > 0 && (
            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)', marginBottom: '25px' }}>
              <h3 style={{ margin: '0 0 15px 0', color: '#1e293b', fontSize: '16px' }}>🎯 Diagnóstico de Acertos por Questão ({filtroTurma === 'todas' ? 'Todas as turmas' : `Turma: ${filtroTurma}`})</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '10px' }}>
                {questoes.map((q, idx) => {
                  const acertosQ = submissoesPorTurma.filter(s => s.respostas?.[q.id] === q.respostaCorreta).length;
                  const pctAcerto = Math.round((acertosQ / totalAlunos) * 100);
                  const corBarra = pctAcerto >= 70 ? '#10b981' : pctAcerto >= 50 ? '#f59e0b' : '#ef4444';

                  return (
                    <div key={q.id} style={{ border: '1px solid #e2e8f0', padding: '10px', borderRadius: '8px', textAlign: 'center', backgroundColor: '#f8fafc' }}>
                      <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#475569' }}>Q{idx + 1}</span>
                      <div style={{ fontSize: '18px', fontWeight: 'bold', color: corBarra, margin: '4px 0' }}>{pctAcerto}%</div>
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>{acertosQ}/{totalAlunos} acertos</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TABELA DE SUBMISSÕES */}
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ margin: 0, color: '#1e293b', fontSize: '18px' }}>📋 Alunos e Submissões ({submissoesFiltradas.length})</h3>
              <input 
                type="text" 
                placeholder="🔍 Buscar aluno por nome..." 
                value={termoBusca} 
                onChange={(e) => setTermoBusca(e.target.value)} 
                style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', width: '280px', fontSize: '14px' }}
              />
            </div>

            {submissoesFiltradas.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#94a3b8', margin: '40px 0' }}>
                {totalAlunos === 0 ? 'Nenhum aluno desta turma respondeu a esta avaliação ainda.' : 'Nenhum aluno encontrado na busca.'}
              </p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
                      <th style={{ padding: '12px', color: '#475569' }}>Aluno</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Turma</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Data de Envio</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Acertos</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Nota</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Alertas Anti-Cola</th>
                      <th style={{ padding: '12px', color: '#475569', textAlign: 'right' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissoesFiltradas.map((s) => {
                      const infracoes = s.relatorioAntiCola?.totalInfracoes || 0;
                      return (
                        <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '12px', fontWeight: 'bold', color: '#1e293b' }}>{s.alunoNome || 'Não identificado'}</td>
                          <td style={{ padding: '12px' }}>
                            <span style={{ padding: '4px 10px', borderRadius: '6px', fontWeight: 'bold', fontSize: '12px', backgroundColor: '#eef2ff', color: '#4338ca' }}>
                              {s.turmaNome || 'Geral'}
                            </span>
                          </td>
                          <td style={{ padding: '12px', color: '#64748b' }}>{s.dataEnvioFormatada}</td>
                          <td style={{ padding: '12px', fontWeight: 'bold', color: '#334155' }}>{s.acertos} / {s.totalQuestoes || questoes.length}</td>
                          <td style={{ padding: '12px' }}>
                            <span style={{ padding: '4px 10px', borderRadius: '6px', fontWeight: 'bold', fontSize: '13px', backgroundColor: s.nota >= 7 ? '#dcfce7' : s.nota >= 5 ? '#fef3c7' : '#fee2e2', color: s.nota >= 7 ? '#15803d' : s.nota >= 5 ? '#b45309' : '#b91c1c' }}>
                              {Number(s.nota || 0).toFixed(1)}
                            </span>
                          </td>
                          <td style={{ padding: '12px' }}>
                            {infracoes > 0 ? (
                              <span style={{ padding: '4px 10px', borderRadius: '6px', fontWeight: 'bold', fontSize: '12px', backgroundColor: '#fef2f2', color: '#991b1b', border: '1px solid #fca5a5' }}>
                                ⚠️ {infracoes} alerta(s)
                              </span>
                            ) : (
                              <span style={{ color: '#10b981', fontWeight: 'bold', fontSize: '12px' }}>✅ Limpo</span>
                            )}
                          </td>
                          <td style={{ padding: '12px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                              <button 
                                onClick={() => setSubmissaoSelecionada(s)} 
                                style={{ padding: '6px 12px', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}
                              >
                                🔍 Detalhes
                              </button>
                              <button 
                                onClick={() => excluirSubmissao(s.id, s.alunoNome)} 
                                style={{ padding: '6px 12px', backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}
                              >
                                🗑️
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* MODAL AUDITORIA */}
      {submissaoSelecionada && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px' }}>
          <div className="modal-container" style={{ backgroundColor: 'white', borderRadius: '12px', width: '900px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '30px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #f1f5f9', paddingBottom: '15px', marginBottom: '20px' }}>
              <div>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#4f46e5' }}>Relatório Individual do Aluno</span>
                <h2 style={{ margin: '4px 0 0 0', color: '#1e293b' }}>{submissaoSelecionada.alunoNome}</h2>
                <span style={{ fontSize: '13px', color: '#64748b' }}>Turma: {submissaoSelecionada.turmaNome || 'Geral'} • Enviado em: {submissaoSelecionada.dataEnvioFormatada}</span>
              </div>
              <div style={{ display: 'flex', gap: '10px' }} className="no-print">
                <button onClick={() => window.print()} style={{ padding: '8px 14px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                  🖨️ Imprimir Relatório
                </button>
                <button onClick={() => setSubmissaoSelecionada(null)} style={{ padding: '8px 14px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                  ✖ Fechar
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '25px' }}>
              <div style={{ backgroundColor: '#f0fdf4', padding: '12px', borderRadius: '8px', border: '1px solid #bbf7d0', textAlign: 'center' }}>
                <span style={{ fontSize: '12px', color: '#166534', fontWeight: 'bold' }}>Nota Final</span>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#15803d' }}>{Number(submissaoSelecionada.nota || 0).toFixed(1)} / 10</div>
              </div>
              <div style={{ backgroundColor: '#eff6ff', padding: '12px', borderRadius: '8px', border: '1px solid #bfdbfe', textAlign: 'center' }}>
                <span style={{ fontSize: '12px', color: '#1e40af', fontWeight: 'bold' }}>Acertos</span>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1d4ed8' }}>{submissaoSelecionada.acertos} / {questoes.length}</div>
              </div>
              <div style={{ backgroundColor: '#fef2f2', padding: '12px', borderRadius: '8px', border: '1px solid #fecaca', textAlign: 'center' }}>
                <span style={{ fontSize: '12px', color: '#991b1b', fontWeight: 'bold' }}>Alertas Anti-Cola</span>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#b91c1c' }}>{submissaoSelecionada.relatorioAntiCola?.totalInfracoes || 0}</div>
              </div>
            </div>

            {/* TABELA DE DESEMPENHO RÁPIDO */}
            <h3 style={{ color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', fontSize: '16px', marginBottom: '12px' }}>
              📊 Tabela de Desempenho Rápido
            </h3>
            <div style={{ overflowX: 'auto', marginBottom: '25px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
                    <th style={{ padding: '8px', color: '#475569' }}>Questão</th>
                    <th style={{ padding: '8px', color: '#475569' }}>Resposta do Aluno</th>
                    <th style={{ padding: '8px', color: '#475569' }}>Gabarito</th>
                    <th style={{ padding: '8px', color: '#475569' }}>Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {questoes.map((q, idx) => {
                    const resp = submissaoSelecionada.respostas?.[q.id];
                    const acertou = resp === q.respostaCorreta;
                    return (
                      <tr key={q.id} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: acertou ? '#f0fdf4' : (resp ? '#fef2f2' : '#fff7ed') }}>
                        <td style={{ padding: '8px', fontWeight: 'bold' }}>Questão {idx + 1}</td>
                        <td style={{ padding: '8px', fontWeight: 'bold', color: resp ? '#1e293b' : '#9ca3af' }}>{resp || 'Sem resposta'}</td>
                        <td style={{ padding: '8px', fontWeight: 'bold', color: '#15803d' }}>{q.respostaCorreta}</td>
                        <td style={{ padding: '8px', fontWeight: 'bold', color: acertou ? '#15803d' : (resp ? '#b91c1c' : '#c2410c') }}>
                          {acertou ? '✅ Acertou' : (resp ? '❌ Errou' : '⚠️ Em branco')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* LOGS ANTI-COLA */}
            <h3 style={{ color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', fontSize: '16px', marginBottom: '12px' }}>
              🛡️ Logs de Segurança (Anti-Cola)
            </h3>
            {(!submissaoSelecionada.relatorioAntiCola?.eventos || submissaoSelecionada.relatorioAntiCola.eventos.length === 0) ? (
              <p style={{ color: '#166534', backgroundColor: '#f0fdf4', padding: '10px', borderRadius: '6px', fontSize: '13px', marginBottom: '25px' }}>
                ✅ Nenhuma ocorrência registrada. O aluno permaneceu em tela cheia e com foco.
              </p>
            ) : (
              <div style={{ overflowX: 'auto', marginBottom: '25px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#fef2f2', borderBottom: '2px solid #fecaca' }}>
                      <th style={{ padding: '8px', color: '#991b1b' }}>#</th>
                      <th style={{ padding: '8px', color: '#991b1b' }}>Horário</th>
                      <th style={{ padding: '8px', color: '#991b1b' }}>Evento</th>
                      <th style={{ padding: '8px', color: '#991b1b' }}>Detalhes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissaoSelecionada.relatorioAntiCola.eventos.map((ev, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #fee2e2', backgroundColor: '#fff5f5' }}>
                        <td style={{ padding: '8px', fontWeight: 'bold', color: '#b91c1c' }}>#{ev.alertaNumero || i + 1}</td>
                        <td style={{ padding: '8px', color: '#334155' }}>{ev.horario}</td>
                        <td style={{ padding: '8px', fontWeight: 'bold', color: '#991b1b' }}>{ev.tipo}</td>
                        <td style={{ padding: '8px', color: '#475569' }}>{ev.descricao}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* CORREÇÃO DETALHADA */}
            <h3 style={{ color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', fontSize: '16px', marginBottom: '15px' }}>
              📝 Correção Questão por Questão
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              {questoes.map((q, idx) => {
                const respAluno = submissaoSelecionada.respostas?.[q.id];
                const acertou = respAluno === q.respostaCorreta;

                return (
                  <div key={q.id} className="questao-card" style={{ border: '1px solid', borderColor: acertou ? '#86efac' : '#fca5a5', borderRadius: '8px', padding: '15px', backgroundColor: acertou ? '#f0fdf4' : '#fef2f2' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <strong style={{ fontSize: '14px', color: '#1e293b' }}>Questão {idx + 1}</strong>
                      <span style={{ fontSize: '12px', fontWeight: 'bold', color: acertou ? '#15803d' : '#b91c1c' }}>
                        {acertou ? '✅ Correto' : '❌ Incorreto'}
                      </span>
                    </div>

                    <div className="quill-content" style={{ fontSize: '14px', marginBottom: '10px' }} dangerouslySetInnerHTML={{ __html: q.enunciado }} />

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px', fontSize: '13px' }}>
                      {Object.entries(q.opcoes).map(([letra, texto]) => {
                        const isGabarito = q.respostaCorreta === letra;
                        const isMarcarAluno = respAluno === letra;

                        let bg = '#fff';
                        let border = '#cbd5e1';
                        let label = '';

                        if (isGabarito) { bg = '#dcfce7'; border = '#22c55e'; label = ' (Gabarito)'; }
                        if (isMarcarAluno && !isGabarito) { bg = '#fee2e2'; border = '#ef4444'; label = ' (Resposta do Aluno)'; }
                        if (isMarcarAluno && isGabarito) { label = ' (Resposta do Aluno - Correta)'; }

                        return (
                          <div key={letra} style={{ padding: '8px 12px', borderRadius: '6px', border: `1px solid ${border}`, backgroundColor: bg, fontWeight: (isGabarito || isMarcarAluno) ? 'bold' : 'normal' }}>
                            <strong>{letra})</strong> {texto} <span style={{ fontSize: '11px', color: isGabarito ? '#15803d' : '#b91c1c' }}>{label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default ResultadosProfessor;