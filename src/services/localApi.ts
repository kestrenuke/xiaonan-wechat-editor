export function localApiHeaders(init?: HeadersInit) {
  const headers = new Headers(init)
  const token = document.querySelector<HTMLMetaElement>('meta[name="xiaonan-local-token"]')?.content ?? ''
  headers.set('X-Xiaonan-Token', token)
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  return headers
}

export function fetchLocalApi(path: string, init?: RequestInit) {
  return fetch(path, { ...init, headers: localApiHeaders(init?.headers), credentials: 'same-origin' })
}
