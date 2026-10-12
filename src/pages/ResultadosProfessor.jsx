import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, deleteDoc, updateDoc } from 'firebase/firestore';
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

  const [notasDiscursivas, setNotasDiscursivas] = useState({});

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

      const docRef = doc(db, "avaliacoes", id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setAvaliacao({ id: docSnap.id, ...docSnap.data() });
      }

      const qQuestoes = query(collection(db, "questoes"), where("avaliacaoId", "==", id));
      const snapQuestoes = await getDocs(qQuestoes);
      const listaQuestoes = [];
      snapQuestoes.forEach((d) => listaQuestoes.push({ id: d.id, ...d.data() }));
      setQuestoes(listaQuestoes);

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

      listaSubmissoes.sort((a, b) => b.dataEnvioMs - a.dataEnvioMs);
      setSubmissoes(listaSubmissoes);

    } catch (err) {
      console.error("Erro ao carregar resultados:", err);
    } finally {
      setCarregando(false);
    }
  };

  // EXPORTAÇÃO CSV DA TURMA/GERAL (APENAS RESULTADO ACERTOU/ERROU POR QUESTÃO)
  const exportarCSVTurma = () => {
    if (submissoesFiltradas.length === 0) {
      alert("Nenhuma submissão disponível para exportar.");
      return;
    }

    const cabecalhosFixos = [
      "Aluno",
      "Turma",
      "Data de Envio",
      "Status de Correção",
      "Nota",
      "Acertos",
      "Total de Questões",
      "Rendimento (%)",
      "Alertas Anti-Cola"
    ];

    const cabecalhosQuestoes = [];
    questoes.forEach((q, idx) => {
      const tipoRotulo = q.tipo === 'discursiva' ? 'Subjetiva' : 'Objetiva';
      cabecalhosQuestoes.push(`Q${idx + 1} (${tipoRotulo})`);
    });

    const cabecalhoCompleto = [...cabecalhosFixos, ...cabecalhosQuestoes].join(';');

    const linhas = submissoesFiltradas.map((s) => {
      const total = questoes.length;
      let acertosCalculados = 0;

      questoes.forEach((q) => {
        const resp = s.respostas?.[q.id];
        if (q.tipo === 'discursiva') {
          const notaDisc = s.notasDiscursivas?.[q.id];
          if (notaDisc === 1) acertosCalculados++;
        } else if (resp === q.respostaCorreta) {
          acertosCalculados++;
        }
      });

      const notaFormatted = Number(s.nota || 0).toFixed(1).replace('.', ',');
      const rendimento = total > 0 ? `${Math.round((Number(s.nota || 0) / 10) * 100)}%` : '0%';
      const statusText = s.statusCorrecao === 'pendente' ? 'Pendente (Discursiva)' : 'Corrigido';
      const infracoes = s.relatorioAntiCola?.totalInfracoes || 0;
      const acertosFinais = s.acertos !== undefined ? s.acertos : acertosCalculados;

      const dadosFixos = [
        `"${(s.alunoNome || 'Não identificado').replace(/"/g, '""')}"`,
        `"${(s.turmaNome || 'Geral').replace(/"/g, '""')}"`,
        `"${s.dataEnvioFormatada}"`,
        `"${statusText}"`,
        `"${notaFormatted}"`,
        acertosFinais,
        total,
        `"${rendimento}"`,
        infracoes
      ];

      const dadosQuestoes = [];
      questoes.forEach((q) => {
        const resp = s.respostas?.[q.id];
        if (q.tipo === 'discursiva') {
          const notaDisc = s.notasDiscursivas?.[q.id];
          let resText = 'Pendente';
          if (notaDisc !== undefined) {
            resText = `${notaDisc * 100}% da Nota`;
          }
          dadosQuestoes.push(`"${resText}"`);
        } else {
          const acertou = resp === q.respostaCorreta;
          const resText = acertou ? 'Acertou' : (resp ? 'Errou' : 'Em branco');
          dadosQuestoes.push(`"${resText}"`);
        }
      });

      return [...dadosFixos, ...dadosQuestoes].join(';');
    });

    const conteudoCSV = "\uFEFF" + [cabecalhoCompleto, ...linhas].join('\n');
    const blob = new Blob([conteudoCSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    const nomeLimpo = (avaliacao?.nome || 'Avaliacao').replace(/[^a-zA-Z0-9_]/g, '_');
    const turmaRotulo = filtroTurma === 'todas' ? 'Todas_Turmas' : `Turma_${filtroTurma.replace(/[^a-zA-Z0-9_]/g, '_')}`;
    link.setAttribute('download', `Resultados_${nomeLimpo}_${turmaRotulo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // EXPORTAÇÃO CSV INDIVIDUAL SIMPLIFICADA (SEM ENUNCIADO E SEM ALTERNATIVAS)
  const exportarCSVIndividual = (submissao) => {
    if (!submissao) return;

    const total = questoes.length;
    let acertosCalculados = 0;
    questoes.forEach((q) => {
      const resp = submissao.respostas?.[q.id];
      if (q.tipo === 'discursiva') {
        const notaDisc = notasDiscursivas[q.id] !== undefined ? notasDiscursivas[q.id] : submissao.notasDiscursivas?.[q.id];
        if (notaDisc === 1) acertosCalculados++;
      } else if (resp === q.respostaCorreta) {
        acertosCalculados++;
      }
    });

    const notaFormatted = Number(submissao.nota || 0).toFixed(1).replace('.', ',');
    const rendimento = total > 0 ? `${Math.round((Number(submissao.nota || 0) / 10) * 100)}%` : '0%';
    const infracoes = submissao.relatorioAntiCola?.totalInfracoes || 0;

    const linhas = [];

    // Dados gerais do Aluno
    linhas.push("--- DADOS DO ALUNO E AVALIAÇÃO ---");
    linhas.push(`Avaliação;"${(avaliacao?.nome || '').replace(/"/g, '""')}"`);
    linhas.push(`Aluno;"${(submissao.alunoNome || '').replace(/"/g, '""')}"`);
    linhas.push(`Turma;"${(submissao.turmaNome || 'Geral').replace(/"/g, '""')}"`);
    linhas.push(`Data de Envio;"${submissao.dataEnvioFormatada}"`);
    linhas.push(`Status;"${submissao.statusCorrecao === 'pendente' ? 'Pendente (Discursiva)' : 'Corrigido'}"`);
    linhas.push(`Nota Final;"${notaFormatted}"`);
    linhas.push(`Acertos;${acertosCalculados}`);
    linhas.push(`Total de Questões;${total}`);
    linhas.push(`Rendimento;"${rendimento}"`);
    linhas.push(`Alertas Anti-Cola;${infracoes}`);
    linhas.push("");

    // Tabela simplificada de Questões
    linhas.push("--- RESUMO DAS QUESTÕES ---");
    linhas.push("Número;Tipo;Resposta do Aluno;Gabarito / Espelho;Resultado / Avaliação");

    questoes.forEach((q, idx) => {
      const resp = submissao.respostas?.[q.id] || 'Sem resposta';
      const isDiscursiva = q.tipo === 'discursiva';

      let gabaritoOuEspelho = isDiscursiva ? (q.espelhoResposta || 'Correção manual') : q.respostaCorreta;
      let resultadoText = '';

      if (isDiscursiva) {
        const notaDisc = notasDiscursivas[q.id] !== undefined ? notasDiscursivas[q.id] : submissao.notasDiscursivas?.[q.id];
        if (notaDisc === undefined) {
          resultadoText = 'Pendente';
        } else {
          resultadoText = `${notaDisc * 100}% dos pontos`;
        }
      } else {
        const acertou = resp === q.respostaCorreta;
        resultadoText = acertou ? 'Acertou' : (resp !== 'Sem resposta' ? 'Errou' : 'Em branco');
      }

      linhas.push([
        `Questão ${idx + 1}`,
        `"${isDiscursiva ? 'Subjetiva' : 'Objetiva'}"`,
        `"${resp.replace(/"/g, '""')}"`,
        `"${gabaritoOuEspelho.replace(/"/g, '""')}"`,
        `"${resultadoText}"`
      ].join(';'));
    });

    const conteudoCSV = "\uFEFF" + linhas.join('\n');
    const blob = new Blob([conteudoCSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    const nomeAlunoLimpo = (submissao.alunoNome || 'Aluno').replace(/[^a-zA-Z0-9_]/g, '_');
    const nomeProvaLimpo = (avaliacao?.nome || 'Prova').replace(/[^a-zA-Z0-9_]/g, '_');
    link.setAttribute('download', `Relatorio_Individual_${nomeAlunoLimpo}_${nomeProvaLimpo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const abrirModalAuditoria = (submissao) => {
    setSubmissaoSelecionada(submissao);
    const notasSalvas = submissao.notasDiscursivas || {};
    setNotasDiscursivas(notasSalvas);
  };

  const salvarCorrecaoManual = async () => {
    if (!submissaoSelecionada) return;

    try {
      const pesoPorQuestao = 10 / questoes.length;
      let notaFinal = 0;

      questoes.forEach((q) => {
        if (q.tipo === 'discursiva') {
          const pontuacaoAtribuida = Number(notasDiscursivas[q.id] || 0);
          notaFinal += pontuacaoAtribuida * pesoPorQuestao;
        } else {
          if (submissaoSelecionada.respostas?.[q.id] === q.respostaCorreta) {
            notaFinal += pesoPorQuestao;
          }
        }
      });

      notaFinal = Number(notaFinal.toFixed(1));

      const dadosAtualizados = {
        notasDiscursivas: notasDiscursivas,
        nota: notaFinal,
        statusCorrecao: 'corrigido'
      };

      await updateDoc(doc(db, "submissoes", submissaoSelecionada.id), dadosAtualizados);

      setSubmissoes(submissoes.map(s => s.id === submissaoSelecionada.id ? { ...s, ...dadosAtualizados } : s));
      setSubmissaoSelecionada({ ...submissaoSelecionada, ...dadosAtualizados });

      alert("Correção manual salva e nota recalculada!");
    } catch (err) {
      console.error(err);
      alert("Erro ao salvar correção.");
    }
  };

  const excluirSubmissao = async (submissaoId, nomeAluno) => {
    if (!window.confirm(`Deseja realmente excluir a submissão de "${nomeAluno}"?`)) return;
    try {
      await deleteDoc(doc(db, "submissoes", submissaoId));
      setSubmissoes(submissoes.filter(s => s.id !== submissaoId));
      if (submissaoSelecionada?.id === submissaoId) setSubmissaoSelecionada(null);
      alert("Submissão excluída.");
    } catch (err) {
      console.error(err);
      alert("Erro ao excluir submissão.");
    }
  };

  if (carregando) return <div style={{ textAlign: 'center', marginTop: '80px', fontFamily: 'sans-serif' }}><h2>📊 Carregando relatório de desempenho...</h2></div>;
  if (!avaliacao) return <div style={{ textAlign: 'center', marginTop: '80px', color: 'red', fontFamily: 'sans-serif' }}><h2>Avaliação não encontrada.</h2></div>;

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
        <div className="no-print" style={{ maxWidth: '1200px', margin: '0 auto 20px auto', backgroundColor: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#4f46e5', textTransform: 'uppercase' }}>Relatório de Desempenho</span>
            <h1 style={{ margin: '4px 0 0 0', color: '#1e293b', fontSize: '22px' }}>{avaliacao.nome}</h1>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/banco')} style={{ padding: '10px 18px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>⬅ Banco de Questões</button>
            <button onClick={exportarCSVTurma} style={{ padding: '10px 18px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>📊 Exportar CSV ({filtroTurma === 'todas' ? 'Geral' : 'Turma'})</button>
            <button onClick={() => window.print()} style={{ padding: '10px 18px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>🖨️ Imprimir Resumo</button>
          </div>
        </div>

        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

          <div className="no-print" style={{ backgroundColor: 'white', padding: '15px 20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 'bold', color: '#334155', fontSize: '14px' }}>🏫 Filtrar por Turma:</span>
            <select value={filtroTurma} onChange={(e) => setFiltroTurma(e.target.value)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', fontWeight: 'bold', color: '#1e293b', backgroundColor: '#f8fafc' }}>
              <option value="todas">🌐 Todas as Turmas ({submissoes.length} submissões)</option>
              {listaTurmasDisponiveis.map(t => <option key={t} value={t}>Turma: {t}</option>)}
            </select>
          </div>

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

          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 2px 4px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ margin: 0, color: '#1e293b', fontSize: '18px' }}>📋 Alunos e Submissões ({submissoesFiltradas.length})</h3>
              <input type="text" placeholder="🔍 Buscar aluno por nome..." value={termoBusca} onChange={(e) => setTermoBusca(e.target.value)} style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', width: '280px', fontSize: '14px' }} />
            </div>

            {submissoesFiltradas.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#94a3b8', margin: '40px 0' }}>Nenhum aluno encontrado.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
                      <th style={{ padding: '12px', color: '#475569' }}>Aluno</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Turma</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Data de Envio</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Status Correção</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Nota</th>
                      <th style={{ padding: '12px', color: '#475569' }}>Alertas Anti-Cola</th>
                      <th style={{ padding: '12px', color: '#475569', textAlign: 'right' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissoesFiltradas.map((s) => {
                      const infracoes = s.relatorioAntiCola?.totalInfracoes || 0;
                      const pendente = s.statusCorrecao === 'pendente';

                      return (
                        <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '12px', fontWeight: 'bold', color: '#1e293b' }}>{s.alunoNome || 'Não identificado'}</td>
                          <td style={{ padding: '12px' }}>
                            <span style={{ padding: '4px 10px', borderRadius: '6px', fontWeight: 'bold', fontSize: '12px', backgroundColor: '#eef2ff', color: '#4338ca' }}>
                              {s.turmaNome || 'Geral'}
                            </span>
                          </td>
                          <td style={{ padding: '12px', color: '#64748b' }}>{s.dataEnvioFormatada}</td>
                          <td style={{ padding: '12px' }}>
                            <span style={{ padding: '4px 10px', borderRadius: '6px', fontWeight: 'bold', fontSize: '12px', backgroundColor: pendente ? '#fef3c7' : '#dcfce7', color: pendente ? '#b45309' : '#15803d' }}>
                              {pendente ? '⏳ Pendente (Discursiva)' : '✅ Corrigido'}
                            </span>
                          </td>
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
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                              <button onClick={() => abrirModalAuditoria(s)} style={{ padding: '6px 12px', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                                🔍 Detalhes
                              </button>
                              <button onClick={() => exportarCSVIndividual(s)} style={{ padding: '6px 10px', backgroundColor: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                                📥 CSV
                              </button>
                              <button onClick={() => excluirSubmissao(s.id, s.alunoNome)} style={{ padding: '6px 10px', backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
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

      {/* MODAL AUDITORIA E CORREÇÃO MANUAL */}
      {submissaoSelecionada && (() => {
        const total = questoes.length;
        let acertosCount = 0;
        let errosCount = 0;

        questoes.forEach((q) => {
          const resp = submissaoSelecionada.respostas?.[q.id];
          if (q.tipo === 'discursiva') {
            const notaDisc = notasDiscursivas[q.id];
            if (notaDisc === 1) acertosCount++;
            else if (notaDisc === 0) errosCount++;
          } else if (resp === q.respostaCorreta) {
            acertosCount++;
          } else if (resp) {
            errosCount++;
          }
        });

        const notaAtual = Number(submissaoSelecionada.nota || 0).toFixed(1);
        const percentual = total > 0 ? Math.round((Number(submissaoSelecionada.nota || 0) / 10) * 100) : 0;

        return (
          <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px' }}>
            <div className="modal-container" style={{ backgroundColor: 'white', borderRadius: '12px', width: '900px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '30px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #f1f5f9', paddingBottom: '15px', marginBottom: '20px' }}>
                <div>
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#4f46e5' }}>Relatório Individual do Aluno</span>
                  <h2 style={{ margin: '4px 0 0 0', color: '#1e293b' }}>{submissaoSelecionada.alunoNome}</h2>
                  <span style={{ fontSize: '13px', color: '#64748b' }}>Turma: {submissaoSelecionada.turmaNome || 'Geral'} • Enviado em: {submissaoSelecionada.dataEnvioFormatada}</span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }} className="no-print">
                  <button onClick={() => exportarCSVIndividual(submissaoSelecionada)} style={{ padding: '8px 14px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                    📥 CSV Aluno
                  </button>
                  <button onClick={salvarCorrecaoManual} style={{ padding: '8px 16px', backgroundColor: '#059669', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                    💾 Salvar Correção
                  </button>
                  <button onClick={() => window.print()} style={{ padding: '8px 14px', backgroundColor: '#4f46e5', color: 'white', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                    🖨️ Imprimir
                  </button>
                  <button onClick={() => setSubmissaoSelecionada(null)} style={{ padding: '8px 14px', backgroundColor: '#e2e8f0', color: '#334155', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', fontSize: '13px' }}>
                    ✖ Fechar
                  </button>
                </div>
              </div>

              {/* METRICAS COMPLETAS (NOTA, CERTA/ERRADAS, RENDIMENTO, ALERTAS) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '25px' }}>
                <div style={{ backgroundColor: '#f0fdf4', padding: '12px', borderRadius: '8px', border: '1px solid #bbf7d0', textAlign: 'center' }}>
                  <span style={{ fontSize: '12px', color: '#166534', fontWeight: 'bold' }}>Nota Final</span>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#15803d', marginTop: '4px' }}>{notaAtual} / 10</div>
                </div>

                <div style={{ backgroundColor: '#eff6ff', padding: '12px', borderRadius: '8px', border: '1px solid #bfdbfe', textAlign: 'center' }}>
                  <span style={{ fontSize: '12px', color: '#1e40af', fontWeight: 'bold' }}>Acertos</span>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1d4ed8', marginTop: '4px' }}>{acertosCount} / {total}</div>
                </div>

                <div style={{ backgroundColor: '#fef2f2', padding: '12px', borderRadius: '8px', border: '1px solid #fecaca', textAlign: 'center' }}>
                  <span style={{ fontSize: '12px', color: '#991b1b', fontWeight: 'bold' }}>Erros</span>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#b91c1c', marginTop: '4px' }}>{errosCount}</div>
                </div>

                <div style={{ backgroundColor: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <span style={{ fontSize: '12px', color: '#475569', fontWeight: 'bold' }}>Rendimento</span>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#334155', marginTop: '4px' }}>{percentual}%</div>
                </div>

                <div style={{ backgroundColor: '#fff5f5', padding: '12px', borderRadius: '8px', border: '1px solid #fee2e2', textAlign: 'center' }}>
                  <span style={{ fontSize: '12px', color: '#991b1b', fontWeight: 'bold' }}>Alertas Anti-Cola</span>
                  <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#b91c1c', marginTop: '4px' }}>{submissaoSelecionada.relatorioAntiCola?.totalInfracoes || 0}</div>
                </div>
              </div>

              {/* TABELA DE DESEMPENHO RÁPIDO DO PROFESSOR */}
              <h3 style={{ color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', fontSize: '16px', marginBottom: '12px' }}>
                📊 Tabela de Desempenho Rápido
              </h3>
              <div style={{ overflowX: 'auto', marginBottom: '25px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
                      <th style={{ padding: '8px', color: '#475569' }}>Questão</th>
                      <th style={{ padding: '8px', color: '#475569' }}>Tipo</th>
                      <th style={{ padding: '8px', color: '#475569' }}>Resposta do Aluno</th>
                      <th style={{ padding: '8px', color: '#475569' }}>Gabarito / Espelho</th>
                      <th style={{ padding: '8px', color: '#475569' }}>Resultado / Avaliação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {questoes.map((q, idx) => {
                      const resp = submissaoSelecionada.respostas?.[q.id];
                      const isDiscursiva = q.tipo === 'discursiva';
                      const acertou = !isDiscursiva && resp === q.respostaCorreta;
                      const notaDisc = notasDiscursivas[q.id];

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
                          <td style={{ padding: '8px', fontWeight: 'bold' }}>Questão {idx + 1}</td>
                          <td style={{ padding: '8px', fontWeight: 'bold', color: isDiscursiva ? '#b45309' : '#4338ca' }}>
                            {isDiscursiva ? '✏️ Subjetiva' : '🔘 Objetiva'}
                          </td>
                          <td style={{ padding: '8px', color: resp ? '#1e293b' : '#9ca3af', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {resp || 'Sem resposta'}
                          </td>
                          <td style={{ padding: '8px', fontWeight: 'bold', color: '#15803d', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {isDiscursiva ? (q.espelhoResposta || 'Correção manual') : q.respostaCorreta}
                          </td>
                          <td style={{ padding: '8px', fontWeight: 'bold', color: resultadoCor }}>
                            {resultadoTexto}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* CORREÇÃO INDIVIDUAL */}
              <h3 style={{ color: '#1e293b', borderBottom: '1px solid #e2e8f0', paddingBottom: '6px', fontSize: '16px', marginBottom: '15px' }}>
                📝 Correção e Avaliação Individual das Questões
              </h3>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {questoes.map((q, idx) => {
                  const respAluno = submissaoSelecionada.respostas?.[q.id];
                  const isDiscursiva = q.tipo === 'discursiva';
                  const acertouObjetiva = !isDiscursiva && respAluno === q.respostaCorreta;

                  return (
                    <div key={q.id} className="questao-card" style={{ border: '1px solid', borderColor: isDiscursiva ? '#fcd34d' : (acertouObjetiva ? '#86efac' : '#fca5a5'), borderRadius: '8px', padding: '18px', backgroundColor: isDiscursiva ? '#fefce8' : (acertouObjetiva ? '#f0fdf4' : '#fef2f2') }}>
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
                            <strong style={{ color: '#92400e', fontSize: '13px', display: 'block', marginBottom: '4px' }}>Resposta do Aluno:</strong>
                            <p style={{ margin: 0, color: '#1e293b', whiteSpace: 'pre-wrap', fontSize: '14px' }}>{respAluno || 'Nenhuma resposta informada.'}</p>
                          </div>

                          {q.espelhoResposta && (
                            <div style={{ backgroundColor: '#f0fdf4', padding: '10px', borderRadius: '6px', border: '1px solid #bbf7d0', fontSize: '13px' }}>
                              <strong style={{ color: '#166534', display: 'block', marginBottom: '2px' }}>Espelho de Resposta do Professor:</strong>
                              <span style={{ color: '#15803d' }}>{q.espelhoResposta}</span>
                            </div>
                          )}

                          <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '15px', marginTop: '5px', backgroundColor: '#fff', padding: '10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                            <strong style={{ fontSize: '13px', color: '#334155' }}>Avaliação do Professor:</strong>
                            <select 
                              value={notasDiscursivas[q.id] !== undefined ? notasDiscursivas[q.id] : 0}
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
                            if (isMarcarAluno && !isGabarito) { bg = '#fee2e2'; border = '#ef4444'; label = ' (Resposta do Aluno)'; }
                            if (isMarcarAluno && isGabarito) { label = ' (Resposta do Aluno - Correta)'; }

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

              <div style={{ marginTop: '25px', textAlign: 'right' }} className="no-print">
                <button onClick={salvarCorrecaoManual} style={{ padding: '12px 24px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '15px', cursor: 'pointer', boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3)' }}>
                  💾 Salvar Alterações de Correção
                </button>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
}

export default ResultadosProfessor;