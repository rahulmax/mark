import { useEditorStore } from '../store/editor-store'
import { basename, dirname } from 'pathe'

export function Titlebar(): React.JSX.Element {
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const tabs = useEditorStore((s) => s.tabs)
  const activeTab = tabs.find((t) => t.id === activeTabId)

  const title = activeTab
    ? `${basename(activeTab.filePath)}${activeTab.isDirty ? ' — Edited' : ''} — ${dirname(activeTab.filePath)}`
    : 'Mark'

  return (
    <div className="titlebar">
      <div className="titlebar-drag" />
      <span className="titlebar-title">{title}</span>
    </div>
  )
}
