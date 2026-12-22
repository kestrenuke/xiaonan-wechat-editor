import type { Editor } from '@tiptap/vue-3'
import type { BlockTemplate } from '../types/article'

export interface SlashCommandState {
  from: number
  to: number
  query: string
}

export function getSlashCommand(editor: Editor): SlashCommandState | null {
  const { $from, empty } = editor.state.selection
  if (!empty || $from.parent.type.name !== 'paragraph') return null
  const before = $from.parent.textBetween(0, $from.parentOffset, '', '')
  const match = before.match(/^\/([^\s/]*)$/)
  if (!match || $from.parent.textContent !== before) return null
  return { from: $from.before($from.depth), to: $from.after($from.depth), query: match[1] }
}

export function filterSlashTemplates(templates: BlockTemplate[], query: string) {
  const keyword = query.trim().toLowerCase()
  if (!keyword) return templates
  return templates.filter(template => `${template.name} ${template.description} ${template.category} ${template.variant ?? ''}`.toLowerCase().includes(keyword))
}

export function insertSlashTemplate(editor: Editor, template: BlockTemplate, range: SlashCommandState) {
  editor.chain().focus().deleteRange({ from: range.from, to: range.to }).insertContentAt(range.from, JSON.parse(JSON.stringify(template.content))).run()
}
