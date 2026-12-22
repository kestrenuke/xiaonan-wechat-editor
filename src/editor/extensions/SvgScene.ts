import { Node, mergeAttributes } from '@tiptap/core'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import SvgSceneView from '../../components/editor/SvgSceneView.vue'
import { createSvgScene } from '../svgScene'

export const SvgScene = Node.create({
  name: 'svgScene',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      config: {
        default: createSvgScene(),
        parseHTML: element => {
          try { return JSON.parse(element.getAttribute('data-scene-config') || '{}') } catch { return createSvgScene() }
        },
        renderHTML: attributes => ({ 'data-scene-config': JSON.stringify(attributes.config) }),
      },
    }
  },
  parseHTML() { return [{ tag: 'section[data-svg-scene]' }] },
  renderHTML({ node, HTMLAttributes }) {
    return ['section', mergeAttributes(HTMLAttributes, { 'data-svg-scene': '', 'data-kind': node.attrs.config?.kind ?? 'expand' })]
  },
  addNodeView() { return VueNodeViewRenderer(SvgSceneView) },
})
