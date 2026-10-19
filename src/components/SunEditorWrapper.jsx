import { memo } from 'react';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import katex from 'katex';
import 'katex/dist/katex.min.css';

// Trata a divergência de exportação ESM/CJS do Vite
const Editor = typeof SunEditor === 'function' ? SunEditor : (SunEditor.default || SunEditor);

// Opções estáticas fora do componente para não recriar o objeto a cada renderização
const OPCOES_EDITOR = {
  height: 'auto',
  minHeight: '110px',
  katex: katex, // Integra o renderizador de LaTeX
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

function SunEditorWrapper({ value, onChange, placeholder = 'Digite aqui...', height = 'auto' }) {
  return (
    <Editor
      setContents={value || ''}
      onChange={onChange}
      placeholder={placeholder}
      height={height}
      setOptions={OPCOES_EDITOR}
    />
  );
}

export default memo(SunEditorWrapper);