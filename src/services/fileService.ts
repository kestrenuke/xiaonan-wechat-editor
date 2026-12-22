export function downloadFile(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function readJsonFile(file: File): Promise<unknown> {
  if (file.size > 20 * 1024 * 1024) throw new Error('草稿文件不能超过 20MB')
  try {
    return JSON.parse(await file.text())
  } catch {
    throw new Error('文件无法解析，请选择小南编辑器导出的 JSON 草稿')
  }
}

export function safeFilename(title: string) {
  return title.trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 60) || '未命名文章'
}
