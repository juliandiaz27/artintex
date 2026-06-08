import { useMemo } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { descripcionParaEditor, descripcionVacia } from '../../utils/descripcion';

interface DescripcionEditorProps {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

const TOOLBAR = [
  [{ header: [2, 3, false] }],
  ['bold', 'italic', 'underline'],
  [{ list: 'ordered' }, { list: 'bullet' }],
  ['link'],
  ['clean'],
];

export function DescripcionEditor({
  value,
  onChange,
  disabled = false,
  placeholder = 'Características, especificaciones, usos recomendados...',
}: DescripcionEditorProps) {
  const modules = useMemo(
    () => ({
      toolbar: TOOLBAR,
      clipboard: { matchVisual: false },
    }),
    []
  );

  const formats = ['header', 'bold', 'italic', 'underline', 'list', 'bullet', 'link'];

  const html = descripcionParaEditor(value);

  const handleChange = (content: string) => {
    onChange(descripcionVacia(content) ? '' : content);
  };

  return (
    <div className="descripcion-editor">
      <ReactQuill
        theme="snow"
        value={html}
        onChange={handleChange}
        modules={modules}
        formats={formats}
        readOnly={disabled}
        placeholder={placeholder}
      />
      <style>{`
        .descripcion-editor .ql-toolbar {
          border-color: #8c8f94;
          border-radius: 2px 2px 0 0;
          background: #f6f7f7;
          font-family: inherit;
        }
        .descripcion-editor .ql-container {
          border-color: #8c8f94;
          border-radius: 0 0 2px 2px;
          font-size: 14px;
          min-height: 220px;
        }
        .descripcion-editor .ql-editor {
          min-height: 200px;
          line-height: 1.6;
        }
        .descripcion-editor .ql-editor.ql-blank::before {
          color: #646970;
          font-style: normal;
        }
      `}</style>
    </div>
  );
}
