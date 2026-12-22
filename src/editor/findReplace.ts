import type { Editor } from '@tiptap/vue-3'

export interface FindMatch {
  from: number
  to: number
  text: string
}

export function findMatches(editor: Editor, query: string): FindMatch[] {
  const keyword = query.trim().toLowerCase()
  if (!keyword) return []
  const matches: FindMatch[] = []
  editor.state.doc.descendants((node, pos) => {
    if (!node.isText) return true
    const text = node.text ?? ''
    const lower = text.toLowerCase()
    let index = lower.indexOf(keyword)
    while (index >= 0) {
      matches.push({ from: pos + index, to: pos + index + keyword.length, text: text.slice(index, index + keyword.length) })
      index = lower.indexOf(keyword, index + keyword.length)
    }
    return true
  })
  return matches
}

export function scrollToMatch(editor: Editor, match: FindMatch) {
  editor.chain().focus().setTextSelection({ from: match.from, to: match.to }).scrollIntoView().run()
}

export function replaceMatch(editor: Editor, match: FindMatch, replacement: string) {
  editor.chain().focus().deleteRange({ from: match.from, to: match.to }).insertContentAt(match.from, replacement).run()
}

export function replaceAllMatches(editor: Editor, query: string, replacement: string): number {
  const matches = findMatches(editor, query)
  for (const match of [...matches].reverse()) {
    editor.chain().focus().deleteRange({ from: match.from, to: match.to }).insertContentAt(match.from, replacement).run()
  }
  return matches.length
}
