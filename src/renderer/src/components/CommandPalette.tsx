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

  return useMemo(
    (): Command[] => [
      {
        id: 'toggle-mode',
        label: 'Toggle WYSIWYG/Source Mode',
        shortcut: '⌘E',
        action: toggleEditorMode
      },
      {
        id: 'toggle-tree',
        label: 'Toggle File Tree',
        shortcut: '⌘\\',
        action: toggleFileTree
      },
      {
        id: 'toggle-outline',
        label: 'Toggle Outline',
        shortcut: '⌘⇧L',
        action: toggleOutline
      },
      {
        id: 'theme-light',
        label: 'Theme: Light',
        action: (): void => setTheme('light')
      },
      {
        id: 'theme-dark',
        label: 'Theme: Dark',
        action: (): void => setTheme('dark')
      },
      {
        id: 'export-pdf',
        label: 'Export as PDF',
        action: (): void => {
          window.api.exportPDF()
        }
      },
      {
        id: 'new-file',
        label: 'New File',
        shortcut: '⌘N',
        action: (): void => {
          useEditorStore.getState().openTab('Untitled.md', '')
        }
      }
    ],
    [toggleEditorMode, toggleFileTree, toggleOutline, setTheme]
  )
}

interface PaletteBodyProps {
  onClose: () => void
}

function PaletteBody({ onClose }: PaletteBodyProps): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const commands = useCommands()

  const filtered = useMemo((): Command[] => {
    if (!query) return commands
    const lower = query.toLowerCase()
    return commands.filter((c) => c.label.toLowerCase().includes(lower))
  }, [query, commands])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      filtered[selectedIndex].action()
      onClose()
    }
  }

  return (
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
              onClose()
            }}
          >
            <span>{cmd.label}</span>
            {cmd.shortcut && <span className="command-palette-shortcut">{cmd.shortcut}</span>}
          </div>
        ))}
      </div>
    </div>
  )
}

export function CommandPalette(): React.JSX.Element | null {
  const isOpen = useUIStore((s) => s.commandPaletteOpen)
  const toggleCommandPalette = useUIStore((s) => s.toggleCommandPalette)

  if (!isOpen) return null

  return (
    <div className="command-palette-overlay" onClick={toggleCommandPalette}>
      <PaletteBody onClose={toggleCommandPalette} />
    </div>
  )
}
