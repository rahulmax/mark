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
