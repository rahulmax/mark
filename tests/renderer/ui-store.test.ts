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
