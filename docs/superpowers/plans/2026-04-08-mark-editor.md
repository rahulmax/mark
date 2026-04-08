# Mark Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a lightweight, cross-platform Markdown editor with Typora-style WYSIWYG inline rendering, source mode toggle, file tree, tabs, theming, and export.

**Architecture:** Electron two-process app. Renderer is a React app using Milkdown (ProseMirror + remark) for WYSIWYG editing and CodeMirror 6 for source mode. Main process handles file I/O, window management, theming, and export via IPC. Zustand manages renderer state.

**Tech Stack:** Electron (electron-vite), React, TypeScript, Milkdown, CodeMirror 6, Zustand, KaTeX, Mermaid, highlight.js, pnpm

**Spec:** `docs/superpowers/specs/2026-04-08-mark-editor-design.md`

---

## File Structure

```
mark/
├── electron.vite.config.ts
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── tsconfig.web.json
├── src/
│   ├── main/
│   │   ├── index.ts                    # App entry, window creation, single-instance lock
│   │   ├── menu.ts                     # Native menu bar (macOS/Windows)
│   │   ├── ipc-handlers.ts             # All IPC handler registrations
│   │   ├── file-service.ts             # Read/write/watch files, recent files
│   │   ├── export-service.ts           # PDF, HTML, DOCX export
│   │   └── theme-service.ts            # Load themes from ~/.mark/themes/
│   ├── preload/
│   │   ├── index.ts                    # contextBridge exposing API to renderer
│   │   └── index.d.ts                  # Type declarations for window.api
│   └── renderer/
│       ├── index.html
│       ├── src/
│       │   ├── main.tsx                # React entry
│       │   ├── App.tsx                 # Root layout: titlebar + tabs + panels + statusbar
│       │   ├── store/
│       │   │   ├── editor-store.ts     # Active file, tabs, dirty state, editor mode
│       │   │   ├── file-tree-store.ts  # Workspace root, file tree nodes
│       │   │   └── ui-store.ts         # Panel visibility, theme, preferences
│       │   ├── components/
│       │   │   ├── Titlebar.tsx         # Custom frameless titlebar
│       │   │   ├── TabBar.tsx           # File tabs
│       │   │   ├── FileTree.tsx         # Collapsible sidebar file explorer
│       │   │   ├── Outline.tsx          # Document heading TOC
│       │   │   ├── StatusBar.tsx        # Line/col, encoding, mode
│       │   │   ├── Editor.tsx           # Switches between WYSIWYG and Source
│       │   │   ├── WysiwygEditor.tsx    # Milkdown editor wrapper
│       │   │   ├── SourceEditor.tsx     # CodeMirror 6 wrapper
│       │   │   ├── Welcome.tsx          # Empty-state welcome screen
│       │   │   └── CommandPalette.tsx   # Fuzzy command search overlay
│       │   ├── hooks/
│       │   │   ├── use-editor-sync.ts   # Sync Markdown between WYSIWYG ↔ Source
│       │   │   └── use-keybindings.ts   # Global keyboard shortcut handler
│       │   └── styles/
│       │       ├── global.css           # Base styles, CSS custom properties
│       │       └── themes/
│       │           ├── light.css        # Light theme
│       │           └── dark.css         # Dark theme
│       └── public/
├── resources/                           # App icons
└── tests/
    ├── main/
    │   ├── file-service.test.ts
    │   └── export-service.test.ts
    └── renderer/
        ├── editor-store.test.ts
        ├── file-tree-store.test.ts
        └── ui-store.test.ts
```

---

## Phase 1: Scaffold & Core Shell

### Task 1: Scaffold Electron project with electron-vite

**Files:**
- Create: `package.json`, `electron.vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json`
- Create: `src/main/index.ts`, `src/preload/index.ts`, `src/preload/index.d.ts`
- Create: `src/renderer/index.html`, `src/renderer/src/main.tsx`, `src/renderer/src/App.tsx`

- [ ] **Step 1: Scaffold the project**

```bash
cd /Users/rahul/Projects/mark
pnpm create @quick-start/electron . --template react-ts
```

If the scaffold asks questions, choose: React, TypeScript.

- [ ] **Step 2: Install additional dependencies**

```bash
pnpm add zustand
pnpm add -D @types/node
```

- [ ] **Step 3: Verify the scaffold runs**

```bash
pnpm dev
```

Expected: Electron window opens with default React template content. Close the window.

- [ ] **Step 4: Clean up scaffold boilerplate**

Replace `src/renderer/src/App.tsx` with a minimal shell:

```tsx
export function App() {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: '38px', background: '#181818', WebkitAppRegion: 'drag' as any }} />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>
        Mark
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Configure frameless window**

In `src/main/index.ts`, find the `new BrowserWindow` call and update options:

```ts
const mainWindow = new BrowserWindow({
  width: 1200,
  height: 800,
  titleBarStyle: 'hiddenInset',
  trafficLightPosition: { x: 16, y: 12 },
  backgroundColor: '#1e1e1e',
  webPreferences: {
    preload: join(__dirname, '../preload/index.js'),
    sandbox: false
  }
})
```

- [ ] **Step 6: Verify frameless window**

```bash
pnpm dev
```

Expected: Frameless Electron window with native traffic lights on macOS, "Mark" centered in a dark background. Close the window.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: scaffold Electron project with electron-vite React+TS"
```

---

### Task 2: Preload API and IPC foundation

**Files:**
- Create: `src/main/ipc-handlers.ts`
- Modify: `src/preload/index.ts`
- Create: `src/preload/index.d.ts`
- Modify: `src/main/index.ts`

- [ ] **Step 1: Define the preload API types**

Create `src/preload/index.d.ts`:

```ts
export interface MarkAPI {
  readFile: (filePath: string) => Promise<string>
  writeFile: (filePath: string, content: string) => Promise<void>
  readDir: (dirPath: string) => Promise<FileNode[]>
  showOpenDialog: (options: OpenDialogOptions) => Promise<string | null>
  showOpenFolderDialog: () => Promise<string | null>
  onFileChanged: (callback: (filePath: string) => void) => () => void
  getRecentFiles: () => Promise<string[]>
  addRecentFile: (filePath: string) => Promise<void>
  getPlatform: () => string
}

export interface FileNode {
  name: string
  path: string
  isDirectory: boolean
  children?: FileNode[]
}

export interface OpenDialogOptions {
  filters?: { name: string; extensions: string[] }[]
  defaultPath?: string
}

declare global {
  interface Window {
    api: MarkAPI
  }
}
```

- [ ] **Step 2: Implement the preload bridge**

Replace `src/preload/index.ts`:

```ts
import { contextBridge, ipcRenderer } from 'electron'
import type { MarkAPI } from './index.d'

const api: MarkAPI = {
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke('file:write', filePath, content),
  readDir: (dirPath) => ipcRenderer.invoke('file:readDir', dirPath),
  showOpenDialog: (options) => ipcRenderer.invoke('dialog:openFile', options),
  showOpenFolderDialog: () => ipcRenderer.invoke('dialog:openFolder'),
  onFileChanged: (callback) => {
    const handler = (_event: unknown, filePath: string) => callback(filePath)
    ipcRenderer.on('file:changed', handler)
    return () => ipcRenderer.removeListener('file:changed', handler)
  },
  getRecentFiles: () => ipcRenderer.invoke('recent:get'),
  addRecentFile: (filePath) => ipcRenderer.invoke('recent:add', filePath),
  getPlatform: () => process.platform
}

contextBridge.exposeInMainWorld('api', api)
```

- [ ] **Step 3: Create IPC handlers skeleton**

Create `src/main/ipc-handlers.ts`:

```ts
import { ipcMain, dialog, BrowserWindow } from 'electron'
import { readFile, writeFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { FileNode } from '../preload/index.d'

export function registerIpcHandlers() {
  ipcMain.handle('file:read', async (_event, filePath: string) => {
    return readFile(filePath, 'utf-8')
  })

  ipcMain.handle('file:write', async (_event, filePath: string, content: string) => {
    await writeFile(filePath, content, 'utf-8')
  })

  ipcMain.handle('file:readDir', async (_event, dirPath: string): Promise<FileNode[]> => {
    const entries = await readdir(dirPath, { withFileTypes: true })
    const nodes: FileNode[] = []
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      nodes.push({
        name: entry.name,
        path: join(dirPath, entry.name),
        isDirectory: entry.isDirectory()
      })
    }
    return nodes.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
      return a.name.localeCompare(b.name)
    })
  })

  ipcMain.handle('dialog:openFile', async (_event, options) => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: options?.filters ?? [{ name: 'Markdown', extensions: ['md', 'markdown'] }]
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle('dialog:openFolder', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory']
    })
    return result.canceled ? null : result.filePaths[0]
  })
}
```

- [ ] **Step 4: Register IPC handlers in main**

In `src/main/index.ts`, import and call:

```ts
import { registerIpcHandlers } from './ipc-handlers'

// Call before creating the window, inside the app.whenReady() block:
registerIpcHandlers()
```

- [ ] **Step 5: Verify IPC works**

```bash
pnpm dev
```

Open DevTools in the Electron window (Cmd+Shift+I) and run in console:

```js
await window.api.showOpenFolderDialog()
```

