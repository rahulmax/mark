import { useEffect } from 'react'
import { useEditorStore } from '../store/editor-store'
import { useUIStore } from '../store/ui-store'

export function useKeybindings(): void {
  const toggleEditorMode = useEditorStore((s) => s.toggleEditorMode)
  const closeTab = useEditorStore((s) => s.closeTab)
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const reopenClosedTab = useEditorStore((s) => s.reopenClosedTab)
  const toggleFileTree = useUIStore((s) => s.toggleFileTree)
  const toggleOutline = useUIStore((s) => s.toggleOutline)
  const toggleCommandPalette = useUIStore((s) => s.toggleCommandPalette)

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      const mod = e.metaKey || e.ctrlKey

      // Cmd+E — toggle WYSIWYG/Source
      if (mod && e.key === 'e' && !e.shiftKey) {
        e.preventDefault()
        toggleEditorMode()
        return
      }

      // Cmd+/ — toggle WYSIWYG/Source (alias)
      if (mod && e.key === '/') {
        e.preventDefault()
        toggleEditorMode()
        return
      }

      // Cmd+\ — toggle file tree
      if (mod && e.key === '\\') {
        e.preventDefault()
        toggleFileTree()
        return
      }

      // Cmd+Shift+L — toggle outline
      if (mod && e.shiftKey && e.key === 'L') {
        e.preventDefault()
        toggleOutline()
        return
      }

      // Cmd+P — command palette
      if (mod && e.key === 'p' && !e.shiftKey) {
        e.preventDefault()
        toggleCommandPalette()
        return
      }

      // Cmd+W — close tab
      if (mod && e.key === 'w' && !e.shiftKey) {
        e.preventDefault()
        if (activeTabId) closeTab(activeTabId)
        return
      }

      // Cmd+Shift+T — reopen closed tab
      if (mod && e.shiftKey && e.key === 'T') {
        e.preventDefault()
        reopenClosedTab()
        return
      }

      // Cmd+N — new file
      if (mod && e.key === 'n' && !e.shiftKey) {
        e.preventDefault()
        const openTab = useEditorStore.getState().openTab
        openTab('Untitled.md', '')
        return
      }

      // Cmd+S — save file
      if (mod && e.key === 's' && !e.shiftKey) {
        e.preventDefault()
        const state = useEditorStore.getState()
        const tab = state.tabs.find((t) => t.id === state.activeTabId)
        if (tab && tab.isDirty && !tab.filePath.startsWith('Untitled')) {
          window.api.writeFile(tab.filePath, tab.content).then(() => {
            state.markSaved(tab.id)
          })
        }
        return
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [
    toggleEditorMode,
    closeTab,
    activeTabId,
    reopenClosedTab,
    toggleFileTree,
    toggleOutline,
    toggleCommandPalette
  ])
}
