import { useEffect, useRef } from 'react'
import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'
import { EditorPanel } from './components/Editor'
import { FileTree } from './components/FileTree'
import { Outline } from './components/Outline'
import { useKeybindings } from './hooks/use-keybindings'
import { useEditorStore } from './store/editor-store'
import { useUIStore } from './store/ui-store'
import { CommandPalette } from './components/CommandPalette'

export function App(): React.JSX.Element {
  useKeybindings()

  const tabs = useEditorStore((s) => s.tabs)
  const markSaved = useEditorStore((s) => s.markSaved)
  const theme = useUIStore((s) => s.theme)
  const setTheme = useUIStore((s) => s.setTheme)
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout>>(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    window.api.getSystemTheme().then(setTheme)
    const unsub = window.api.onThemeChanged(setTheme)
    return unsub
  }, [setTheme])

  useEffect(() => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)

    autoSaveTimerRef.current = setTimeout(() => {
      tabs.forEach((tab) => {
        if (tab.isDirty && !tab.filePath.startsWith('Untitled')) {
          window.api.writeFile(tab.filePath, tab.content).then(() => {
            markSaved(tab.id)
          })
        }
      })
    }, 2000)

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [tabs, markSaved])

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Titlebar />
      <TabBar />
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <FileTree />
        <EditorPanel />
        <Outline />
      </div>
      <StatusBar />
      <CommandPalette />
    </div>
  )
}
