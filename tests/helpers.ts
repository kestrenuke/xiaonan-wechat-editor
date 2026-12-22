import { themes } from '../src/editor/themes'
import type { ArticleDocument } from '../src/types/article'

export function makeArticle(): ArticleDocument {
  return {
    version: 1,
    title: '测试文章',
    content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '第一段' }] }] },
    theme: { ...themes[0] },
    updatedAt: 123,
  }
}
