import { memo, useRef, useCallback, useEffect } from 'react';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import katex from 'katex';
import 'katex/dist/katex.min.css';

// Trata a divergência de exportação ESM/CJS do Vite
const Editor = typeof SunEditor === 'function' ? SunEditor : (SunEditor.default || SunEditor);

// Adaptador seguro para o plugin 'math' do SunEditor:
// O SunEditor força internamente { throwOnError: true } ao chamar katex.src.renderToString
// e logo em seguida executa dom.querySelector('.katex').innerHTML sem verificar null.
// Caso qualquer expressão LaTeX tenha sintaxe imperfeita (ex: \sen, %, &), o SunEditor
// quebrava a árvore do React (tela branca). Aqui garantimos throwOnError: false e fallback seguro.
const katexSeguro = {
  ...katex,
  renderToString: (expressaoRaw, opcoes = {}) => {
    const expressao = String(expressaoRaw || '')
      .replace(/\$lt;/g, '<')
      .replace(/\$gt;/g, '>')
      .replace(/\\sen(?![a-zA-Z])/g, '\\sin')
      .replace(/\\tg(?![a-zA-Z])/g, '\\tan')
      .replace(/\\cotg(?![a-zA-Z])/g, '\\cot')
      .replace(/\\cossec(?![a-zA-Z])/g, '\\csc')
      .replace(/\\arcsen(?![a-zA-Z])/g, '\\arcsin')
      .replace(/\\arctg(?![a-zA-Z])/g, '\\arctan')
      .replace(/(?<!\\)%/g, '\\%')
      .trim();

    try {
      const html = katex.renderToString(expressao, {
        ...opcoes,
        throwOnError: false,
        displayMode: opcoes?.displayMode ?? true
      });
      if (html && html.includes('class="katex"')) {
        return html;
      }
    } catch {
      // Fallback abaixo garante a presença de .katex para o SunEditor
    }

    const textoEscapado = expressao
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `<span class="katex">${textoEscapado}</span>`;
  }
};

// Opções estáticas fora do componente para não recriar o objeto a cada renderização
const OPCOES_EDITOR = {
  height: 'auto',
  minHeight: '110px',
  popupDisplay: 'full',
  katex: { src: katexSeguro }, // Integra o renderizador seguro de LaTeX
  buttonList: [
    ['bold', 'underline', 'italic', 'strike'],
    ['fontColor', 'hiliteColor'],
    ['align', 'list'],
    ['table', 'link', 'image', 'math'], // 'math' é o botão de fórmulas
    ['fullScreen', 'codeView']
  ],
  resizingBar: true,
  showPathLabel: true,
  defaultStyle: 'font-family: var(--mantine-font-family, inherit); font-size: 14px;'
};

// Garante nós de texto editáveis (\u200B) antes e depois de cada fórmula .katex
// para que o cursor nunca fique preso dentro de contenteditable="false"
function garantirNosTextoAoRedorDeFormulas(core, moverCursorParaFinal = false) {
  try {
    const wysiwyg = core?.context?.element?.wysiwyg;
    if (!wysiwyg) return;

    const formulas = wysiwyg.querySelectorAll('.__se__katex, .katex[data-exp]');
    if (formulas.length === 0) return;

    formulas.forEach((katexEl) => {
      const parent = katexEl.parentNode;
      if (!parent) return;

      const ant = katexEl.previousSibling;
      if (!ant || (ant.nodeType === 1 && ant.getAttribute('contenteditable') === 'false')) {
        parent.insertBefore(document.createTextNode('\u200B'), katexEl);
      }

      const prox = katexEl.nextSibling;
      if (!prox || (prox.nodeType === 1 && prox.getAttribute('contenteditable') === 'false')) {
        parent.insertBefore(document.createTextNode('\u200B'), katexEl.nextSibling);
      }
    });

    if (moverCursorParaFinal) {
      const ultimaFormula = formulas[formulas.length - 1];
      const noTextoApos = ultimaFormula?.nextSibling;
      if (noTextoApos && noTextoApos.nodeType === 3) {
        core.setRange(noTextoApos, noTextoApos.textContent.length, noTextoApos, noTextoApos.textContent.length);
      }
      core.effectNode = null;
    }
  } catch (err) {
    console.warn('Aviso ao ajustar nós de texto ao redor de fórmulas:', err);
  }
}

