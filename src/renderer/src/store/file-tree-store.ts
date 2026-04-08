import { create } from 'zustand'

export interface FileNode {
  name: string
  path: string
  isDirectory: boolean
  children?: FileNode[]
}

interface FileTreeState {
  workspaceRoot: string | null
  nodes: FileNode[]
  expandedPaths: Set<string>
  setWorkspaceRoot: (path: string) => Promise<void>
  toggleExpanded: (path: string) => Promise<void>
  refreshDir: (path: string) => Promise<FileNode[]>
}

export const useFileTreeStore = create<FileTreeState>((set, get) => ({
  workspaceRoot: null,
  nodes: [],
  expandedPaths: new Set(),

  setWorkspaceRoot: async (path) => {
    const nodes = await window.api.readDir(path)
    set({ workspaceRoot: path, nodes, expandedPaths: new Set() })
  },

  toggleExpanded: async (path) => {
    const expanded = new Set(get().expandedPaths)
    if (expanded.has(path)) {
      expanded.delete(path)
    } else {
      expanded.add(path)
      await get().refreshDir(path)
    }
    set({ expandedPaths: expanded })
  },

  refreshDir: async (path) => {
    return window.api.readDir(path)
  }
}))
