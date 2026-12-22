import type { ExportResult } from '../types/article'

async function copyWithSelection(result: ExportResult) {
  const container = document.createElement('div')
  container.contentEditable = 'true'
  container.style.position = 'fixed'
  container.style.left = '-9999px'
  container.innerHTML = result.html
  document.body.append(container)
  const selection = window.getSelection()
  const range = document.createRange()
  range.selectNodeContents(container)
  selection?.removeAllRanges()
  selection?.addRange(range)
  const copied = document.execCommand('copy')
  selection?.removeAllRanges()
  container.remove()
  if (copied) return
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
    await navigator.clipboard.writeText(result.plainText)
  } catch {
    throw new Error('复制失败，请检查浏览器剪贴板权限后重试')
  }
}

export async function copyRichText(result: ExportResult) {
  if (navigator.clipboard && 'ClipboardItem' in window) {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([result.html], { type: 'text/html' }),
        'text/plain': new Blob([result.plainText], { type: 'text/plain' }),
      })
      await Promise.race([
        navigator.clipboard.write([item]),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('clipboard timeout')), 1500)),
      ])
      return
    } catch {
      return copyWithSelection(result)
    }
  }
  return copyWithSelection(result)
}