function abrirDialogoKatex(core, katexEl) {
  if (!core || !katexEl || !core.plugins?.math || !core.plugins?.dialog) return;
  core.context.math._mathExp = katexEl;
  core.currentControllerName = 'math';
  core.plugins.dialog.open.call(core, 'math', true);
}

function selecionarFormulaKatex(core, katexEl) {
  if (!core || !katexEl || !core.plugins?.math?.call_controller) return;
  core.setRange(katexEl, 0, katexEl, 1);
  core.effectNode = katexEl;
  core.plugins.math.call_controller.call(core, katexEl);
}

function SunEditorWrapper({
  value,
  versaoConteudo = 0,
  onChange,
  placeholder = 'Digite aqui...',
  height = 'auto'
}) {
  const editorInstanceRef = useRef(null);
  const versaoAnteriorRef = useRef(versaoConteudo);

  useEffect(() => {
    if (versaoConteudo === versaoAnteriorRef.current) return;
    versaoAnteriorRef.current = versaoConteudo;
    if (editorInstanceRef.current) {
      try {
        editorInstanceRef.current.setContents(value || '');
        const core = editorInstanceRef.current.core;
        if (core) garantirNosTextoAoRedorDeFormulas(core, false);
      } catch (err) {
        console.warn('Erro ao atualizar conteúdo do SunEditor:', err);
      }
    }
  }, [value, versaoConteudo]);

  const registrarInstancia = useCallback((sunEditor) => {
    editorInstanceRef.current = sunEditor;
  }, []);

  const lidarComLoad = useCallback(() => {
    try {
      const core = editorInstanceRef.current?.core;
      if (!core) return;

      garantirNosTextoAoRedorDeFormulas(core, false);

      // Permite duplo-clique direto na fórmula para abrir a caixa de edição de LaTeX
      const wysiwyg = core.context?.element?.wysiwyg;
      if (wysiwyg) {
        wysiwyg.addEventListener('dblclick', (e) => {
          const katexEl = e.target?.closest?.('.__se__katex, .katex[data-exp]');
          if (katexEl) {
            e.preventDefault();
            e.stopPropagation();
            abrirDialogoKatex(core, katexEl);
          }
        });
      }
    } catch (err) {
      console.warn('Aviso no onLoad do SunEditor:', err);
    }
  }, []);

  // Como <span class="__se__katex"> tem contenteditable="false", o navegador não move a seleção
  // nativa para dentro dele ao clicar. Interceptamos o clique para ativar o menu de edição da fórmula.
  const lidarComClique = useCallback((e) => {
    try {
      const core = editorInstanceRef.current?.core;
      if (!core) return;

      garantirNosTextoAoRedorDeFormulas(core, false);

      const katexEl = e.target?.closest?.('.__se__katex, .katex[data-exp]');
      if (katexEl && core.plugins?.math?.call_controller) {
        e.preventDefault();
        selecionarFormulaKatex(core, katexEl);
        return false;
      }
    } catch (err) {
      console.warn('Aviso ao clicar em fórmula no SunEditor:', err);
    }
  }, []);

  return (
    <Editor
      getSunEditorInstance={registrarInstancia}
      onLoad={lidarComLoad}
      onClick={lidarComClique}
      setContents={value || ''}
      autoFocus={false}
      onChange={onChange}
      placeholder={placeholder}
      height={height}
      setOptions={OPCOES_EDITOR}
    />
  );
}

export default memo(SunEditorWrapper);