Expected: Native folder picker opens. Select a folder, see the path returned.

- [ ] **Step 6: Commit**

```bash
git add src/main/ipc-handlers.ts src/preload/index.ts src/preload/index.d.ts src/main/index.ts
git commit -m "feat: add preload API and IPC handlers for file operations"
```

---

## Phase 2: Zustand Stores

### Task 3: Editor store

**Files:**
- Create: `src/renderer/src/store/editor-store.ts`
- Create: `tests/renderer/editor-store.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/renderer/editor-store.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { useEditorStore } from '../../src/renderer/src/store/editor-store'

describe('editor-store', () => {
  beforeEach(() => {
    useEditorStore.setState({
      tabs: [],
      activeTabId: null,
      editorMode: 'wysiwyg'
    })
  })

  it('opens a new tab', () => {
    const { openTab } = useEditorStore.getState()
    openTab('/path/to/file.md', '# Hello\n\nWorld')

    const state = useEditorStore.getState()
    expect(state.tabs).toHaveLength(1)
    expect(state.tabs[0].filePath).toBe('/path/to/file.md')
    expect(state.tabs[0].content).toBe('# Hello\n\nWorld')
    expect(state.tabs[0].isDirty).toBe(false)
    expect(state.activeTabId).toBe(state.tabs[0].id)
  })

  it('does not duplicate tabs for the same file', () => {
    const { openTab } = useEditorStore.getState()
    openTab('/path/to/file.md', '# Hello')
    openTab('/path/to/file.md', '# Hello')

    const state = useEditorStore.getState()
    expect(state.tabs).toHaveLength(1)
  })

  it('switches active tab', () => {
    const { openTab, setActiveTab } = useEditorStore.getState()
    openTab('/path/a.md', 'A')
    openTab('/path/b.md', 'B')

    const tabA = useEditorStore.getState().tabs[0]
    setActiveTab(tabA.id)

    expect(useEditorStore.getState().activeTabId).toBe(tabA.id)
  })

  it('closes a tab', () => {
    const { openTab, closeTab } = useEditorStore.getState()
    openTab('/path/a.md', 'A')
    openTab('/path/b.md', 'B')

    const tabA = useEditorStore.getState().tabs[0]
    closeTab(tabA.id)

    const state = useEditorStore.getState()
    expect(state.tabs).toHaveLength(1)
    expect(state.tabs[0].filePath).toBe('/path/b.md')
  })

  it('marks tab as dirty on content update', () => {
    const { openTab, updateContent } = useEditorStore.getState()
    openTab('/path/a.md', 'original')

    const tab = useEditorStore.getState().tabs[0]
    updateContent(tab.id, 'modified')

    const updated = useEditorStore.getState().tabs[0]
    expect(updated.content).toBe('modified')
    expect(updated.isDirty).toBe(true)
  })

  it('marks tab as clean after save', () => {
    const { openTab, updateContent, markSaved } = useEditorStore.getState()
    openTab('/path/a.md', 'original')

    const tab = useEditorStore.getState().tabs[0]
    updateContent(tab.id, 'modified')
    markSaved(tab.id)

    expect(useEditorStore.getState().tabs[0].isDirty).toBe(false)
  })

  it('toggles editor mode', () => {
    const { toggleEditorMode } = useEditorStore.getState()
    expect(useEditorStore.getState().editorMode).toBe('wysiwyg')

    toggleEditorMode()
    expect(useEditorStore.getState().editorMode).toBe('source')

    toggleEditorMode()
    expect(useEditorStore.getState().editorMode).toBe('wysiwyg')
  })
})
```

- [ ] **Step 2: Install vitest and run test to verify it fails**

```bash
pnpm add -D vitest
```

Add to `package.json` scripts: `"test": "vitest run"`, `"test:watch": "vitest"`

```bash
pnpm test -- tests/renderer/editor-store.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement the editor store**

Create `src/renderer/src/store/editor-store.ts`:

```ts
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
const generateId = () => `tab-${++nextId}`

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
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm test -- tests/renderer/editor-store.test.ts
```

Expected: All 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/store/editor-store.ts tests/renderer/editor-store.test.ts package.json
git commit -m "feat: add editor store with tabs, dirty tracking, and mode toggle"
```

---

### Task 4: UI store

**Files:**
- Create: `src/renderer/src/store/ui-store.ts`
- Create: `tests/renderer/ui-store.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/renderer/ui-store.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { useUIStore } from '../../src/renderer/src/store/ui-store'

describe('ui-store', () => {
  beforeEach(() => {
    useUIStore.setState({
      showFileTree: true,
      showOutline: false,
      theme: 'dark',
      commandPaletteOpen: false
    })
  })

  it('toggles file tree visibility', () => {
    const { toggleFileTree } = useUIStore.getState()
    toggleFileTree()
    expect(useUIStore.getState().showFileTree).toBe(false)
    toggleFileTree()
    expect(useUIStore.getState().showFileTree).toBe(true)
  })

  it('toggles outline visibility', () => {
    const { toggleOutline } = useUIStore.getState()
    toggleOutline()
    expect(useUIStore.getState().showOutline).toBe(true)
  })

  it('sets theme', () => {
    const { setTheme } = useUIStore.getState()
    setTheme('light')
    expect(useUIStore.getState().theme).toBe('light')
  })

  it('toggles command palette', () => {
    const { toggleCommandPalette } = useUIStore.getState()
    toggleCommandPalette()
    expect(useUIStore.getState().commandPaletteOpen).toBe(true)
    toggleCommandPalette()
    expect(useUIStore.getState().commandPaletteOpen).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test -- tests/renderer/ui-store.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement the UI store**

Create `src/renderer/src/store/ui-store.ts`:

```ts
import { create } from 'zustand'

interface UIState {
  showFileTree: boolean
  showOutline: boolean
  theme: 'light' | 'dark'
  commandPaletteOpen: boolean
  toggleFileTree: () => void
  toggleOutline: () => void
  setTheme: (theme: 'light' | 'dark') => void
  toggleCommandPalette: () => void
}

export const useUIStore = create<UIState>((set) => ({
  showFileTree: true,
  showOutline: false,
  theme: 'dark',
  commandPaletteOpen: false,

  toggleFileTree: () => set((s) => ({ showFileTree: !s.showFileTree })),
  toggleOutline: () => set((s) => ({ showOutline: !s.showOutline })),
  setTheme: (theme) => set({ theme }),
  toggleCommandPalette: () => set((s) => ({ commandPaletteOpen: !s.commandPaletteOpen }))
}))
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm test -- tests/renderer/ui-store.test.ts
```

Expected: All 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/store/ui-store.ts tests/renderer/ui-store.test.ts
git commit -m "feat: add UI store for panel visibility and theme state"
```

---

### Task 5: File tree store

**Files:**
- Create: `src/renderer/src/store/file-tree-store.ts`
- Create: `tests/renderer/file-tree-store.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/renderer/file-tree-store.test.ts`:

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useFileTreeStore } from '../../src/renderer/src/store/file-tree-store'

// Mock window.api
const mockApi = {
  readDir: vi.fn()
}

Object.defineProperty(globalThis, 'window', {
  value: { api: mockApi },
  writable: true
})

