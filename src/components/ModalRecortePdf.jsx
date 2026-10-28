import { useEffect, useRef, useState } from 'react';
import { Modal, Group, Button, Text, ActionIcon, Stack, Loader, Center, Select, Badge } from '@mantine/core';
import { IconChevronLeft, IconChevronRight, IconCrop, IconPlus, IconRefresh, IconX, IconZoomIn, IconZoomOut, IconZoomReset } from '@tabler/icons-react';
import {
  carregarDocumentoPdf,
  destruirDocumentoPdf,
  renderizarPaginaEmCanvas,
  recortarRegiaoPixels
} from '../utils/pdfImagens';

function ConteudoRecortePdf({
  onClose,
  arquivoPdf,
  paginaInicial = 1,
  paginasQuestao = [],
  quantidadeImagensAtuais = 0,
  onConfirmarRecorte
}) {
  const [pdfDoc, setPdfDoc] = useState(null);
  const [paginaAtual, setPaginaAtual] = useState(() => Math.max(1, Number(paginaInicial) || 1));
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [erroPdf, setErroPdf] = useState('');

  // Seleção retangular em coordenadas visuais (CSS px relativos ao container da página)
  const [selecao, setSelecao] = useState(null); // { x, y, largura, altura }
  const [indiceSubstituicao, setIndiceSubstituicao] = useState('0');

  const [zoom, setZoom] = useState(100); // 100% a 250%
  const alterarZoom = (novoZoom) => {
    const zoomLimitado = Math.min(250, Math.max(100, novoZoom));
    if (zoomLimitado === zoom) return;
    // Ajusta proporcionalmente a seleção atual caso já exista um retângulo desenhado
    setSelecao((atual) => {
      if (!atual) return null;
      const fator = zoomLimitado / zoom;
      return {
        x: atual.x * fator,
        y: atual.y * fator,
        largura: atual.largura * fator,
        altura: atual.altura * fator
      };
    });
    setZoom(zoomLimitado);
  };

  const canvasRef = useRef(null);
  const containerPaginaRef = useRef(null);
  const arrastandoRef = useRef(false);
  const pontoInicialRef = useRef({ x: 0, y: 0 });

  // Carrega o documento PDF ao montar o conteúdo do modal
  useEffect(() => {
    let cancelado = false;
    let docInstancia = null;

    carregarDocumentoPdf(arquivoPdf)
      .then((doc) => {
        if (cancelado) {
          destruirDocumentoPdf(doc);
          return;
        }
        docInstancia = doc;
        const paginas = doc.numPages || 1;
        const pagInicialValida = Math.min(Math.max(1, Number(paginaInicial) || 1), paginas);
        setTotalPaginas(paginas);
        setPaginaAtual(pagInicialValida);
        setPdfDoc(doc);
      })
      .catch((err) => {
        console.error('Erro ao carregar PDF no modal de recorte:', err);
        if (!cancelado) {
          setErroPdf('Não foi possível abrir o arquivo PDF para visualização.');
          setCarregando(false);
        }
      });

    return () => {
      cancelado = true;
      if (docInstancia) {
        destruirDocumentoPdf(docInstancia);
      }
    };
  }, [arquivoPdf, paginaInicial]);

  // Renderiza a página atual no canvas sempre que paginaAtual ou pdfDoc mudar
  useEffect(() => {
    if (!pdfDoc) return undefined;

    let cancelado = false;

    renderizarPaginaEmCanvas(pdfDoc, paginaAtual, 2.0)
      .then(({ canvas }) => {
        if (cancelado) return;
        const destino = canvasRef.current;
        if (destino) {
          destino.width = canvas.width;
          destino.height = canvas.height;
          const ctx = destino.getContext('2d', { alpha: false });
          ctx.drawImage(canvas, 0, 0);
        }
      })
      .catch((err) => {
        console.error('Erro ao renderizar página do PDF:', err);
        if (!cancelado) setErroPdf('Erro ao renderizar esta página do PDF.');
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [pdfDoc, paginaAtual]);

  const irParaPagina = (novaPagina) => {
    const paginaAlvo = Math.min(Math.max(1, novaPagina), totalPaginas);
    if (paginaAlvo === paginaAtual) return;
    setSelecao(null);
    setErroPdf('');
    setCarregando(true);
    setPaginaAtual(paginaAlvo);
  };

  const obterCoordenadasRelativas = (evento) => {
    const container = containerPaginaRef.current;
    if (!container) return { x: 0, y: 0, maxX: 0, maxY: 0 };
    const rect = container.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, evento.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, evento.clientY - rect.top));
    return { x, y, maxX: rect.width, maxY: rect.height };
  };

  const iniciarArraste = (e) => {
    if (carregando || erroPdf) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignora caso o dispositivo não suporte pointer capture
    }
    const { x, y } = obterCoordenadasRelativas(e);
    arrastandoRef.current = true;
    pontoInicialRef.current = { x, y };
    setSelecao({ x, y, largura: 0, altura: 0 });
  };

  const moverArraste = (e) => {
    if (!arrastandoRef.current) return;
    e.preventDefault();
    const { x, y } = obterCoordenadasRelativas(e);
    const ini = pontoInicialRef.current;

    const novoX = Math.min(ini.x, x);
    const novoY = Math.min(ini.y, y);
    const novaLargura = Math.abs(x - ini.x);
    const novaAltura = Math.abs(y - ini.y);

    setSelecao({
      x: novoX,
      y: novoY,
      largura: novaLargura,
      altura: novaAltura
    });
  };

  const finalizarArraste = (e) => {
    if (!arrastandoRef.current) return;
    arrastandoRef.current = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignora caso o pointer já tenha sido liberado
    }

    setSelecao((atual) => {
      if (!atual || atual.largura < 10 || atual.altura < 10) {
        return null;
      }
      return atual;
    });
  };

  const gerarRecorte = (modo) => {
    const canvas = canvasRef.current;
    const container = containerPaginaRef.current;
    if (!canvas || !container || !selecao) return;

    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const escalaX = canvas.width / rect.width;
    const escalaY = canvas.height / rect.height;

    const dataUrl = recortarRegiaoPixels(
      canvas,
      {
        x: selecao.x * escalaX,
        y: selecao.y * escalaY,
        largura: selecao.largura * escalaX,
        altura: selecao.altura * escalaY
      },
      0.9
    );

    if (dataUrl && onConfirmarRecorte) {
      onConfirmarRecorte(dataUrl, modo, Number(indiceSubstituicao) || 0, paginaAtual);
      onClose();
    }
  };

  const temSelecaoValida = Boolean(selecao && selecao.largura >= 10 && selecao.altura >= 10);
  const paginasDivididasValidas = Array.isArray(paginasQuestao)
    ? paginasQuestao.filter((p) => Number.isInteger(p) && p >= 1 && p <= totalPaginas)
    : [];

  return (
    <Stack gap="sm">
      <Group justify="space-between" align="center" wrap="wrap">
        <Text size="xs" c="dimmed">
          Clique e arraste um retângulo sobre a figura, gráfico ou tabela desejada na página abaixo:
        </Text>

        <Group gap="xs" wrap="wrap">
          {paginasDivididasValidas.length > 1 && (
            <Group gap={4}>
              <Text size="xs" fw={600} c="grape.7">
                Questão dividida:
              </Text>
              {paginasDivididasValidas.map((numPag) => (
                <Button
                  key={numPag}
                  size="compact-xs"
                  variant={paginaAtual === numPag ? 'filled' : 'light'}
                  color="grape"
                  type="button"
                  disabled={carregando}
                  onClick={() => irParaPagina(numPag)}
                >
                  Pág. {numPag}
                </Button>
              ))}
            </Group>
          )}

           <ActionIcon
            variant="default"
            type="button"
            disabled={zoom <= 100 || carregando}
            onClick={() => alterarZoom(zoom - 25)}
            title="Diminuir zoom"
          >
            <IconZoomOut size={18} />
          </ActionIcon>
          <Badge
            variant="outline"
            color="gray"
            size="lg"
            style={{ cursor: zoom !== 100 ? 'pointer' : 'default' }}
            onClick={() => alterarZoom(100)}
            title="Clique para voltar a 100%"
          >
            {zoom}%
          </Badge>
          <ActionIcon
            variant="default"
            type="button"
            disabled={zoom >= 250 || carregando}
            onClick={() => alterarZoom(zoom + 25)}
            title="Aumentar zoom"
          >
            <IconZoomIn size={18} />
          </ActionIcon>

          <ActionIcon
            variant="default"
            type="button"
            disabled={paginaAtual <= 1 || carregando}
            onClick={() => irParaPagina(paginaAtual - 1)}
            title="Página anterior"
          >
            <IconChevronLeft size={18} />
          </ActionIcon>

          <Badge variant="light" color="indigo" size="lg">
            Página {paginaAtual} de {totalPaginas}
          </Badge>

          <ActionIcon
            variant="default"
            type="button"
            disabled={paginaAtual >= totalPaginas || carregando}
            onClick={() => irParaPagina(paginaAtual + 1)}
            title="Próxima página"
          >
            <IconChevronRight size={18} />
          </ActionIcon>
        </Group>
      </Group>

      <div
        style={{
          maxHeight: '62vh',
          overflowY: 'auto',
          overflowX: 'auto',
          backgroundColor: '#f1f5f9',
          border: '1px solid #cbd5e1',
          borderRadius: '8px',
          padding: '12px'
        }}
      >
        {erroPdf ? (
          <Center py="xl">
            <Text c="red" size="sm">{erroPdf}</Text>
          </Center>
        ) : (
          <div
            ref={containerPaginaRef}
            onPointerDown={iniciarArraste}
            onPointerMove={moverArraste}
            onPointerUp={finalizarArraste}
            style={{
              position: 'relative',
              width: `${zoom}%`,
              overflow: 'hidden',
              cursor: carregando ? 'wait' : 'crosshair',
              userSelect: 'none',
              touchAction: 'none',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
              backgroundColor: '#ffffff',
              minHeight: carregando ? '320px' : undefined
            }}
          >
            {carregando && (
              <Center
                style={{
                  position: 'absolute',
                  inset: 0,
                  backgroundColor: 'rgba(255, 255, 255, 0.8)',
                  zIndex: 5
                }}
              >
                <Group gap="xs">
                  <Loader size="sm" color="indigo" />
                  <Text size="sm" c="dimmed">Renderizando página {paginaAtual}...</Text>
                </Group>
              </Center>
            )}

            <canvas
              ref={canvasRef}
              style={{
                display: 'block',
                width: '100%',
                height: 'auto',
                pointerEvents: 'none'
              }}
            />

            {selecao && selecao.largura > 2 && selecao.altura > 2 && (
              <div
                style={{
                  position: 'absolute',
                  left: `${selecao.x}px`,
                  top: `${selecao.y}px`,
                  width: `${selecao.largura}px`,
                  height: `${selecao.altura}px`,
                  border: '2px dashed #4f46e5',
                  boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.42)',
                  pointerEvents: 'none',
                  zIndex: 2
                }}
              />
            )}
          </div>
        )}
      </div>

      <Group justify="space-between" align="center" wrap="wrap" mt="xs">
        <Group gap="xs">
          {temSelecaoValida ? (
            <Button
              variant="subtle"
              color="gray"
              size="xs"
              type="button"
              leftSection={<IconX size={14} />}
              onClick={() => setSelecao(null)}
            >
              Limpar seleção
            </Button>
          ) : (
            <Text size="xs" c="dimmed">
              Nenhuma área selecionada ainda.
            </Text>
          )}
        </Group>

        <Group gap="xs" wrap="wrap">
          <Button variant="default" type="button" onClick={onClose}>
            Cancelar
          </Button>

          {quantidadeImagensAtuais > 0 ? (
            <>
              {quantidadeImagensAtuais > 1 && (
                <Select
                  size="sm"
                  w={185}
                  value={indiceSubstituicao}
                  onChange={(v) => setIndiceSubstituicao(v || '0')}
                  data={Array.from({ length: quantidadeImagensAtuais }, (_, idx) => ({
                    value: String(idx),
                    label: `Alvo: Imagem ${idx + 1}`
                  }))}
                />
              )}
              <Button
                variant="light"
                color="indigo"
                type="button"
                leftSection={<IconPlus size={16} />}
                disabled={!temSelecaoValida}
                onClick={() => gerarRecorte('adicionar')}
              >
                Adicionar Nova
              </Button>
              <Button
                color="indigo"
                type="button"
                leftSection={<IconRefresh size={16} />}
                disabled={!temSelecaoValida}
                onClick={() => gerarRecorte('substituir')}
              >
                Substituir Imagem
              </Button>
            </>
          ) : (
            <Button
              color="indigo"
              type="button"
              leftSection={<IconCrop size={16} />}
              disabled={!temSelecaoValida}
              onClick={() => gerarRecorte('substituir')}
            >
              Inserir Recorte na Questão
            </Button>
          )}
        </Group>
      </Group>
    </Stack>
  );
}

function ModalRecortePdf({
  opened,
  onClose,
  arquivoPdf,
  paginaInicial = 1,
  paginasQuestao = [],
  numeroQuestao = null,
  quantidadeImagensAtuais = 0,
  onConfirmarRecorte
}) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={numeroQuestao ? `✂️ Recortar Imagem do PDF — Questão ${numeroQuestao}` : '✂️ Recortar Imagem do PDF'}
      size="xl"
      centered
      trapFocus={false}
      returnFocus={false}
    >
      {opened && arquivoPdf && (
        <ConteudoRecortePdf
          onClose={onClose}
          arquivoPdf={arquivoPdf}
          paginaInicial={paginaInicial}
          paginasQuestao={paginasQuestao}
          quantidadeImagensAtuais={quantidadeImagensAtuais}
          onConfirmarRecorte={onConfirmarRecorte}
        />
      )}
    </Modal>
  );
}

export default ModalRecortePdf;
