import { Editor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { TextStyle } from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import type { JSONContent } from '@tiptap/core'
import { WechatBlock } from './extensions/WechatBlock'
import { WechatImage } from './extensions/WechatImage'
import { SvgScene } from './extensions/SvgScene'
import { handleBlockShortcuts } from './commands/blocks'

interface EditorOptions {
  content: JSONContent
  onUpdate: (content: JSONContent) => void
  onSelection: () => void
  onImage: (file: File, position?: number) => void
  onKeyDown?: (event: KeyboardEvent) => boolean
}

export function createArticleExtensions() {
  return [
    StarterKit.configure({ link: { openOnClick: false, HTMLAttributes: { rel: 'noopener noreferrer' } } }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
    WechatBlock,
    WechatImage,
    SvgScene,
  ]
}

export function createArticleEditor(options: EditorOptions) {
  const insertImage = (file: File, position?: number) => options.onImage(file, position)
  const editorHolder: { current?: Editor } = {}
  editorHolder.current = new Editor({
    content: options.content,
    extensions: createArticleExtensions(),
    editorProps: {
      attributes: { class: 'article-prose', 'aria-label': '公众号正文编辑区' },
      handlePaste(_view, event) {
        const file = Array.from(event.clipboardData?.files ?? []).find(item => item.type.startsWith('image/'))
        if (!file) return false
        event.preventDefault()
        insertImage(file)
        return true
      },
      handleDrop(view, event, _slice, moved) {
        if (moved) return false
        const file = Array.from(event.dataTransfer?.files ?? []).find(item => item.type.startsWith('image/'))
        if (!file) return false
        event.preventDefault()
        insertImage(file, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos)
        return true
      },
      handleKeyDown(_view, event) {
        if (!editorHolder.current) return false
        if (options.onKeyDown?.(event)) return true
        return handleBlockShortcuts(editorHolder.current, event)
      },
    },
    onUpdate({ editor }) { options.onUpdate(editor.getJSON()) },
    onSelectionUpdate: options.onSelection,
    onTransaction: options.onSelection,
  })
  return editorHolder.current
}