describe('file-tree-store', () => {
  beforeEach(() => {
    useFileTreeStore.setState({
      workspaceRoot: null,
      nodes: [],
      expandedPaths: new Set()
    })
    vi.clearAllMocks()
  })

  it('sets workspace root and loads top-level nodes', async () => {
    mockApi.readDir.mockResolvedValue([
      { name: 'docs', path: '/project/docs', isDirectory: true },
      { name: 'README.md', path: '/project/README.md', isDirectory: false }
    ])

    await useFileTreeStore.getState().setWorkspaceRoot('/project')

    const state = useFileTreeStore.getState()
    expect(state.workspaceRoot).toBe('/project')
    expect(state.nodes).toHaveLength(2)
    expect(state.nodes[0].name).toBe('docs')
  })

  it('toggles directory expansion', async () => {
    mockApi.readDir.mockResolvedValue([])

    const { toggleExpanded } = useFileTreeStore.getState()
    await toggleExpanded('/project/docs')

    expect(useFileTreeStore.getState().expandedPaths.has('/project/docs')).toBe(true)

    await toggleExpanded('/project/docs')
    expect(useFileTreeStore.getState().expandedPaths.has('/project/docs')).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm test -- tests/renderer/file-tree-store.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 3: Implement the file tree store**

Create `src/renderer/src/store/file-tree-store.ts`:

```ts
import { create } from 'zustand'
import type { FileNode } from '../../../preload/index.d'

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
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm test -- tests/renderer/file-tree-store.test.ts
```

Expected: All 2 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/store/file-tree-store.ts tests/renderer/file-tree-store.test.ts
git commit -m "feat: add file tree store with workspace root and directory expansion"
```

---

## Phase 3: Core UI Components

### Task 6: Global styles and CSS custom properties

**Files:**
- Create: `src/renderer/src/styles/global.css`
- Create: `src/renderer/src/styles/themes/dark.css`
- Create: `src/renderer/src/styles/themes/light.css`

- [ ] **Step 1: Create global CSS with custom properties**

Create `src/renderer/src/styles/global.css`:

```css
@import './themes/dark.css';

*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html, body, #root {
  height: 100%;
  overflow: hidden;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  font-size: 14px;
  color: var(--text-primary);
  background: var(--bg-primary);
  -webkit-font-smoothing: antialiased;
}

::selection {
  background: var(--selection);
}

::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: var(--scrollbar-thumb);
  border-radius: 4px;
}

::-webkit-scrollbar-thumb:hover {
  background: var(--scrollbar-thumb-hover);
}
```

- [ ] **Step 2: Create dark theme**

Create `src/renderer/src/styles/themes/dark.css`:

```css
:root {
  --bg-primary: #1e1e1e;
  --bg-secondary: #181818;
  --bg-tertiary: #252526;
  --bg-hover: rgba(255, 255, 255, 0.05);
  --bg-active: rgba(255, 255, 255, 0.08);

  --border: #2a2a2a;
  --border-subtle: #222;

  --text-primary: #d4d4d4;
  --text-secondary: #888;
  --text-muted: #555;
  --text-accent: #6ab0f3;

  --selection: rgba(106, 176, 243, 0.25);
  --scrollbar-thumb: rgba(255, 255, 255, 0.15);
  --scrollbar-thumb-hover: rgba(255, 255, 255, 0.25);

  --tab-active-bg: var(--bg-primary);
  --tab-inactive-bg: var(--bg-secondary);

  --titlebar-bg: var(--bg-secondary);
  --statusbar-bg: var(--bg-secondary);
  --sidebar-bg: var(--bg-secondary);

  --editor-bg: var(--bg-primary);
  --editor-font: 'Georgia', 'Times New Roman', serif;
  --editor-font-size: 16px;
  --editor-line-height: 1.7;
  --editor-max-width: 800px;
  --editor-padding-x: 64px;
  --editor-padding-y: 40px;

  --heading-color: #e0e0e0;
  --code-bg: #161616;
  --code-border: #2a2a2a;
  --link-color: #6ab0f3;
}
```

- [ ] **Step 3: Create light theme**

Create `src/renderer/src/styles/themes/light.css`:

```css
:root[data-theme='light'] {
  --bg-primary: #ffffff;
  --bg-secondary: #f5f5f5;
  --bg-tertiary: #ebebeb;
  --bg-hover: rgba(0, 0, 0, 0.04);
  --bg-active: rgba(0, 0, 0, 0.06);

  --border: #e0e0e0;
  --border-subtle: #eee;

  --text-primary: #333;
  --text-secondary: #666;
  --text-muted: #999;
  --text-accent: #2563eb;

  --selection: rgba(37, 99, 235, 0.2);
  --scrollbar-thumb: rgba(0, 0, 0, 0.15);
  --scrollbar-thumb-hover: rgba(0, 0, 0, 0.3);

  --tab-active-bg: var(--bg-primary);
  --tab-inactive-bg: var(--bg-secondary);

  --titlebar-bg: var(--bg-secondary);
  --statusbar-bg: var(--bg-secondary);
  --sidebar-bg: var(--bg-secondary);

  --editor-bg: var(--bg-primary);
  --editor-font: 'Georgia', 'Times New Roman', serif;
  --editor-font-size: 16px;
  --editor-line-height: 1.7;
  --editor-max-width: 800px;
  --editor-padding-x: 64px;
  --editor-padding-y: 40px;

  --heading-color: #111;
  --code-bg: #f5f5f5;
  --code-border: #e0e0e0;
  --link-color: #2563eb;
}
```

- [ ] **Step 4: Import global styles in main.tsx**

In `src/renderer/src/main.tsx`, add at the top:

```ts
import './styles/global.css'
import './styles/themes/light.css'
```

- [ ] **Step 5: Verify styles load**

```bash
pnpm dev
```

Expected: Dark background, no default margins, scrollbars styled. Close window.

- [ ] **Step 6: Commit**

```bash
git add src/renderer/src/styles/
git commit -m "feat: add global styles and dark/light theme CSS custom properties"
```

---

### Task 7: Titlebar component

**Files:**
- Create: `src/renderer/src/components/Titlebar.tsx`
- Modify: `src/renderer/src/App.tsx`

- [ ] **Step 1: Create the Titlebar component**

Create `src/renderer/src/components/Titlebar.tsx`:

```tsx
import { useEditorStore } from '../store/editor-store'
import { basename, dirname } from 'pathe'

export function Titlebar() {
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
```

- [ ] **Step 2: Add Titlebar styles to global.css**

Append to `src/renderer/src/styles/global.css`:

```css
.titlebar {
  height: 38px;
  background: var(--titlebar-bg);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
}

.titlebar-drag {
  position: absolute;
  inset: 0;
  -webkit-app-region: drag;
}

.titlebar-title {
  font-size: 13px;
  color: var(--text-muted);
  pointer-events: none;
  z-index: 1;
}
```

- [ ] **Step 3: Install pathe and wire into App**

```bash
pnpm add pathe
```

Update `src/renderer/src/App.tsx`:

```tsx
import { Titlebar } from './components/Titlebar'

export function App() {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Titlebar />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Editor area
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Verify titlebar renders**

```bash
pnpm dev
```

Expected: Dark titlebar with "Mark" centered, draggable area works. Close window.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/Titlebar.tsx src/renderer/src/App.tsx src/renderer/src/styles/global.css package.json pnpm-lock.yaml
git commit -m "feat: add frameless titlebar with active file display"
```

---

### Task 8: TabBar component

**Files:**
- Create: `src/renderer/src/components/TabBar.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles/global.css`

- [ ] **Step 1: Create the TabBar component**

Create `src/renderer/src/components/TabBar.tsx`:

```tsx
import { useEditorStore } from '../store/editor-store'
import { basename } from 'pathe'

export function TabBar() {
  const tabs = useEditorStore((s) => s.tabs)
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const setActiveTab = useEditorStore((s) => s.setActiveTab)
  const closeTab = useEditorStore((s) => s.closeTab)

  if (tabs.length === 0) return null

  return (
    <div className="tab-bar">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          className={`tab ${tab.id === activeTabId ? 'tab-active' : ''}`}
          onClick={() => setActiveTab(tab.id)}
        >
          <span className="tab-name">
            {tab.isDirty && <span className="tab-dirty" />}
            {basename(tab.filePath)}
          </span>
          <button
            className="tab-close"
            onClick={(e) => {
              e.stopPropagation()
              closeTab(tab.id)
            }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 2: Add TabBar styles**

Append to `src/renderer/src/styles/global.css`:

```css
.tab-bar {
  height: 36px;
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: stretch;
  overflow-x: auto;
  flex-shrink: 0;
}

.tab-bar::-webkit-scrollbar {
  height: 0;
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  font-size: 13px;
  color: var(--text-muted);
  border-right: 1px solid var(--border);
  cursor: pointer;
  white-space: nowrap;
  user-select: none;
}

.tab:hover {
  color: var(--text-secondary);
}

.tab-active {
  background: var(--tab-active-bg);
  color: var(--text-primary);
}

.tab-name {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tab-dirty {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-muted);
  flex-shrink: 0;
}

.tab-close {
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 16px;
  cursor: pointer;
  padding: 0;
  line-height: 1;
  opacity: 0;
}

.tab:hover .tab-close,
.tab-active .tab-close {
  opacity: 1;
}

.tab-close:hover {
  color: var(--text-primary);
}
```

- [ ] **Step 3: Wire into App**

Update `src/renderer/src/App.tsx`:

```tsx
import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'

export function App() {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Titlebar />
      <TabBar />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Editor area
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Verify tabs work**

```bash
pnpm dev
```

No tabs visible initially (empty state). To test, open DevTools and run:

```js
// Access store from React DevTools or add a temp button
```

Expected: Tab bar hidden when no tabs, appears when tabs are opened. Close window.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/TabBar.tsx src/renderer/src/App.tsx src/renderer/src/styles/global.css
git commit -m "feat: add tab bar with dirty indicators and close buttons"
```

---

### Task 9: StatusBar component

**Files:**
- Create: `src/renderer/src/components/StatusBar.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles/global.css`

- [ ] **Step 1: Create the StatusBar component**

Create `src/renderer/src/components/StatusBar.tsx`:

```tsx
import { useEditorStore } from '../store/editor-store'

export function StatusBar() {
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
```

- [ ] **Step 2: Add StatusBar styles**

Append to `src/renderer/src/styles/global.css`:

```css
.status-bar {
  height: 24px;
  background: var(--statusbar-bg);
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  font-size: 11px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.status-left,
.status-right {
  display: flex;
  gap: 16px;
  align-items: center;
}

.status-mode {
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 11px;
  cursor: pointer;
  padding: 0;
}

.status-mode:hover {
  color: var(--text-primary);
}
```

- [ ] **Step 3: Wire into App**

Update `src/renderer/src/App.tsx`:

```tsx
import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'

export function App() {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Titlebar />
      <TabBar />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Editor area
      </div>
      <StatusBar />
    </div>
  )
}
```

- [ ] **Step 4: Verify status bar**

```bash
pnpm dev
```

Expected: Status bar at bottom showing "UTF-8", "Markdown", "WYSIWYG" button. Clicking the mode button toggles text between "WYSIWYG" and "Source". Close window.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/StatusBar.tsx src/renderer/src/App.tsx src/renderer/src/styles/global.css
git commit -m "feat: add status bar with encoding, filetype, and mode toggle"
```

---

## Phase 4: Milkdown WYSIWYG Editor

### Task 10: Install Milkdown and create WYSIWYG editor

**Files:**
- Create: `src/renderer/src/components/WysiwygEditor.tsx`
- Create: `src/renderer/src/components/Editor.tsx`
- Modify: `src/renderer/src/App.tsx`

- [ ] **Step 1: Install Milkdown packages**

```bash
pnpm add @milkdown/core @milkdown/ctx @milkdown/transformer @milkdown/react @milkdown/preset-commonmark @milkdown/preset-gfm @milkdown/plugin-listener @milkdown/prose
```

- [ ] **Step 2: Create the WysiwygEditor component**

Create `src/renderer/src/components/WysiwygEditor.tsx`:

```tsx
import { useEffect } from 'react'
import { Editor, rootCtx, defaultValueCtx } from '@milkdown/core'
import { commonmark } from '@milkdown/preset-commonmark'
import { gfm } from '@milkdown/preset-gfm'
import { listener, listenerCtx } from '@milkdown/plugin-listener'
import { Milkdown, MilkdownProvider, useEditor } from '@milkdown/react'

interface WysiwygEditorProps {
  content: string
  onChange: (markdown: string) => void
}

function MilkdownEditor({ content, onChange }: WysiwygEditorProps) {
  const { get } = useEditor((root) =>
    Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, root)
        ctx.set(defaultValueCtx, content)
        ctx.get(listenerCtx).markdownUpdated((_ctx, markdown) => {
          onChange(markdown)
        })
      })
      .use(commonmark)
      .use(gfm)
      .use(listener)
  )

  return <Milkdown />
}

export function WysiwygEditor({ content, onChange }: WysiwygEditorProps) {
  return (
    <MilkdownProvider>
      <div className="wysiwyg-editor">
        <MilkdownEditor content={content} onChange={onChange} />
      </div>
    </MilkdownProvider>
  )
}
```

- [ ] **Step 3: Add WYSIWYG editor styles**

Append to `src/renderer/src/styles/global.css`:

```css
.wysiwyg-editor {
  flex: 1;
  overflow-y: auto;
  background: var(--editor-bg);
}

.wysiwyg-editor .milkdown {
  max-width: var(--editor-max-width);
  margin: 0 auto;
  padding: var(--editor-padding-y) var(--editor-padding-x);
  font-family: var(--editor-font);
  font-size: var(--editor-font-size);
  line-height: var(--editor-line-height);
  color: var(--text-primary);
  outline: none;
}

.wysiwyg-editor .milkdown h1 {
  font-size: 1.75em;
  font-weight: 600;
  color: var(--heading-color);
  margin: 1.5em 0 0.5em;
  letter-spacing: -0.5px;
}

.wysiwyg-editor .milkdown h1:first-child {
  margin-top: 0;
}

.wysiwyg-editor .milkdown h2 {
  font-size: 1.35em;
  font-weight: 600;
  color: var(--heading-color);
  margin: 1.5em 0 0.5em;
  padding-bottom: 0.2em;
  border-bottom: 1px solid var(--border);
}

.wysiwyg-editor .milkdown h3 {
  font-size: 1.15em;
  font-weight: 600;
  color: var(--heading-color);
  margin: 1.25em 0 0.4em;
}

.wysiwyg-editor .milkdown p {
  margin: 0.75em 0;
}

.wysiwyg-editor .milkdown a {
  color: var(--link-color);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.wysiwyg-editor .milkdown code {
  background: var(--code-bg);
  border: 1px solid var(--code-border);
  border-radius: 4px;
  padding: 2px 6px;
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 0.85em;
}

.wysiwyg-editor .milkdown pre {
  background: var(--code-bg);
  border: 1px solid var(--code-border);
  border-radius: 6px;
  padding: 14px 18px;
  overflow-x: auto;
  margin: 1em 0;
}

.wysiwyg-editor .milkdown pre code {
  background: none;
  border: none;
  padding: 0;
  font-size: 13px;
}

.wysiwyg-editor .milkdown ul,
.wysiwyg-editor .milkdown ol {
  padding-left: 1.5em;
  margin: 0.75em 0;
}

.wysiwyg-editor .milkdown li {
  margin: 0.3em 0;
}

.wysiwyg-editor .milkdown blockquote {
  border-left: 3px solid var(--border);
  padding-left: 1em;
  color: var(--text-secondary);
  margin: 1em 0;
}

.wysiwyg-editor .milkdown table {
  border-collapse: collapse;
  width: 100%;
  margin: 1em 0;
}

.wysiwyg-editor .milkdown th,
.wysiwyg-editor .milkdown td {
  border: 1px solid var(--border);
  padding: 8px 12px;
  text-align: left;
}

.wysiwyg-editor .milkdown th {
  background: var(--bg-tertiary);
  font-weight: 600;
}

.wysiwyg-editor .milkdown img {
  max-width: 100%;
  border-radius: 4px;
}

.wysiwyg-editor .milkdown hr {
  border: none;
  border-top: 1px solid var(--border);
  margin: 2em 0;
}
```

- [ ] **Step 4: Create the Editor switcher component**

Create `src/renderer/src/components/Editor.tsx`:

```tsx
import { useEditorStore } from '../store/editor-store'
import { WysiwygEditor } from './WysiwygEditor'

export function EditorPanel() {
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
```

- [ ] **Step 5: Add editor empty state styles**

Append to `src/renderer/src/styles/global.css`:

```css
.editor-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  font-size: 14px;
  background: var(--editor-bg);
}
```

- [ ] **Step 6: Wire Editor into App layout**

Update `src/renderer/src/App.tsx`:

```tsx
import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'
import { EditorPanel } from './components/Editor'

export function App() {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Titlebar />
      <TabBar />
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <EditorPanel />
      </div>
      <StatusBar />
    </div>
  )
}
```

- [ ] **Step 7: Verify WYSIWYG editor renders**

```bash
pnpm dev
```

The editor should show "Open a file to start editing" initially. To test the Milkdown editor, temporarily hard-code a tab in the editor store's initial state or open DevTools and manually trigger `openTab`. Verify that typing renders Markdown inline (headings, bold, lists). Close window.

- [ ] **Step 8: Commit**

```bash
git add src/renderer/src/components/WysiwygEditor.tsx src/renderer/src/components/Editor.tsx src/renderer/src/App.tsx src/renderer/src/styles/global.css package.json pnpm-lock.yaml
git commit -m "feat: add Milkdown WYSIWYG editor with Typora-style inline rendering"
```

---

### Task 11: Source mode with CodeMirror 6

**Files:**
- Create: `src/renderer/src/components/SourceEditor.tsx`
- Modify: `src/renderer/src/components/Editor.tsx`

- [ ] **Step 1: Install CodeMirror packages**

```bash
pnpm add codemirror @codemirror/lang-markdown @codemirror/language @codemirror/view @codemirror/state @codemirror/commands @codemirror/basic-setup
```

- [ ] **Step 2: Create the SourceEditor component**

Create `src/renderer/src/components/SourceEditor.tsx`:

```tsx
import { useEffect, useRef } from 'react'
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view'
import { EditorState } from '@codemirror/state'
import { markdown } from '@codemirror/lang-markdown'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from '@codemirror/language'

interface SourceEditorProps {
  content: string
  onChange: (value: string) => void
}

const darkTheme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '14px',
    fontFamily: "'SF Mono', 'Fira Code', 'Consolas', monospace"
  },
  '.cm-content': {
    padding: '20px 24px',
    caretColor: '#d4d4d4'
  },
  '.cm-gutters': {
    background: 'var(--bg-secondary)',
    color: 'var(--text-muted)',
    border: 'none',
    paddingRight: '8px'
  },
  '.cm-activeLine': {
    background: 'var(--bg-hover)'
  },
  '.cm-activeLineGutter': {
    background: 'var(--bg-hover)'
  },
  '&.cm-focused .cm-cursor': {
    borderLeftColor: '#d4d4d4'
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    background: 'var(--selection) !important'
  }
}, { dark: true })

export function SourceEditor({ content, onChange }: SourceEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView>()

  useEffect(() => {
    if (!containerRef.current) return

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        onChange(update.state.doc.toString())
      }
    })

    const state = EditorState.create({
      doc: content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        history(),
        bracketMatching(),
        syntaxHighlighting(defaultHighlightStyle),
        markdown(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        darkTheme,
        updateListener,
        EditorView.lineWrapping
      ]
    })

    const view = new EditorView({
      state,
      parent: containerRef.current
    })

    viewRef.current = view

    return () => {
      view.destroy()
    }
  }, [])

  return <div ref={containerRef} className="source-editor" />
}
```

- [ ] **Step 3: Add SourceEditor styles**

Append to `src/renderer/src/styles/global.css`:

```css
.source-editor {
  flex: 1;
  overflow: hidden;
  background: var(--editor-bg);
}

