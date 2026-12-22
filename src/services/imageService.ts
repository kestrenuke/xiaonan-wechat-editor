import type { ProcessedImage } from '../types/article'

const acceptedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

function readAsDataUrl(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('图片读取失败，请重新选择'))
    reader.readAsDataURL(file)
  })
}

async function convertToPng(file: File) {
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = objectUrl
    await image.decode()
    const width = image.naturalWidth
    const height = image.naturalHeight
    if (!width || !height) throw new Error('图片尺寸无效，请换一张图片')
    const scale = Math.min(1, 2560 / width, 2560 / height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('当前浏览器无法转换图片，请使用新版 Chrome 或 Edge')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { src: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }
  } catch (error) {
    if (error instanceof Error && error.message.includes('图片')) throw error
    throw new Error('图片解码或转换失败，请先在图片工具中另存为 PNG', { cause: error })
  } finally { URL.revokeObjectURL(objectUrl) }
}

function measureImage(src: string) {
  return new Promise<{ width: number; height: number }>((resolve) => {
    const image = new Image()
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
    image.onerror = () => resolve({ width: 0, height: 0 })
    image.src = src
  })
}

export async function processImage(file: File): Promise<ProcessedImage> {
  if (!acceptedTypes.includes(file.type)) throw new Error('仅支持 JPEG、PNG、GIF 和 WebP 图片')
  if (!file.size) throw new Error('图片内容为空，请重新选择')
  if (file.size > 10 * 1024 * 1024) throw new Error('图片不能超过 10MB，请压缩后重试')
  const alt = file.name.replace(/\.[^.]+$/, '')
  const endpoint = import.meta.env.VITE_IMAGE_UPLOAD_ENDPOINT as string | undefined
  if (!endpoint) {
    if (file.type === 'image/gif' || file.type === 'image/webp') {
      const converted = await convertToPng(file)
      return {
        src: converted.src, alt, isLocal: true, width: converted.width, height: converted.height, size: file.size, mime: 'image/png',
        notice: file.type === 'image/gif' ? 'GIF 已转为 PNG 静态图，以确保公众号发布兼容；动画效果不会保留。' : 'WebP 已自动转为 PNG，可直接用于公众号草稿发布。',
      }
    }
    const src = await readAsDataUrl(file)
    const dimensions = await measureImage(src)
    return { src, alt, isLocal: true, ...dimensions, size: file.size, mime: file.type as ProcessedImage['mime'] }
  }
  const body = new FormData()
  body.append('file', file)
  let response: Response
  try { response = await fetch(endpoint, { method: 'POST', body, signal: AbortSignal.timeout(60_000) }) }
  catch { throw new Error('无法连接图片上传服务，请检查网络或图床配置') }
  if (!response.ok) throw new Error(`图片上传失败（${response.status}），请稍后重试`)
  const data = await response.json() as { url?: unknown; data?: { url?: unknown } }
  const url = typeof data.url === 'string' ? data.url : data.data?.url
  if (typeof url !== 'string' || !/^https:\/\//.test(url)) throw new Error('上传接口未返回有效的 HTTPS 图片地址')
  const dimensions = await measureImage(url)
  return { src: url, alt, isLocal: false, ...dimensions, size: file.size, mime: file.type as ProcessedImage['mime'] }
}
