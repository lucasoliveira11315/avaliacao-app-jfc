import { useCallback, useEffect, useRef, useState } from 'react';
import {
    buscarAvaliacoes,
    buscarQuestoesDoBanco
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

    return {
        avaliacoes,
        setAvaliacaoes,
        filtroAtual,
        setFiltroAtual,
        questoes,
        setQuestoes,
        carregando,
        erroCarregamento,
        carregarQuestoes
    };
}