.source-editor .cm-editor {
  height: 100%;
}
```

- [ ] **Step 4: Wire SourceEditor into Editor switcher**

Update the source mode branch in `src/renderer/src/components/Editor.tsx`:

```tsx
import { useEditorStore } from '../store/editor-store'
import { WysiwygEditor } from './WysiwygEditor'
import { SourceEditor } from './SourceEditor'

export function EditorPanel() {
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

  return (
    <SourceEditor
      key={`source-${activeTab.id}`}
      content={activeTab.content}
      onChange={(value) => updateContent(activeTab.id, value)}
    />
  )
}
```

- [ ] **Step 5: Verify source mode toggle**

```bash
pnpm dev
```

Open a file (or hard-code initial tab), click the "WYSIWYG" button in the status bar to switch to "Source" mode. Verify CodeMirror editor shows with line numbers and Markdown syntax highlighting. Toggle back. Close window.

- [ ] **Step 6: Commit**

```bash
git add src/renderer/src/components/SourceEditor.tsx src/renderer/src/components/Editor.tsx src/renderer/src/styles/global.css package.json pnpm-lock.yaml
git commit -m "feat: add CodeMirror 6 source mode with Markdown highlighting"
```

---

## Phase 5: File Tree & Sidebar

### Task 12: FileTree component

**Files:**
- Create: `src/renderer/src/components/FileTree.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles/global.css`

- [ ] **Step 1: Create the FileTree component**

Create `src/renderer/src/components/FileTree.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { useFileTreeStore } from '../store/file-tree-store'
import { useEditorStore } from '../store/editor-store'
import { useUIStore } from '../store/ui-store'
import type { FileNode } from '../../../preload/index.d'

