import { describe, expect, it } from 'vitest'
import type { Editor } from '@tiptap/vue-3'
import { filterSlashTemplates, getSlashCommand, insertSlashTemplate } from '../src/editor/slashCommand'
import { blockTemplates } from '../src/editor/templates/blocks'

function editorWithText(text: string, offset = text.length, empty = true) {
  const parent = {
    type: { name: 'paragraph' },
    textContent: text,
    textBetween: (from: number, to: number) => text.slice(from, to),
  }
  const $from = { parent, parentOffset: offset, depth: 1, before: () => 0, after: () => text.length + 2 }
  return { state: { selection: { $from, empty } } } as unknown as Editor
}

describe('slashCommand', () => {
  it('只识别段首且光标位于指令末尾的斜杠命令', () => {
    expect(getSlashCommand(editorWithText('/问答'))).toEqual({ from: 0, to: 5, query: '问答' })
    expect(getSlashCommand(editorWithText('正文/问答'))).toBeNull()
    expect(getSlashCommand(editorWithText('/问答', 1))).toBeNull()
    expect(getSlashCommand(editorWithText('/问答', 3, false))).toBeNull()
  })

  it('按名称、描述和分类筛选内置及自定义组件', () => {
    const custom = { ...blockTemplates[0], id: 'custom-block-1', name: '团队问答', custom: true }
    expect(filterSlashTemplates([custom, ...blockTemplates], '问答').map(item => item.id)).toContain('custom-block-1')
    expect(filterSlashTemplates(blockTemplates, '不存在')).toHaveLength(0)
  })

  it('插入时清理指令段落并保留组件结构', () => {
    const calls: unknown[] = []
    const chain = {
      focus() { return this },
      deleteRange(range: unknown) { calls.push(['delete', range]); return this },
      insertContentAt(position: number, content: unknown) { calls.push(['insert', position, content]); return this },
      run() { calls.push(['run']); return true },
    }
    const editor = { chain: () => chain } as unknown as Editor
    insertSlashTemplate(editor, blockTemplates[0], { from: 0, to: 5, query: '问答' })
    expect(calls[0]).toEqual(['delete', { from: 0, to: 5 }])
    expect(calls[2]).toEqual(['run'])
    expect(JSON.stringify(calls)).toContain('wechatBlock')
  })
})
