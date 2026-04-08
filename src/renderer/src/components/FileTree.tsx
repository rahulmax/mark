import { useEffect, useState } from 'react'
import { useFileTreeStore } from '../store/file-tree-store'
import { useEditorStore } from '../store/editor-store'
import { useUIStore } from '../store/ui-store'

type FileNode = { name: string; path: string; isDirectory: boolean }

function FileTreeNode({ node, depth }: { node: FileNode; depth: number }): React.JSX.Element {
  const expandedPaths = useFileTreeStore((s) => s.expandedPaths)
  const toggleExpanded = useFileTreeStore((s) => s.toggleExpanded)
  const openTab = useEditorStore((s) => s.openTab)
  const [children, setChildren] = useState<FileNode[]>([])

  const isExpanded = expandedPaths.has(node.path)

  useEffect(() => {
    if (node.isDirectory && isExpanded) {
      window.api.readDir(node.path).then(setChildren)
    }
  }, [node.path, node.isDirectory, isExpanded])

  const handleClick = async (): Promise<void> => {
    if (node.isDirectory) {
      toggleExpanded(node.path)
    } else {
      const content = await window.api.readFile(node.path)
      openTab(node.path, content)
    }
  }

  return (
    <>
      <div
        className="file-tree-node"
        style={{ paddingLeft: `${12 + depth * 16}px` }}
        onClick={handleClick}
      >
        <span className="file-tree-icon">{node.isDirectory ? (isExpanded ? '▾' : '▸') : ''}</span>
        <span className="file-tree-name">{node.name}</span>
      </div>
      {node.isDirectory &&
        isExpanded &&
        children.map((child) => <FileTreeNode key={child.path} node={child} depth={depth + 1} />)}
    </>
  )
}

export function FileTree(): React.JSX.Element | null {
  const showFileTree = useUIStore((s) => s.showFileTree)
  const nodes = useFileTreeStore((s) => s.nodes)
  const workspaceRoot = useFileTreeStore((s) => s.workspaceRoot)
  const setWorkspaceRoot = useFileTreeStore((s) => s.setWorkspaceRoot)

  if (!showFileTree) return null

  const handleOpenFolder = async (): Promise<void> => {
    const path = await window.api.showOpenFolderDialog()
    if (path) setWorkspaceRoot(path)
  }

  return (
    <div className="file-tree">
      <div className="file-tree-header">Explorer</div>
      {!workspaceRoot ? (
        <div className="file-tree-empty">
          <button className="file-tree-open-btn" onClick={handleOpenFolder}>
            Open Folder
          </button>
        </div>
      ) : (
        <div className="file-tree-nodes">
          {nodes.map((node) => (
            <FileTreeNode key={node.path} node={node} depth={0} />
          ))}
        </div>
      )}
    </div>
  )
}
