import { useEditorStore } from '../store/editor-store'
import { WysiwygEditor } from './WysiwygEditor'
import { SourceEditor } from './SourceEditor'
import { Welcome } from './Welcome'

export function EditorPanel(): React.JSX.Element {
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const tabs = useEditorStore((s) => s.tabs)
  const editorMode = useEditorStore((s) => s.editorMode)
  const updateContent = useEditorStore((s) => s.updateContent)

  const activeTab = tabs.find((t) => t.id === activeTabId)

  if (!activeTab) {
    return <Welcome />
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

  return (
    <SourceEditor
      key={`source-${activeTab.id}`}
      content={activeTab.content}
      onChange={(value) => updateContent(activeTab.id, value)}
    />
  )
}
