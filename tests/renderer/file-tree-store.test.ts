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