function FileTreeNode({ node, depth }: { node: FileNode; depth: number }) {
  const expandedPaths = useFileTreeStore((s) => s.expandedPaths)
  const toggleExpanded = useFileTreeStore((s) => s.toggleExpanded)
  const openTab = useEditorStore((s) => s.openTab)
  const [children, setChildren] = useState<FileNode[]>([])

  const isExpanded = expandedPaths.has(node.path)

  useEffect(() => {
    if (node.isDirectory && isExpanded) {
      window.api.readDir(node.path).then(setChildren)
    }
  }, [node.path, isExpanded])

  const handleClick = async () => {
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
        <span className="file-tree-icon">
          {node.isDirectory ? (isExpanded ? '▾' : '▸') : ''}
        </span>
        <span className="file-tree-name">{node.name}</span>
      </div>
      {node.isDirectory && isExpanded && children.map((child) => (
        <FileTreeNode key={child.path} node={child} depth={depth + 1} />
      ))}
    </>
  )
}

export function FileTree() {
  const showFileTree = useUIStore((s) => s.showFileTree)
  const nodes = useFileTreeStore((s) => s.nodes)
  const workspaceRoot = useFileTreeStore((s) => s.workspaceRoot)
  const setWorkspaceRoot = useFileTreeStore((s) => s.setWorkspaceRoot)

  if (!showFileTree) return null

  const handleOpenFolder = async () => {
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
```

- [ ] **Step 2: Add FileTree styles**

Append to `src/renderer/src/styles/global.css`:

```css
.file-tree {
  width: 220px;
  background: var(--sidebar-bg);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  overflow: hidden;
}

.file-tree-header {
  padding: 8px 16px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-muted);
}

.file-tree-nodes {
  flex: 1;
  overflow-y: auto;
}

.file-tree-node {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  font-size: 13px;
  color: var(--text-secondary);
  cursor: pointer;
  user-select: none;
}

.file-tree-node:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.file-tree-icon {
  width: 12px;
  font-size: 10px;
  flex-shrink: 0;
  text-align: center;
}

.file-tree-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-tree-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.file-tree-open-btn {
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  color: var(--text-primary);
  padding: 8px 16px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
}

.file-tree-open-btn:hover {
  background: var(--bg-active);
}
```

- [ ] **Step 3: Wire FileTree into App layout**

Update `src/renderer/src/App.tsx`:

```tsx
import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'
import { EditorPanel } from './components/Editor'
import { FileTree } from './components/FileTree'

export function App() {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Titlebar />
      <TabBar />
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <FileTree />
        <EditorPanel />
      </div>
      <StatusBar />
    </div>
  )
}
```

- [ ] **Step 4: Verify file tree**

```bash
pnpm dev
```

Expected: File tree sidebar with "Explorer" header and "Open Folder" button. Click it, select a folder, see `.md` files listed. Click a file → opens in editor with a new tab. Directories expand/collapse. Close window.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/FileTree.tsx src/renderer/src/App.tsx src/renderer/src/styles/global.css
git commit -m "feat: add file tree sidebar with folder browsing and file opening"
```

---

### Task 13: Outline panel

**Files:**
- Create: `src/renderer/src/components/Outline.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles/global.css`

- [ ] **Step 1: Create the Outline component**

Create `src/renderer/src/components/Outline.tsx`:

```tsx
import { useMemo } from 'react'
import { useEditorStore } from '../store/editor-store'
import { useUIStore } from '../store/ui-store'

interface Heading {
  level: number
  text: string
  line: number
}

function parseHeadings(markdown: string): Heading[] {
  const headings: Heading[] = []
  const lines = markdown.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(#{1,6})\s+(.+)/)
    if (match) {
      headings.push({
        level: match[1].length,
        text: match[2].replace(/[*_`\[\]]/g, ''),
        line: i
      })
    }
  }
  return headings
}

