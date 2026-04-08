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

const editorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      fontSize: '14px',
      fontFamily: "var(--editor-font, 'SF Mono', 'Menlo', monospace)"
    },
    '.cm-content': {
      padding: '20px 24px',
      caretColor: 'var(--text-primary)'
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
      borderLeftColor: 'var(--text-primary)'
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      background: 'var(--selection) !important'
    }
  },
  { dark: true }
)

export function SourceEditor({ content, onChange }: SourceEditorProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | undefined>(undefined)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    if (!containerRef.current) return

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        onChangeRef.current(update.state.doc.toString())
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
        editorTheme,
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={containerRef} className="source-editor" />
}
