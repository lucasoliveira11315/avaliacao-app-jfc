import { useCallback, useEffect, useRef, useState } from 'react';
import {
    buscarAvaliacoes,
    buscarQuestoesDoBanco,
    salvarConfiguracoesDaAvaliacao,
    atualizarConteudoQuestao,
    criarQuestaoNoBanco
} from '../services/bancoQuestoesService';

export default function useBancoQuestoes(professorId) {
    const [avaliacoes, setAvaliacaoes] = useState([]);
    const [filtroAtual, setFiltroAtual] = useState(null);
    const [questoes, setQuestoes] = useState([]);
    const [carregando, setCarregando] = useState(false);
    const [erroCarregamento, setErroCarregamento] = useState('');
    const carregamentoQuestoesRef = useRef(0);

    useEffect(() => {
        let ativo = true;

        buscarAvaliacoes(professorId)
            .then((lista) => {
                if (ativo) setAvaliacaoes(lista);
            })
            .catch((erro) => {
                if (ativo) {
                    console.error('Erro ao buscar avaliações:', erro);
                }
            });

        return () => {
            ativo = false;
            carregamentoQuestoesRef.current += 1;
        };
    }, [professorId]);

    const carregarQuestoes = useCallback(async (tipo, avaliacao = null) => {
        const idCarregamento = ++carregamentoQuestoesRef.current;

        const aindaAtual = () =>
            idCarregamento === carregamentoQuestoesRef.current;

        setCarregando(true);
        setErroCarregamento('');
        setQuestoes([]);

        if (tipo === 'avaliacao') {
            setFiltroAtual({ tipo: 'avaliacao', ...avaliacao });
        } else if (tipo === 'todas') {
            setFiltroAtual({
                tipo: 'todas',
                id: 'todas',
                nome: 'Todas as Questões'
            });
        } else if (tipo === 'avulsas') {
            setFiltroAtual({
                tipo: 'avulsas',
                id: 'avulsas',
                nome: 'Questões Avulsas'
            });
        }

        try {
            const listaQuestoes = await buscarQuestoesDoBanco({
                professorId,
                tipo,
                avaliacaoId: avaliacao?.id
            });

            if (aindaAtual()) {
                setQuestoes(listaQuestoes);
            }
        } catch (erro) {
            if (aindaAtual()) {
                console.error('Erro ao carregar questões:', erro);

                setErroCarregamento(
                    'Não foi possível carregar as questões. ' +
                    'Selecione a pasta novamente para tentar outra vez.'
                );
            }
        } finally {
            if (aindaAtual()) {
                setCarregando(false);
            }
        }
    }, [professorId]);

    const salvarConfiguracoesAvaliacao = useCallback(async (
        avaliacaoId,
        dadosAtualizados
    ) => {
        await salvarConfiguracoesDaAvaliacao(avaliacaoId, dadosAtualizados);

        setAvaliacaoes((atuais) =>
            atuais.map((avaliacao) =>
                avaliacao.id === avaliacaoId
                    ? { ...avaliacao, ...dadosAtualizados }
                    : avaliacao
            )
        );

        setFiltroAtual((atual) =>
            atual?.tipo === 'avaliacao' && atual.id === avaliacaoId
                ? { ...atual, ...dadosAtualizados }
                : atual
        );
    }, []);

    const salvarEdicaoQuestao = useCallback(async (questaoId, dados) => {
        const conteudo = await atualizarConteudoQuestao(questaoId, dados);

        setQuestoes((atuais) =>
            atuais.map((questao) =>
                questao.id === questaoId
                    ? { ...questao, ...conteudo }
                    : questao
            )
        );
    }, []);

    const criarQuestao = useCallback(async (dados) => {
        if (!professorId) {
            throw new Error('Usuário não autenticado.');
        }

        const questaoSalva = await criarQuestaoNoBanco(dados);

        const pertenceAoFiltro =
            filtroAtual?.tipo === 'todas' ||
            (filtroAtual?.tipo === 'avaliacao' &&
                filtroAtual.id === questaoSalva.avaliacaoId) ||
            (filtroAtual?.tipo === 'avulsas' && !questaoSalva.avaliacaoId);

        if (pertenceAoFiltro) {
            setQuestoes((atuais) => [questaoSalva, ...atuais]);
        }
    }, [professorId, filtroAtual]);

    return {
        avaliacoes,
        setAvaliacaoes,
        filtroAtual,
        setFiltroAtual,
        questoes,
        setQuestoes,
        carregando,
        erroCarregamento,
        carregarQuestoes,
        salvarConfiguracoesAvaliacao,
        salvarEdicaoQuestao,
        criarQuestao
    };
}