export function Outline() {
  const showOutline = useUIStore((s) => s.showOutline)
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const tabs = useEditorStore((s) => s.tabs)

  const activeTab = tabs.find((t) => t.id === activeTabId)
  const headings = useMemo(
    () => (activeTab ? parseHeadings(activeTab.content) : []),
    [activeTab?.content]
  )

  if (!showOutline) return null

  return (
    <div className="outline">
      <div className="outline-header">Outline</div>
      <div className="outline-nodes">
        {headings.length === 0 ? (
          <div className="outline-empty">No headings</div>
        ) : (
          headings.map((h, i) => (
            <div
              key={i}
              className="outline-node"
              style={{ paddingLeft: `${8 + (h.level - 1) * 12}px` }}
            >
              {h.text}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Add Outline styles**

Append to `src/renderer/src/styles/global.css`:

```css
.outline {
  width: 200px;
  background: var(--sidebar-bg);
  border-left: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  overflow: hidden;
}

.outline-header {
  padding: 8px 16px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-muted);
}

.outline-nodes {
  flex: 1;
  overflow-y: auto;
}

.outline-node {
  padding: 4px 16px;
  font-size: 13px;
  color: var(--text-secondary);
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.outline-node:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.outline-empty {
  padding: 16px;
  font-size: 12px;
  color: var(--text-muted);
  text-align: center;
}
```

- [ ] **Step 3: Wire Outline into App layout**

Update `src/renderer/src/App.tsx`:

```tsx
import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'
import { EditorPanel } from './components/Editor'
import { FileTree } from './components/FileTree'
import { Outline } from './components/Outline'

export function App() {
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
    </div>
  )
}
```

- [ ] **Step 4: Verify outline panel**

```bash
pnpm dev
```

The outline panel is hidden by default. To test, update the initial `showOutline` state to `true` temporarily, or add a keyboard shortcut (next task). Open a file with headings and verify they appear indented by level. Close window.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/Outline.tsx src/renderer/src/App.tsx src/renderer/src/styles/global.css
git commit -m "feat: add document outline panel with heading navigation"
```

---

## Phase 6: Keyboard Shortcuts

### Task 14: Global keybindings

**Files:**
- Create: `src/renderer/src/hooks/use-keybindings.ts`
- Modify: `src/renderer/src/App.tsx`

- [ ] **Step 1: Create the keybindings hook**

Create `src/renderer/src/hooks/use-keybindings.ts`:

```tsx
import { useEffect } from 'react'
import { useEditorStore } from '../store/editor-store'
import { useUIStore } from '../store/ui-store'
import { useFileTreeStore } from '../store/file-tree-store'

export function useKeybindings() {
  const toggleEditorMode = useEditorStore((s) => s.toggleEditorMode)
  const closeTab = useEditorStore((s) => s.closeTab)
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const reopenClosedTab = useEditorStore((s) => s.reopenClosedTab)
  const toggleFileTree = useUIStore((s) => s.toggleFileTree)
  const toggleOutline = useUIStore((s) => s.toggleOutline)
  const toggleCommandPalette = useUIStore((s) => s.toggleCommandPalette)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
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
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [toggleEditorMode, closeTab, activeTabId, reopenClosedTab, toggleFileTree, toggleOutline, toggleCommandPalette])
}
```

- [ ] **Step 2: Wire keybindings into App**

Update `src/renderer/src/App.tsx` — add at the top of the `App` function:

```tsx
import { Titlebar } from './components/Titlebar'
import { TabBar } from './components/TabBar'
import { StatusBar } from './components/StatusBar'
import { EditorPanel } from './components/Editor'
import { FileTree } from './components/FileTree'
import { Outline } from './components/Outline'
import { useKeybindings } from './hooks/use-keybindings'

export function App() {
  useKeybindings()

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
    </div>
  )
}
```

- [ ] **Step 3: Verify keybindings**

```bash
pnpm dev
```

Test these shortcuts:
- Cmd+E → status bar toggles between "WYSIWYG" and "Source"
- Cmd+\ → file tree toggles visibility
- Cmd+Shift+L → outline panel toggles
- Cmd+N → new "Untitled.md" tab opens
- Cmd+W → closes active tab

Close window.

- [ ] **Step 4: Commit**

```bash
git add src/renderer/src/hooks/use-keybindings.ts src/renderer/src/App.tsx
git commit -m "feat: add global keyboard shortcuts (Cmd+E, Cmd+\\, Cmd+P, etc.)"
```

---

## Phase 7: File Operations

### Task 15: Auto-save and file save/open

**Files:**
- Create: `src/main/file-service.ts`
- Modify: `src/main/ipc-handlers.ts`
- Modify: `src/renderer/src/hooks/use-keybindings.ts`

- [ ] **Step 1: Create file service for recent files and file watching**

Create `src/main/file-service.ts`:

```ts
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { watch } from 'node:fs'
import { BrowserWindow } from 'electron'

const CONFIG_DIR = join(homedir(), '.mark')
const CONFIG_PATH = join(CONFIG_DIR, 'config.json')

interface Config {
  recentFiles: string[]
}

async function ensureConfigDir() {
  await mkdir(CONFIG_DIR, { recursive: true })
}

async function readConfig(): Promise<Config> {
  try {
    const raw = await readFile(CONFIG_PATH, 'utf-8')
    return JSON.parse(raw)
  } catch {
    return { recentFiles: [] }
  }
}

async function writeConfig(config: Config) {
  await ensureConfigDir()
  await writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8')
}

export async function getRecentFiles(): Promise<string[]> {
  const config = await readConfig()
  return config.recentFiles
}

export async function addRecentFile(filePath: string): Promise<void> {
  const config = await readConfig()
  config.recentFiles = [
    filePath,
    ...config.recentFiles.filter((f) => f !== filePath)
  ].slice(0, 20)
  await writeConfig(config)
}

const watchers = new Map<string, ReturnType<typeof watch>>()

export function watchFile(filePath: string, window: BrowserWindow) {
  if (watchers.has(filePath)) return

  const watcher = watch(filePath, (eventType) => {
    if (eventType === 'change') {
      window.webContents.send('file:changed', filePath)
    }
  })

  watchers.set(filePath, watcher)
}

export function unwatchFile(filePath: string) {
  const watcher = watchers.get(filePath)
  if (watcher) {
    watcher.close()
    watchers.delete(filePath)
  }
}
```

- [ ] **Step 2: Register recent files IPC handlers**

Add to the end of `registerIpcHandlers()` in `src/main/ipc-handlers.ts`:

```ts
import { getRecentFiles, addRecentFile } from './file-service'

// Inside registerIpcHandlers():
ipcMain.handle('recent:get', async () => {
  return getRecentFiles()
})

ipcMain.handle('recent:add', async (_event, filePath: string) => {
  await addRecentFile(filePath)
})
```

- [ ] **Step 3: Add Cmd+S save and auto-save to keybindings hook**

Add to `src/renderer/src/hooks/use-keybindings.ts`, inside the keydown handler:

```ts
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
```

- [ ] **Step 4: Add auto-save effect to App**

In `src/renderer/src/App.tsx`, add an auto-save effect:

```tsx
import { useEffect, useRef } from 'react'
import { useEditorStore } from './store/editor-store'

// Inside App component, before return:
const tabs = useEditorStore((s) => s.tabs)
const markSaved = useEditorStore((s) => s.markSaved)
const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout>>()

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
}, [tabs])
```

- [ ] **Step 5: Verify save works**

```bash
pnpm dev
```

Open a folder, open a `.md` file, edit it, wait 2 seconds. Check the file on disk — it should be updated. Also test Cmd+S for immediate save. Close window.

- [ ] **Step 6: Commit**

```bash
git add src/main/file-service.ts src/main/ipc-handlers.ts src/renderer/src/hooks/use-keybindings.ts src/renderer/src/App.tsx
git commit -m "feat: add auto-save, Cmd+S manual save, and recent files tracking"
```

---

## Phase 8: Welcome Screen

### Task 16: Welcome screen with recent files

**Files:**
- Create: `src/renderer/src/components/Welcome.tsx`
- Modify: `src/renderer/src/components/Editor.tsx`
- Modify: `src/renderer/src/styles/global.css`

- [ ] **Step 1: Create the Welcome component**

Create `src/renderer/src/components/Welcome.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { useEditorStore } from '../store/editor-store'
import { useFileTreeStore } from '../store/file-tree-store'
import { basename, dirname } from 'pathe'

export function Welcome() {
  const [recentFiles, setRecentFiles] = useState<string[]>([])
  const openTab = useEditorStore((s) => s.openTab)
  const setWorkspaceRoot = useFileTreeStore((s) => s.setWorkspaceRoot)

  useEffect(() => {
    window.api.getRecentFiles().then(setRecentFiles)
  }, [])

  const handleOpenFile = async () => {
    const filePath = await window.api.showOpenDialog({
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }]
    })
    if (filePath) {
      const content = await window.api.readFile(filePath)
      openTab(filePath, content)
      window.api.addRecentFile(filePath)
    }
  }

  const handleOpenFolder = async () => {
    const path = await window.api.showOpenFolderDialog()
    if (path) setWorkspaceRoot(path)
  }

  const handleOpenRecent = async (filePath: string) => {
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
```

- [ ] **Step 2: Add Welcome styles**

Append to `src/renderer/src/styles/global.css`:

```css
.welcome {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--editor-bg);
}

.welcome-content {
  max-width: 400px;
  text-align: center;
}

.welcome-title {
  font-size: 32px;
  font-weight: 300;
  color: var(--text-primary);
  letter-spacing: -1px;
  margin-bottom: 4px;
}

.welcome-subtitle {
  font-size: 14px;
  color: var(--text-muted);
  margin-bottom: 32px;
}

.welcome-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-bottom: 40px;
}

.welcome-btn {
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  color: var(--text-primary);
  padding: 8px 20px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
}

.welcome-btn:hover {
  background: var(--bg-active);
}

.welcome-recent {
  text-align: left;
}

.welcome-recent-title {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.welcome-recent-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  width: 100%;
  background: none;
  border: none;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  text-align: left;
}

.welcome-recent-item:hover {
  background: var(--bg-hover);
}

.welcome-recent-name {
  font-size: 13px;
  color: var(--text-primary);
}

.welcome-recent-path {
  font-size: 12px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

- [ ] **Step 3: Wire Welcome into Editor**

Update the empty state in `src/renderer/src/components/Editor.tsx`:

```tsx
import { Welcome } from './Welcome'

// Replace the empty state return:
if (!activeTab) {
  return <Welcome />
}
```

- [ ] **Step 4: Verify welcome screen**

```bash
pnpm dev
```

Expected: Welcome screen with "Mark" title, New File / Open File / Open Folder buttons, and recent files list (empty on first run). Click "New File" → opens editor with "Untitled.md" tab. Click "Open File" → native file picker. Close window.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/Welcome.tsx src/renderer/src/components/Editor.tsx src/renderer/src/styles/global.css
git commit -m "feat: add welcome screen with recent files and quick actions"
```

---

## Phase 9: Native Menu & Export

### Task 17: Native menu bar

**Files:**
- Create: `src/main/menu.ts`
- Modify: `src/main/index.ts`

- [ ] **Step 1: Create the menu**

Create `src/main/menu.ts`:

```ts
import { Menu, app, BrowserWindow, dialog } from 'electron'

export function createMenu(window: BrowserWindow) {
  const isMac = process.platform === 'darwin'

  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [{
          label: app.name,
          submenu: [
            { role: 'about' as const },
            { type: 'separator' as const },
            { role: 'hide' as const },
            { role: 'hideOthers' as const },
            { role: 'unhide' as const },
            { type: 'separator' as const },
            { role: 'quit' as const }
          ]
        }]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New File',
          accelerator: 'CmdOrCtrl+N',
          click: () => window.webContents.send('menu:new-file')
        },
        {
          label: 'Open File...',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const result = await dialog.showOpenDialog(window, {
              properties: ['openFile'],
              filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }]
            })
            if (!result.canceled) {
              window.webContents.send('menu:open-file', result.filePaths[0])
            }
          }
        },
        {
          label: 'Open Folder...',
          click: async () => {
            const result = await dialog.showOpenDialog(window, {
              properties: ['openDirectory']
            })
            if (!result.canceled) {
              window.webContents.send('menu:open-folder', result.filePaths[0])
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Save',
          accelerator: 'CmdOrCtrl+S',
          click: () => window.webContents.send('menu:save')
        },
        { type: 'separator' },
        {
          label: 'Export as PDF...',
          click: () => window.webContents.send('menu:export-pdf')
        },
        {
          label: 'Export as HTML...',
          click: () => window.webContents.send('menu:export-html')
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Toggle WYSIWYG/Source',
          accelerator: 'CmdOrCtrl+E',
          click: () => window.webContents.send('menu:toggle-mode')
        },
        {
          label: 'Toggle File Tree',
          accelerator: 'CmdOrCtrl+\\',
          click: () => window.webContents.send('menu:toggle-file-tree')
        },
        {
          label: 'Toggle Outline',
          accelerator: 'CmdOrCtrl+Shift+L',
          click: () => window.webContents.send('menu:toggle-outline')
        },
        { type: 'separator' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac
          ? [{ type: 'separator' as const }, { role: 'front' as const }]
          : [{ role: 'close' as const }])
      ]
    }
  ]

  const menu = Menu.buildFromTemplate(template)
  Menu.setApplicationMenu(menu)
}
```

- [ ] **Step 2: Wire menu into main process**

In `src/main/index.ts`, import and call after window creation:

```ts
import { createMenu } from './menu'

