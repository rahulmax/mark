import { useEditorStore } from '../store/editor-store'

export function StatusBar(): React.JSX.Element {
  const editorMode = useEditorStore((s) => s.editorMode)
  const toggleEditorMode = useEditorStore((s) => s.toggleEditorMode)

  return (
    <div className="status-bar">
      <span className="status-left">
        <span>Ln 1, Col 1</span>
      </span>
      <span className="status-right">
        <span>UTF-8</span>
        <span>Markdown</span>
        <button className="status-mode" onClick={toggleEditorMode}>
          {editorMode === 'wysiwyg' ? 'WYSIWYG' : 'Source'}
        </button>
      </span>
    </div>
  )
}
