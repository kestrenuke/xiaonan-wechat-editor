import { describe, expect, it } from 'vitest'
import type { Editor } from '@tiptap/vue-3'
import { findMatches, replaceAllMatches, replaceMatch } from '../src/editor/findReplace'

function mockEditor(text: string) {
  const calls: string[] = []
  const textNode = { isText: true, text }
  const chain = {
    focus() { return this },
    deleteRange() { return this },
    insertContentAt(position: number, content: string) { calls.push(`${position}:${content}`); return this },
    setTextSelection() { return this },
    scrollIntoView() { return this },
    run() { return undefined },
  }
  const editor = {
    state: { doc: { descendants(callback: (node: unknown, pos: number) => boolean | void) { callback(textNode, 1); return true } } },
    chain: () => chain,
  }
  return { editor: editor as unknown as Editor, calls }
}

describe('findReplace', () => {
  it('按不区分大小写收集当前文本中的匹配项', () => {
    const { editor } = mockEditor('苹果 苹果 梨 Apple')
    const matches = findMatches(editor, '苹果')
    expect(matches).toHaveLength(2)
    expect(matches[0].text).toBe('苹果')
    expect(findMatches(editor, '')).toHaveLength(0)
  })

  it('替换当前匹配项并写入指定位置', () => {
    const { editor, calls } = mockEditor('旧文案 旧文案')
    const matches = findMatches(editor, '旧文案')
    replaceMatch(editor, matches[0], '新文案')
    expect(calls).toEqual([`${matches[0].from}:新文案`])
  })

  it('一次性返回并替换全部匹配项', () => {
    const { editor, calls } = mockEditor('重复 重复 重复')
    const count = replaceAllMatches(editor, '重复', '保留')
    expect(count).toBe(3)
    expect(calls).toHaveLength(3)
  })
})
