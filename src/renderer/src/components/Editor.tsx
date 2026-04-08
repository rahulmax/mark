import { useEditorStore } from '../store/editor-store'
import { WysiwygEditor } from './WysiwygEditor'

export function EditorPanel(): React.JSX.Element {
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const tabs = useEditorStore((s) => s.tabs)
  const editorMode = useEditorStore((s) => s.editorMode)
  const updateContent = useEditorStore((s) => s.updateContent)

  const activeTab = tabs.find((t) => t.id === activeTabId)

  if (!activeTab) {
    return (
      <div className="editor-empty">
        <p>Open a file to start editing</p>
      </div>
    )
  }

  if (editorMode === 'wysiwyg') {
    return (
      <WysiwygEditor
        key={activeTab.id}
        content={activeTab.content}
        onChange={(markdown) => updateContent(activeTab.id, markdown)}
      />
    )
  }

  // Source mode placeholder — will be implemented in Task 11
  return (
    <div className="editor-empty">
      <p>Source mode (coming soon)</p>
    </div>
  )
}
