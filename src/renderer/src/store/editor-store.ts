import { create } from 'zustand'

export interface Tab {
  id: string
  filePath: string
  content: string
  savedContent: string
  isDirty: boolean
}

export type EditorMode = 'wysiwyg' | 'source'

interface EditorState {
  tabs: Tab[]
  activeTabId: string | null
  editorMode: EditorMode
  closedTabs: Tab[]
  openTab: (filePath: string, content: string) => void
  closeTab: (id: string) => void
  setActiveTab: (id: string) => void
  updateContent: (id: string, content: string) => void
  markSaved: (id: string) => void
  toggleEditorMode: () => void
  reopenClosedTab: () => Tab | null
}

let nextId = 0
const generateId = (): string => `tab-${++nextId}`

export const useEditorStore = create<EditorState>((set, get) => ({
  tabs: [],
  activeTabId: null,
  editorMode: 'wysiwyg',
  closedTabs: [],

  openTab: (filePath, content) => {
    const existing = get().tabs.find((t) => t.filePath === filePath)
    if (existing) {
      set({ activeTabId: existing.id })
      return
    }
    const id = generateId()
    const tab: Tab = { id, filePath, content, savedContent: content, isDirty: false }
    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: id
    }))
  },

  closeTab: (id) => {
    const tab = get().tabs.find((t) => t.id === id)
    set((state) => {
      const remaining = state.tabs.filter((t) => t.id !== id)
      const newClosedTabs = tab ? [tab, ...state.closedTabs.slice(0, 9)] : state.closedTabs
      let newActiveId = state.activeTabId
      if (state.activeTabId === id) {
        const idx = state.tabs.findIndex((t) => t.id === id)
        newActiveId = remaining[Math.min(idx, remaining.length - 1)]?.id ?? null
      }
      return { tabs: remaining, activeTabId: newActiveId, closedTabs: newClosedTabs }
    })
  },

  setActiveTab: (id) => set({ activeTabId: id }),

  updateContent: (id, content) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, content, isDirty: content !== t.savedContent } : t
      )
    }))
  },

  markSaved: (id) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, savedContent: t.content, isDirty: false } : t
      )
    }))
  },

  toggleEditorMode: () => {
    set((state) => ({
      editorMode: state.editorMode === 'wysiwyg' ? 'source' : 'wysiwyg'
    }))
  },

  reopenClosedTab: () => {
    const [tab, ...rest] = get().closedTabs
    if (!tab) return null
    set({ closedTabs: rest })
    get().openTab(tab.filePath, tab.content)
    return tab
  }
}))
