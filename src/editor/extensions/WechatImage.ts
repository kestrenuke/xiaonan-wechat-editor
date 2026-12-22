import { Node, mergeAttributes } from '@tiptap/core'

export const WechatImage = Node.create({
  name: 'wechatImage',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: '' },
      alt: { default: '' },
      width: { default: 100 },
      alignment: { default: 'center' },
      isLocal: { default: false },
    }
  },
  parseHTML() {
    return [{ tag: 'img[data-wechat-image]' }]
  },
  renderHTML({ HTMLAttributes }) {
    const alignment = HTMLAttributes.alignment as string
    const margin = alignment === 'left' ? '0 auto 0 0' : alignment === 'right' ? '0 0 0 auto' : '0 auto'
    return ['img', mergeAttributes(HTMLAttributes, {
      'data-wechat-image': '',
      style: `display:block;width:${HTMLAttributes.width}%;max-width:100%;height:auto;margin:${margin};`,
    })]
  },
})
