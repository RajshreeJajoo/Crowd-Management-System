export const API_BASE =
  (import.meta.env as Record<string, string | undefined>).VITE_API_BASE_URL?.replace(/\/$/, '') ||
  'https://hiring-dev.internal.kloudspot.com'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function messageFrom(body: unknown, status: number) {
  if (body && typeof body === 'object' && 'errorMessage' in body) {
    const value = (body as { errorMessage: unknown }).errorMessage
    if (typeof value === 'string' && value.trim()) return value
  }
  if (status === 401) return 'Invalid credentials'
  return `Request failed (${status})`
}

const inflight = new Map<string, Promise<unknown>>()

function requestKey(path: string, init: RequestInit, token?: string | null) {
  const method = (init.method ?? 'GET').toUpperCase()
  const body = typeof init.body === 'string' ? init.body : ''
  return `${method} ${path} ${token ?? ''} ${body}`
}

export async function api<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const key = requestKey(path, init, token)
  const pending = inflight.get(key)
  if (pending) return pending as Promise<T>

  const run = load<T>(path, init, token).finally(() => {
    if (inflight.get(key) === run) inflight.delete(key)
  })
  inflight.set(key, run)
  return run
}

async function load<T>(path: string, init: RequestInit, token?: string | null): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: 'no-store' })
  } catch {
    throw new ApiError(0, 'Cannot reach the crowd service. Check your connection and try again.')
  }

  const text = await response.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text) as unknown
    } catch {
      body = null
    }
  }

  if (!response.ok) throw new ApiError(response.status, messageFrom(body, response.status))
  return body as T
}

export function postJson(body: unknown): RequestInit {
  return { method: 'POST', body: JSON.stringify(body) }
}
