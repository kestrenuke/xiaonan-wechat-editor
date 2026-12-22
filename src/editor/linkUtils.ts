export function normalizeHttpHref(input: string): string | null {
  const value = input.trim()
  if (!value) return null
  const candidate = /^www\./i.test(value) ? `https://${value}` : value
  if (!/^https?:\/\//i.test(candidate)) return null
  try {
    const url = new URL(candidate)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}
