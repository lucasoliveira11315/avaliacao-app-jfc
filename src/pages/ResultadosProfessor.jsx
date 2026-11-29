import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db, auth } from '../firebase';
import { doc, getDoc, collection, query, where, getDocs, deleteDoc, updateDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import RelatorioSubmissao from '../components/RelatorioSubmissao';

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

        listaQuestoes.sort((a, b) => {
          const tA = a.dataCriacao?.toMillis ? a.dataCriacao.toMillis() : new Date(a.dataCriacao || 0).getTime();
          const tB = b.dataCriacao?.toMillis ? b.dataCriacao.toMillis() : new Date(b.dataCriacao || 0).getTime();
          return tA - tB;
        });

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
    const cancelar = onAuthStateChanged(auth, (user) => {
      if (!user) {
        navigate('/');
      } else {
        carregarDados();
      }
    });
    return () => cancelar();
  }, [id, navigate]);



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

  const exportarCSVIndividual = (submissao) => {
    if (!submissao) return;

    const total = questoes.length;
    let acertosCalculados = 0;
    questoes.forEach((q) => {
      const resp = submissao.respostas?.[q.id];
      if (q.tipo === 'discursiva') {
        const notaDisc = submissao.notasDiscursivas?.[q.id];
        if (notaDisc === 1) acertosCalculados++;
      } else if (resp === q.respostaCorreta) {
        acertosCalculados++;
      }
    });

    const acertosFinais = submissao.acertos !== undefined ? submissao.acertos : acertosCalculados;
    const notaFormatted = Number(submissao.nota || 0).toFixed(1).replace('.', ',');
    const rendimento = total > 0 ? `${Math.round((Number(submissao.nota || 0) / 10) * 100)}%` : '0%';
    const infracoes = submissao.relatorioAntiCola?.totalInfracoes || 0;

    const linhas = [];

    linhas.push("--- DADOS DO ALUNO E AVALIAÇÃO ---");
    linhas.push(`Avaliação;"${(avaliacao?.nome || '').replace(/"/g, '""')}"`);
    linhas.push(`Aluno;"${(submissao.alunoNome || '').replace(/"/g, '""')}"`);
    linhas.push(`Turma;"${(submissao.turmaNome || 'Geral').replace(/"/g, '""')}"`);
    linhas.push(`Data de Envio;"${submissao.dataEnvioFormatada}"`);
    linhas.push(`Status;"${submissao.statusCorrecao === 'pendente' ? 'Pendente (Discursiva)' : 'Corrigido'}"`);
    linhas.push(`Nota Final;"${notaFormatted}"`);
    linhas.push(`Acertos;${acertosFinais}`);
    linhas.push(`Total de Questões;${total}`);
    linhas.push(`Rendimento;"${rendimento}"`);
    linhas.push(`Alertas Anti-Cola;${infracoes}`);
    linhas.push("");

    linhas.push("--- RESUMO DAS QUESTÕES ---");
    linhas.push("Número;Tipo;Resposta do Aluno;Gabarito / Espelho;Resultado / Avaliação");

    questoes.forEach((q, idx) => {
      const resp = submissao.respostas?.[q.id] || 'Sem resposta';
      const isDiscursiva = q.tipo === 'discursiva';

      let gabaritoOuEspelho = isDiscursiva ? (q.espelhoResposta || 'Correção manual') : q.respostaCorreta;
      let resultadoText;

      if (isDiscursiva) {
        const notaDisc = submissao.notasDiscursivas?.[q.id];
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
      let acertosContados = 0;

      questoes.forEach((q) => {
        if (q.tipo === 'discursiva') {
          const pontuacaoAtribuida = Number(notasDiscursivas[q.id] || 0);
          notaFinal += pontuacaoAtribuida * pesoPorQuestao;
          if (pontuacaoAtribuida === 1) acertosContados++;
        } else {
          if (submissaoSelecionada.respostas?.[q.id] === q.respostaCorreta) {
            notaFinal += pesoPorQuestao;
            acertosContados++;
          }
        }
      });

      notaFinal = Number(notaFinal.toFixed(1));

      const dadosAtualizados = {
        notasDiscursivas: notasDiscursivas,
        nota: notaFinal,
        acertos: acertosContados,
        statusCorrecao: questoes.some(
          (q) => q.tipo === 'discursiva' && notasDiscursivas[q.id] == null
        ) ? 'pendente' : 'corrigido'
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
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; padding: 0 !important; overflow: visible !important; }
          .conteudo-principal-professor { display: ${submissaoSelecionada ? 'none !important' : 'block'}; }
          .modal-overlay { position: static !important; background: none !important; padding: 0 !important; margin: 0 !important; overflow: visible !important; height: auto !important; max-height: none !important; width: 100% !important; }
          .modal-container { position: static !important; width: 100% !important; max-width: 100% !important; max-height: none !important; height: auto !important; overflow: visible !important; box-shadow: none !important; padding: 0 !important; border: none !important; }
          tr { page-break-inside: avoid; }
        }
      `}</style>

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

      {/* MODAL DE AUDITORIA DO PROFESSOR (UTILIZA O COMPONENTE COMPARTILHADO) */}
      {submissaoSelecionada && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px' }}>
          <div className="modal-container" style={{ backgroundColor: 'white', borderRadius: '12px', width: '900px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '30px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            <RelatorioSubmissao
              submissao={submissaoSelecionada}
              questoes={questoes}
              avaliacao={avaliacao}
              modo="professor"
              notasDiscursivas={notasDiscursivas}
              setNotasDiscursivas={setNotasDiscursivas}
              onSalvarCorrecao={salvarCorrecaoManual}
              onExportarCSV={exportarCSVIndividual}
              onImprimir={() => window.print()}
              onFechar={() => setSubmissaoSelecionada(null)}
            />
          </div>
        </div>
      )}

    </div>
  );
}

export default ResultadosProfessor;