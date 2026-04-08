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
