import React from 'react';
import SunEditor from 'suneditor-react';
import 'suneditor/dist/css/suneditor.min.css';
import katex from 'katex';
import 'katex/dist/katex.min.css';

// Trata a divergência de exportação ESM/CJS do Vite
const Editor = typeof SunEditor === 'function' ? SunEditor : (SunEditor.default || SunEditor);

export default function SunEditorWrapper({ value, onChange, placeholder = 'Digite aqui...' }) {
  return (
    <Editor
      setContents={value || ''}
      onChange={onChange}
      placeholder={placeholder}
      setOptions={{
        height: '180px',
        katex: katex, // Integra o renderizador de LaTeX
        buttonList: [
          ['bold', 'underline', 'italic', 'strike'],
          ['fontColor', 'hiliteColor'],
          ['align', 'list'],
          ['table', 'link', 'image', 'math'], // 'math' é o botão de fórmulas
          ['fullScreen', 'codeView']
        ],
        resizingBar: false,
        showPathLabel: false,
        defaultStyle: 'font-family: inherit; font-size: 14px;'
      }}
    />
  );
}