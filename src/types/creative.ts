import type { ArticleDocument, ArticleTheme, BlockTemplate } from './article'

export type ImageAssetSource = 'upload' | 'ai' | 'import'

export interface ImageAsset {
  id: string
  hash: string
  name: string
  src: string
  mime: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
  size: number
  width: number
  height: number
  source: ImageAssetSource
  createdAt: number
  updatedAt: number
}

export interface ImageAssetReference {
  articleId: string
  articleTitle: string
  count: number
}

export interface TemplatePackageAsset {
  id: string
  name: string
  src: string
  width: number
  height: number
}

export type TemplatePackageKind = 'block' | 'article' | 'bundle'

export interface XiaonanTemplatePackage {
  format: 'xiaonan-template'
  version: 1
  id: string
  name: string
  description: string
  author: string
  kind: TemplatePackageKind
  createdAt: number
  block?: BlockTemplate
  article?: ArticleDocument
  theme?: ArticleTheme
  assets: TemplatePackageAsset[]
}
