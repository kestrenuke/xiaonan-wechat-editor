import type { Editor } from '@tiptap/vue-3'
import type { Node } from '@tiptap/pm/model'
import { NodeSelection } from '@tiptap/pm/state'
import type { BlockTemplate } from '../../types/article'

export interface SelectedBlock {
  node: Node
  pos: number
}

export function getSelectedBlock(editor: Editor): SelectedBlock | null {
  const { $from } = editor.state.selection
  for (let depth = $from.depth; depth >= 0; depth -= 1) {
    const node = $from.node(depth)
    if (node.type.name === 'wechatBlock') return { node, pos: $from.before(depth) }
  }
  return null
}

export function getSelectedScene(editor: Editor): SelectedBlock | null {
  const selection = editor.state.selection
  return selection instanceof NodeSelection && selection.node.type.name === 'svgScene' ? { node: selection.node, pos: selection.from } : null
}

export function getSelectedReusableBlock(editor: Editor): SelectedBlock | null {
  return getSelectedBlock(editor) ?? getSelectedScene(editor)
}

function getActionBlock(editor: Editor) { return getSelectedBlock(editor) ?? getSelectedScene(editor) }

export function insertBlock(editor: Editor, template: BlockTemplate) {
  const selected = getActionBlock(editor)
  const { $from } = editor.state.selection
  const position = selected ? selected.pos + selected.node.nodeSize : $from.depth > 0 ? $from.after(1) : editor.state.doc.content.size - 1
  editor.chain().focus().insertContentAt(position, JSON.parse(JSON.stringify(template.content))).run()
}

export function updateSelectedBlockColor(editor: Editor, color: string) {
  const block = getSelectedBlock(editor)
  if (!block) return
  editor.chain().focus().setNodeSelection(block.pos).updateAttributes('wechatBlock', { themeColor: color }).run()
}

export function duplicateSelectedBlock(editor: Editor) {
  const block = getActionBlock(editor)
  if (!block) return
  editor.chain().focus().insertContentAt(block.pos + block.node.nodeSize, block.node.toJSON()).run()
}

export function deleteSelectedBlock(editor: Editor) {
  const block = getActionBlock(editor)
  if (!block) return
  editor.chain().focus().deleteRange({ from: block.pos, to: block.pos + block.node.nodeSize }).run()
}

export function clearSelectedBlock(editor: Editor) {
  const block = getActionBlock(editor)
  if (!block) return
  const target = Math.min(block.pos + 1, editor.state.doc.content.size - 1)
  editor.chain().focus().setTextSelection(target).run()
}

export function handleBlockShortcuts(editor: Editor, event: KeyboardEvent): boolean {
  const selection = editor.state.selection
  if (!(selection instanceof NodeSelection) || !['wechatBlock', 'svgScene'].includes(selection.node.type.name)) return false

  if (event.key === 'Escape') {
    event.preventDefault()
    clearSelectedBlock(editor)
    return true
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    deleteSelectedBlock(editor)
    return true
  }
  if (event.key === 'ArrowUp' && canMoveSelectedBlock(editor, -1)) {
    event.preventDefault()
    moveSelectedBlock(editor, -1)
    return true
  }
  if (event.key === 'ArrowDown' && canMoveSelectedBlock(editor, 1)) {
    event.preventDefault()
    moveSelectedBlock(editor, 1)
    return true
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'd') {
    event.preventDefault()
    duplicateSelectedBlock(editor)
    return true
  }
  return false
}

export function canMoveSelectedBlock(editor: Editor, direction: -1 | 1) {
  const block = getActionBlock(editor)
  if (!block) return false
  const $pos = editor.state.doc.resolve(block.pos)
  const index = $pos.index()
  return direction === -1 ? index > 0 : index < $pos.parent.childCount - 1
}

export function moveSelectedBlock(editor: Editor, direction: -1 | 1) {
  const block = getActionBlock(editor)
  if (!block || !canMoveSelectedBlock(editor, direction)) return
  const $pos = editor.state.doc.resolve(block.pos)
  const index = $pos.index()
  const tr = editor.state.tr
  if (direction === -1) {
    const previous = $pos.parent.child(index - 1)
    const previousPos = block.pos - previous.nodeSize
    tr.replaceWith(previousPos, block.pos + block.node.nodeSize, [block.node, previous])
  } else {
    const next = $pos.parent.child(index + 1)
    tr.replaceWith(block.pos, block.pos + block.node.nodeSize + next.nodeSize, [next, block.node])
  }
  editor.view.dispatch(tr.scrollIntoView())
}
