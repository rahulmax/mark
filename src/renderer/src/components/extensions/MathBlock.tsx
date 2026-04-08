import { useEffect, useRef, useState } from 'react'

let katexPromise: Promise<typeof import('katex')> | null = null

function loadKaTeX(): Promise<typeof import('katex')> {
  if (!katexPromise) {
    katexPromise = import('katex').then((mod) => {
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

interface MathBlockProps {
  content: string
  displayMode: boolean
}

export function MathBlock({ content, displayMode }: MathBlockProps): React.JSX.Element {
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