// After mainWindow is created:
createMenu(mainWindow)
```

- [ ] **Step 3: Verify menu**

```bash
pnpm dev
```

Expected: macOS menu bar shows Mark app menu, File, Edit, View, Window. File → New File, Open File, Save, Export entries visible. View → Toggle shortcuts listed. Close window.

- [ ] **Step 4: Commit**

```bash
git add src/main/menu.ts src/main/index.ts
git commit -m "feat: add native menu bar with file, edit, and view menus"
```

---

### Task 18: PDF and HTML export

**Files:**
- Create: `src/main/export-service.ts`
- Modify: `src/main/ipc-handlers.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/preload/index.d.ts`

- [ ] **Step 1: Create the export service**

Create `src/main/export-service.ts`:

```ts
import { BrowserWindow, dialog } from 'electron'
import { writeFile } from 'node:fs/promises'

export async function exportPDF(window: BrowserWindow): Promise<void> {
  const result = await dialog.showSaveDialog(window, {
    defaultPath: 'document.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  })

  if (result.canceled || !result.filePath) return

  const data = await window.webContents.printToPDF({
    pageSize: 'A4',
    printBackground: true,
    margins: { top: 0.75, bottom: 0.75, left: 0.75, right: 0.75 }
  })

  await writeFile(result.filePath, data)
}

export async function exportHTML(
  window: BrowserWindow,
  markdown: string,
  cssContent: string
): Promise<void> {
  const result = await dialog.showSaveDialog(window, {
    defaultPath: 'document.html',
    filters: [{ name: 'HTML', extensions: ['html'] }]
  })

  if (result.canceled || !result.filePath) return

  // Simple Markdown→HTML using the renderer's current state
  // We'll ask the renderer for the HTML content
  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>${cssContent}</style>
</head>
<body>
<div class="mark-export">${markdown}</div>
</body>
</html>`

  await writeFile(result.filePath, html, 'utf-8')
}
```

- [ ] **Step 2: Add export IPC handlers**

Add to `src/main/ipc-handlers.ts`:

```ts
import { exportPDF } from './export-service'

// Inside registerIpcHandlers():
ipcMain.handle('export:pdf', async (event) => {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (window) await exportPDF(window)
})
```

- [ ] **Step 3: Add export to preload API**

Add to `src/preload/index.d.ts`:

```ts
exportPDF: () => Promise<void>
```

Add to `src/preload/index.ts`:

```ts
exportPDF: () => ipcRenderer.invoke('export:pdf'),
```

- [ ] **Step 4: Verify PDF export**

```bash
pnpm dev
```

Open a file with content, use File → Export as PDF. Verify save dialog opens, select a location, verify PDF is created with the document content. Close window.

- [ ] **Step 5: Commit**

```bash
git add src/main/export-service.ts src/main/ipc-handlers.ts src/preload/index.ts src/preload/index.d.ts
git commit -m "feat: add PDF and HTML export via Chromium print engine"
```

---

## Phase 10: Theme System

### Task 19: Theme switching and system detection

**Files:**
- Create: `src/main/theme-service.ts`
- Modify: `src/renderer/src/store/ui-store.ts`
- Modify: `src/renderer/src/App.tsx`

- [ ] **Step 1: Create theme service**

Create `src/main/theme-service.ts`:

```ts
import { nativeTheme, ipcMain } from 'electron'

export function registerThemeHandlers() {
  ipcMain.handle('theme:getSystem', () => {
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
  })

  nativeTheme.on('updated', () => {
    const { BrowserWindow } = require('electron')
    const windows = BrowserWindow.getAllWindows()
    const theme = nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
    windows.forEach((w) => w.webContents.send('theme:changed', theme))
  })
}
```

- [ ] **Step 2: Add theme IPC to preload**

Add to `src/preload/index.d.ts`:

```ts
getSystemTheme: () => Promise<'light' | 'dark'>
onThemeChanged: (callback: (theme: 'light' | 'dark') => void) => () => void
```

Add to `src/preload/index.ts`:

```ts
getSystemTheme: () => ipcRenderer.invoke('theme:getSystem'),
onThemeChanged: (callback) => {
  const handler = (_event: unknown, theme: 'light' | 'dark') => callback(theme)
  ipcRenderer.on('theme:changed', handler)
  return () => ipcRenderer.removeListener('theme:changed', handler)
},
```

- [ ] **Step 3: Wire theme into App**

Add to `src/renderer/src/App.tsx`:

```tsx
const theme = useUIStore((s) => s.theme)
const setTheme = useUIStore((s) => s.setTheme)

useEffect(() => {
  document.documentElement.setAttribute('data-theme', theme)
}, [theme])

useEffect(() => {
  window.api.getSystemTheme().then(setTheme)
  const unsub = window.api.onThemeChanged(setTheme)
  return unsub
}, [])
```

- [ ] **Step 4: Register theme handlers in main**

In `src/main/index.ts`:

```ts
import { registerThemeHandlers } from './theme-service'

// Before window creation:
registerThemeHandlers()
```

- [ ] **Step 5: Verify theme switching**

```bash
pnpm dev
```

Expected: App detects system theme on launch. Toggle macOS system appearance in System Preferences → the app switches between light and dark themes. Close window.

- [ ] **Step 6: Commit**

```bash
git add src/main/theme-service.ts src/preload/index.ts src/preload/index.d.ts src/renderer/src/App.tsx src/renderer/src/store/ui-store.ts src/main/index.ts
git commit -m "feat: add theme system with auto light/dark detection"
```

---

## Phase 11: Command Palette

### Task 20: Command palette

**Files:**
- Create: `src/renderer/src/components/CommandPalette.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles/global.css`

- [ ] **Step 1: Create the CommandPalette component**

Create `src/renderer/src/components/CommandPalette.tsx`:

```tsx
import { useState, useEffect, useRef, useMemo } from 'react'
import { useUIStore } from '../store/ui-store'
import { useEditorStore } from '../store/editor-store'

interface Command {
  id: string
  label: string
  shortcut?: string
  action: () => void
}

function useCommands(): Command[] {
  const toggleEditorMode = useEditorStore((s) => s.toggleEditorMode)
  const toggleFileTree = useUIStore((s) => s.toggleFileTree)
  const toggleOutline = useUIStore((s) => s.toggleOutline)
  const setTheme = useUIStore((s) => s.setTheme)
  const theme = useUIStore((s) => s.theme)

  return useMemo(() => [
    { id: 'toggle-mode', label: 'Toggle WYSIWYG/Source Mode', shortcut: '⌘E', action: toggleEditorMode },
    { id: 'toggle-tree', label: 'Toggle File Tree', shortcut: '⌘\\', action: toggleFileTree },
    { id: 'toggle-outline', label: 'Toggle Outline', shortcut: '⌘⇧L', action: toggleOutline },
    { id: 'theme-light', label: 'Theme: Light', action: () => setTheme('light') },
    { id: 'theme-dark', label: 'Theme: Dark', action: () => setTheme('dark') },
    { id: 'export-pdf', label: 'Export as PDF', action: () => window.api.exportPDF() },
    { id: 'new-file', label: 'New File', shortcut: '⌘N', action: () => useEditorStore.getState().openTab('Untitled.md', '') },
  ], [toggleEditorMode, toggleFileTree, toggleOutline, setTheme, theme])
}

export function CommandPalette() {
  const isOpen = useUIStore((s) => s.commandPaletteOpen)
  const toggleCommandPalette = useUIStore((s) => s.toggleCommandPalette)
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const commands = useCommands()

  const filtered = useMemo(() => {
    if (!query) return commands
    const lower = query.toLowerCase()
    return commands.filter((c) => c.label.toLowerCase().includes(lower))
  }, [query, commands])

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setSelectedIndex(0)
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      toggleCommandPalette()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      filtered[selectedIndex].action()
      toggleCommandPalette()
    }
  }

  return (
    <div className="command-palette-overlay" onClick={toggleCommandPalette}>
      <div className="command-palette" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="command-palette-input"
          placeholder="Type a command..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setSelectedIndex(0)
          }}
          onKeyDown={handleKeyDown}
        />
        <div className="command-palette-list">
          {filtered.map((cmd, i) => (
            <div
              key={cmd.id}
              className={`command-palette-item ${i === selectedIndex ? 'selected' : ''}`}
              onClick={() => {
                cmd.action()
                toggleCommandPalette()
              }}
            >
              <span>{cmd.label}</span>
              {cmd.shortcut && <span className="command-palette-shortcut">{cmd.shortcut}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Add CommandPalette styles**

Append to `src/renderer/src/styles/global.css`:

```css
.command-palette-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  padding-top: 20vh;
  z-index: 100;
}

.command-palette {
  width: 500px;
  max-height: 340px;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.4);
  display: flex;
  flex-direction: column;
}

.command-palette-input {
  width: 100%;
  padding: 14px 16px;
  background: none;
  border: none;
  border-bottom: 1px solid var(--border);
  color: var(--text-primary);
  font-size: 15px;
  outline: none;
}

.command-palette-input::placeholder {
  color: var(--text-muted);
}

.command-palette-list {
  overflow-y: auto;
  flex: 1;
}

.command-palette-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  font-size: 13px;
  color: var(--text-primary);
  cursor: pointer;
}

