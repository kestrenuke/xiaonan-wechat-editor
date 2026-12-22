import { Node, mergeAttributes } from '@tiptap/core'

export const WechatBlock = Node.create({
  name: 'wechatBlock',
  group: 'block',
  content: 'block+',
  defining: true,
  draggable: true,
  addAttributes() {
    return {
      kind: { default: 'card' },
      themeColor: { default: '' },
    }
  },
  parseHTML() {
    return [{ tag: 'section[data-wechat-block]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['section', mergeAttributes(HTMLAttributes, {
      'data-wechat-block': '',
      'data-kind': HTMLAttributes.kind,
      class: 'wechat-block',
      style: HTMLAttributes.themeColor ? `--block-color:${HTMLAttributes.themeColor};` : '',
    }), 0]
  },
})
