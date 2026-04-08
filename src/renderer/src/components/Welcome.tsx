import { useEffect, useState } from 'react'
import { useEditorStore } from '../store/editor-store'
import { useFileTreeStore } from '../store/file-tree-store'
import { basename, dirname } from 'pathe'

export function Welcome(): React.JSX.Element {
  const [recentFiles, setRecentFiles] = useState<string[]>([])
  const openTab = useEditorStore((s) => s.openTab)
  const setWorkspaceRoot = useFileTreeStore((s) => s.setWorkspaceRoot)

  useEffect(() => {
    window.api.getRecentFiles().then(setRecentFiles)
  }, [])

  const handleOpenFile = async (): Promise<void> => {
    const filePath = await window.api.showOpenDialog({
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }]
    })
    if (filePath) {
      const content = await window.api.readFile(filePath)
      openTab(filePath, content)
      window.api.addRecentFile(filePath)
    }
  }

  const handleOpenFolder = async (): Promise<void> => {
    const path = await window.api.showOpenFolderDialog()
    if (path) setWorkspaceRoot(path)
  }

  const handleOpenRecent = async (filePath: string): Promise<void> => {
    const content = await window.api.readFile(filePath)
    openTab(filePath, content)
    window.api.addRecentFile(filePath)
  }

  return (
    <div className="welcome">
      <div className="welcome-content">
        <h1 className="welcome-title">Mark</h1>
        <p className="welcome-subtitle">Lightweight Markdown Editor</p>

        <div className="welcome-actions">
          <button className="welcome-btn" onClick={() => openTab('Untitled.md', '')}>
            New File
          </button>
          <button className="welcome-btn" onClick={handleOpenFile}>
            Open File
          </button>
          <button className="welcome-btn" onClick={handleOpenFolder}>
            Open Folder
          </button>
        </div>

        {recentFiles.length > 0 && (
          <div className="welcome-recent">
            <h3 className="welcome-recent-title">Recent</h3>
            {recentFiles.slice(0, 8).map((filePath) => (
              <button
                key={filePath}
                className="welcome-recent-item"
                onClick={() => handleOpenRecent(filePath)}
              >
                <span className="welcome-recent-name">{basename(filePath)}</span>
                <span className="welcome-recent-path">{dirname(filePath)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
