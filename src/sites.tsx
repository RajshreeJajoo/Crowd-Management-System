import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError } from './api'
import { useAuth } from './auth'
import type { RangeKey } from './lib/format'
import type { Site } from './types'

const SITE_KEY = 'cms.siteId'

type SiteValue = {
  status: 'loading' | 'ready' | 'error'
  error: string | null
  sites: Site[]
  site: Site | null
  selectSite: (siteId: string) => void
  range: RangeKey
  setRange: (range: RangeKey) => void
  retry: () => void
}

const SiteContext = createContext<SiteValue | null>(null)

export function SiteProvider({ children }: { children: ReactNode }) {
  const { request } = useAuth()
  const [status, setStatus] = useState<SiteValue['status']>('loading')
  const [error, setError] = useState<string | null>(null)
  const [sites, setSites] = useState<Site[]>([])
  const [siteId, setSiteId] = useState('')
  const [range, setRange] = useState<RangeKey>('today')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let ignore = false
    setStatus('loading')
    setError(null)
    request<Site[]>('/api/sites')
      .then((next) => {
        if (ignore) return
        setSites(next)
        setSiteId((current) => {
          const saved = sessionStorage.getItem(SITE_KEY)
          if (current && next.some((site) => site.siteId === current)) return current
          if (saved && next.some((site) => site.siteId === saved)) return saved
          return next[0]?.siteId ?? ''
        })
        setStatus('ready')
      })
      .catch((reason: unknown) => {
        if (ignore) return
        setStatus('error')
        setError(reason instanceof ApiError ? reason.message : 'Could not load venues.')
      })
    return () => {
      ignore = true
    }
  }, [request, attempt])

  const selectSite = (nextId: string) => {
    setSiteId(nextId)
    sessionStorage.setItem(SITE_KEY, nextId)
  }

  const site = sites.find((item) => item.siteId === siteId) ?? null

  const value = useMemo<SiteValue>(
    () => ({
      status,
      error,
      sites,
      site,
      selectSite,
      range,
      setRange,
      retry: () => setAttempt((value) => value + 1),
    }),
    [status, error, sites, site, range],
  )

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}

export function useSites() {
  const value = useContext(SiteContext)
  if (!value) throw new Error('useSites must be used within SiteProvider')
  return value
}
