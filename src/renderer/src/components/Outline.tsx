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
        text: match[2].replace(/[*_`[\]]/g, ''),
        line: i
      })
    }
  }
  return headings
}

export function Outline(): React.JSX.Element | null {
  const showOutline = useUIStore((s) => s.showOutline)
  const activeTabId = useEditorStore((s) => s.activeTabId)
  const tabs = useEditorStore((s) => s.tabs)

  const activeTab = tabs.find((t) => t.id === activeTabId)
  const headings = useMemo(() => (activeTab ? parseHeadings(activeTab.content) : []), [activeTab])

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
