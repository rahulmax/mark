import { Editor, rootCtx, defaultValueCtx } from '@milkdown/core'
import { commonmark } from '@milkdown/preset-commonmark'
import { gfm } from '@milkdown/preset-gfm'
import { listener, listenerCtx } from '@milkdown/plugin-listener'
import { Milkdown, MilkdownProvider, useEditor } from '@milkdown/react'

interface WysiwygEditorProps {
  content: string
  onChange: (markdown: string) => void
}

function MilkdownEditor({ content, onChange }: WysiwygEditorProps): React.JSX.Element {
  useEditor((root) =>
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

export function WysiwygEditor({ content, onChange }: WysiwygEditorProps): React.JSX.Element {
  return (
    <MilkdownProvider>
      <div className="wysiwyg-editor">
        <MilkdownEditor content={content} onChange={onChange} />
      </div>
    </MilkdownProvider>
  )
}