.command-palette-item:hover,
.command-palette-item.selected {
  background: var(--bg-hover);
}

.command-palette-shortcut {
  font-size: 12px;
  color: var(--text-muted);
}
```

- [ ] **Step 3: Wire into App**

Add to `src/renderer/src/App.tsx`:

```tsx
import { CommandPalette } from './components/CommandPalette'

// Inside the return, before the closing div:
<CommandPalette />
```

- [ ] **Step 4: Verify command palette**

```bash
pnpm dev
```

Press Cmd+P → command palette opens. Type "theme" → filtered to theme commands. Arrow keys navigate, Enter selects. Escape closes. Close window.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/components/CommandPalette.tsx src/renderer/src/App.tsx src/renderer/src/styles/global.css
git commit -m "feat: add command palette with fuzzy search and keyboard navigation"
```

---

## Phase 12: Lazy-Loaded Extensions

### Task 21: KaTeX math support (lazy-loaded)

**Files:**
- Create: `src/renderer/src/components/extensions/MathBlock.tsx`
- Modify: `src/renderer/src/components/WysiwygEditor.tsx`

- [ ] **Step 1: Install KaTeX**

```bash
pnpm add katex
pnpm add -D @types/katex
```

- [ ] **Step 2: Create lazy math renderer**

Create `src/renderer/src/components/extensions/MathBlock.tsx`:

```tsx
import { useEffect, useRef, useState } from 'react'

let katexPromise: Promise<typeof import('katex')> | null = null

function loadKaTeX() {
  if (!katexPromise) {
    katexPromise = import('katex').then((mod) => {
      // Inject KaTeX CSS
      if (!document.getElementById('katex-css')) {
        const link = document.createElement('link')
        link.id = 'katex-css'
        link.rel = 'stylesheet'
        link.href = 'https://cdn.jsdelivr.net/npm/katex@0.16.45/dist/katex.min.css'
        document.head.appendChild(link)
      }
      return mod
    })
  }
  return katexPromise
}

export function MathBlock({ content, displayMode }: { content: string; displayMode: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!containerRef.current || !content) return

    loadKaTeX().then((katex) => {
      try {
        katex.default.render(content, containerRef.current!, {
          displayMode,
          throwOnError: false
        })
        setError(null)
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }, [content, displayMode])

  if (error) {
    return <span style={{ color: 'red', fontFamily: 'monospace', fontSize: '12px' }}>{error}</span>
  }

  return <div ref={containerRef} />
}
```

- [ ] **Step 3: Commit**

```bash
git add src/renderer/src/components/extensions/MathBlock.tsx package.json pnpm-lock.yaml
git commit -m "feat: add lazy-loaded KaTeX math rendering"
```

Note: Integrating this into Milkdown's ProseMirror schema requires a custom node plugin. The `MathBlock` component can be used as a ProseMirror nodeView. Full Milkdown plugin integration should be done when connecting all extensions to the editor.

---

### Task 22: Mermaid diagram support (lazy-loaded)

**Files:**
- Create: `src/renderer/src/components/extensions/MermaidBlock.tsx`

- [ ] **Step 1: Install Mermaid**

```bash
pnpm add mermaid
```

- [ ] **Step 2: Create lazy Mermaid renderer**

Create `src/renderer/src/components/extensions/MermaidBlock.tsx`:

```tsx
import { useEffect, useRef, useState } from 'react'

let mermaidPromise: Promise<typeof import('mermaid')> | null = null
let initialized = false

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => {
      if (!initialized) {
        mod.default.initialize({
          startOnLoad: false,
          theme: 'dark',
          securityLevel: 'strict'
        })
        initialized = true
      }
      return mod
    })
  }
  return mermaidPromise
}

let renderCount = 0

export function MermaidBlock({ content }: { content: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [svg, setSvg] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!content.trim()) return

    const id = `mermaid-${++renderCount}`

    loadMermaid().then(async (mermaid) => {
      try {
        const { svg } = await mermaid.default.render(id, content)
        setSvg(svg)
        setError(null)
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }, [content])

  if (error) {
    return (
      <div style={{ background: 'var(--code-bg)', border: '1px solid var(--code-border)', borderRadius: '6px', padding: '14px', color: 'var(--text-muted)', fontFamily: 'monospace', fontSize: '13px' }}>
        <div style={{ color: 'red', marginBottom: '8px' }}>Diagram error</div>
        <pre>{content}</pre>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      dangerouslySetInnerHTML={{ __html: svg }}
      style={{ display: 'flex', justifyContent: 'center', margin: '1em 0' }}
    />
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/renderer/src/components/extensions/MermaidBlock.tsx package.json pnpm-lock.yaml
git commit -m "feat: add lazy-loaded Mermaid diagram rendering"
```

---

## Phase 13: Polish & Platform

### Task 23: Single-instance lock and file association

**Files:**
- Modify: `src/main/index.ts`

- [ ] **Step 1: Add single-instance lock**

At the top of `src/main/index.ts`, before `app.whenReady()`:

```ts
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, commandLine) => {
    const mainWindow = BrowserWindow.getAllWindows()[0]
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()

      // Open file from command line args
      const filePath = commandLine.find((arg) => arg.endsWith('.md') || arg.endsWith('.markdown'))
      if (filePath) {
        mainWindow.webContents.send('menu:open-file', filePath)
      }
    }
  })
}
```

- [ ] **Step 2: Handle open-file events on macOS**

```ts
app.on('open-file', (event, filePath) => {
  event.preventDefault()
  const mainWindow = BrowserWindow.getAllWindows()[0]
  if (mainWindow) {
    mainWindow.webContents.send('menu:open-file', filePath)
  }
})
```

- [ ] **Step 3: Verify single instance**

```bash
pnpm dev
```

Try launching a second instance — it should focus the first window instead of opening a new one. Close window.

- [ ] **Step 4: Commit**

```bash
git add src/main/index.ts
git commit -m "feat: add single-instance lock and macOS open-file handler"
```

---

### Task 24: Build configuration for macOS and Windows

**Files:**
- Modify: `package.json` (add electron-builder config)

- [ ] **Step 1: Add electron-builder config to package.json**

Add to `package.json`:

```json
{
  "build": {
    "appId": "com.mark.editor",
    "productName": "Mark",
    "directories": {
      "output": "dist"
    },
    "files": [
      "out/**/*"
    ],
    "mac": {
      "category": "public.app-category.developer-tools",
      "target": ["dmg", "zip"],
      "icon": "resources/icon.icns",
      "darkModeSupport": true,
      "fileAssociations": [
        {
          "ext": ["md", "markdown"],
          "name": "Markdown Document",
          "role": "Editor"
        }
      ]
    },
    "win": {
      "target": ["nsis"],
      "icon": "resources/icon.ico",
      "fileAssociations": [
        {
          "ext": ["md", "markdown"],
          "name": "Markdown Document"
        }
      ]
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true
    }
  }
}
```

- [ ] **Step 2: Add build scripts to package.json**

```json
{
  "scripts": {
    "build": "electron-vite build",
    "build:mac": "electron-vite build && electron-builder --mac",
    "build:win": "electron-vite build && electron-builder --win"
  }
}
```

- [ ] **Step 3: Test the build**

```bash
pnpm build
```

Expected: Build succeeds, output in `out/` directory.

- [ ] **Step 4: Commit**

```bash
git add package.json
git commit -m "feat: add electron-builder config for macOS and Windows packaging"
```

---

## Summary

24 tasks across 13 phases:

| Phase | Tasks | What it delivers |
|-------|-------|-----------------|
| 1: Scaffold | 1-2 | Electron app shell with IPC |
| 2: Stores | 3-5 | Editor, UI, and file tree state management |
| 3: Core UI | 6-9 | Styles, titlebar, tabs, status bar |
| 4: WYSIWYG | 10 | Milkdown inline Markdown editor |
| 5: Source | 11 | CodeMirror 6 source mode toggle |
| 6: Sidebar | 12-13 | File tree and outline panels |
| 7: Shortcuts | 14 | Global keyboard shortcuts |
| 8: Files | 15 | Auto-save, manual save, recent files |
| 9: Welcome | 16 | Welcome screen with recent files |
| 10: Menu & Export | 17-18 | Native menu, PDF/HTML export |
| 11: Themes | 19 | Light/dark theme with system detection |
| 12: Palette | 20 | Command palette |
| 13: Extensions | 21-22 | KaTeX math, Mermaid diagrams |
| 14: Platform | 23-24 | Single instance, build config |

After Phase 5, you have a working editor. Each subsequent phase adds a layer. The app is usable and testable at every boundary.
