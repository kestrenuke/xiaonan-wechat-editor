import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { createArticleTemplatePackage, parseTemplatePackage } from '../src/services/templatePackage'
import { makeArticle } from './helpers'

const examples = ['brand-launch', 'knowledge-tutorial', 'new-year-2027']

describe('社区模板包示例', () => {
  for (const name of examples) {
    it(`${name} 可通过正式导入校验`, async () => {
      const path = `${process.cwd()}/examples/templates/${name}.xiaonan.json`
      const value = parseTemplatePackage(JSON.parse(await readFile(path, 'utf8')))
      expect(value.format).toBe('xiaonan-template')
      expect(value.name.length).toBeGreaterThan(4)
      if (name === 'brand-launch') expect(value.theme?.primary).toBe('#7257e8')
      if (name === 'new-year-2027') expect(JSON.stringify(value.article?.content)).toContain('svgScene')
    })
  }

  it('可从 Vue 响应式当前文章安全导出模板包', () => {
    const article = reactive(makeArticle())
    const value = createArticleTemplatePackage(article)
    expect(value.article?.title).toBe(article.title)
    expect(JSON.stringify(value)).not.toContain('apiKey')
  })
})
