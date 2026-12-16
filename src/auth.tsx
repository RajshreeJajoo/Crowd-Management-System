import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, api } from './api'
import type { SessionUser } from './types'

const TOKEN_KEY = 'cms.token'

type Session = { token: string; user: SessionUser }

type AuthValue = {
  token: string | null
  user: SessionUser | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  request: <T>(path: string, init?: RequestInit) => Promise<T>
}

const AuthContext = createContext<AuthValue | null>(null)

function decodeUser(token: string): SessionUser | null {
  try {
    const part = token.split('.')[1]
    if (!part) return null
    const pad = (4 - (part.length % 4)) % 4
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(pad))) as {
      sub?: string
      email?: string
      name?: string
      role?: string
      exp?: number
    }
    if (typeof json.exp !== 'number' || json.exp * 1000 <= Date.now()) return null
    if (typeof json.email !== 'string' || typeof json.name !== 'string') return null
    return {
      sub: String(json.sub ?? ''),
      email: json.email,
      name: json.name,
      role: String(json.role ?? 'user'),
      exp: json.exp,
    }
  } catch {
    return null
  }
}

function readSession(): Session | null {
  const token = sessionStorage.getItem(TOKEN_KEY)
  if (!token) return null
  const user = decodeUser(token)
  if (!user) {
    sessionStorage.removeItem(TOKEN_KEY)
    return null
  }
  return { token, user }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(readSession)

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY)
    setSession(null)
  }, [])

  useEffect(() => {
    if (!session) return
    const remaining = session.user.exp * 1000 - Date.now()
    const timer = window.setTimeout(() => logout(), Math.max(remaining, 0))
    return () => window.clearTimeout(timer)
  }, [session, logout])

  const login = useCallback(async (email: string, password: string) => {
    const result = await api<{ token?: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    if (!result?.token) throw new ApiError(401, 'Sign-in did not return a session.')
    const user = decodeUser(result.token)
    if (!user) throw new ApiError(401, 'Sign-in returned an unusable session.')
    sessionStorage.setItem(TOKEN_KEY, result.token)
    setSession({ token: result.token, user })
  }, [])

  const request = useCallback(
    async <T,>(path: string, init?: RequestInit) => {
      if (!session) throw new ApiError(401, 'Not signed in')
      try {
        return await api<T>(path, init, session.token)
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) logout()
        throw error
      }
    },
    [session, logout],
  )

  const value = useMemo<AuthValue>(
    () => ({
      token: session?.token ?? null,
      user: session?.user ?? null,
      login,
      logout,
      request,
    }),
    [session, login, logout, request],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
