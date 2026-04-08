import { useEffect, useRef, useState } from 'react'

let mermaidPromise: Promise<typeof import('mermaid')> | null = null
let initialized = false

function loadMermaid(): Promise<typeof import('mermaid')> {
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

export function MermaidBlock({ content }: { content: string }): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const [svg, setSvg] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!content.trim()) return

    const id = `mermaid-${++renderCount}`

    loadMermaid().then(async (mermaid) => {
      try {
        const result = await mermaid.default.render(id, content)
        setSvg(result.svg)
        setError(null)
      } catch (e) {
        setError((e as Error).message)
      }
    })
  }, [content])

  if (error) {
    return (
      <div
        style={{
          background: 'var(--code-bg)',
          border: '1px solid var(--code-border)',
          borderRadius: '6px',
          padding: '14px',
          color: 'var(--text-muted)',
          fontFamily: 'monospace',
          fontSize: '13px'
        }}
      >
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
