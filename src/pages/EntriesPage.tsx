import { useEffect, useRef, useState } from 'react'
import { ApiError, postJson } from '../api'
import { useAuth } from '../auth'
import { RangeTabs } from '../components/AppShell'
import { formatCount, formatInstant, formatMinutes, formatRangeLabel, rangeFor, shortZoneName } from '../lib/format'
import { useLatestAlertId } from '../live'
import { useSites } from '../sites'
import type { EntryExitResponse, EntryRecord } from '../types'

const PAGE_SIZE = 20

type PageSummary = {
  totalRecords: number
  totalPages: number
}

function genderLabel(gender: string | undefined) {
  if (!gender) return '—'
  return gender.charAt(0).toUpperCase() + gender.slice(1)
}

export function EntriesPage() {
  const { request } = useAuth()
  const { site, range } = useSites()
  const latestAlert = useLatestAlertId(site?.siteId)
  const [page, setPage] = useState(1)
  const [data, setData] = useState<EntryExitResponse | null>(null)
  const [summary, setSummary] = useState<PageSummary | null>(null)
  const [windowLabel, setWindowLabel] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)
  const loadedKey = useRef('')
  const lastLiveRefresh = useRef(0)
  const primedAlert = useRef(false)
  const scope = site ? `${site.siteId}:${range}` : ''
  const [scopeKey, setScopeKey] = useState(scope)

  if (scope && scope !== scopeKey) {
    setScopeKey(scope)
    setPage(1)
    setData(null)
    setSummary(null)
    lastLiveRefresh.current = Date.now()
  }

  useEffect(() => {
    if (!primedAlert.current) {
      primedAlert.current = true
      lastLiveRefresh.current = Date.now()
      return
    }
    if (!latestAlert || page !== 1) return
    if (Date.now() - lastLiveRefresh.current < 4000) return
    lastLiveRefresh.current = Date.now()
    const timer = window.setTimeout(() => setNonce((value) => value + 1), 600)
    return () => window.clearTimeout(timer)
  }, [latestAlert, page])

  useEffect(() => {
    if (!site) return
    const venue = site
    let ignore = false
    const key = `${venue.siteId}:${range}:${page}`
    const background = loadedKey.current === key
    if (!background) {
      setLoading(true)
      setData(null)
    }
    setError(null)
    const now = new Date()
    const span = rangeFor(venue.timezone, range, now)

    request<EntryExitResponse>(
      '/api/analytics/entry-exit',
      postJson({
        siteId: venue.siteId,
        fromUtc: span.fromUtc,
        toUtc: span.toUtc,
        pageNumber: page,
        pageSize: PAGE_SIZE,
      }),
    )
      .then((result) => {
        if (ignore) return
        loadedKey.current = key
        setWindowLabel(formatRangeLabel(span.fromUtc, span.toUtc, venue.timezone))
        setSummary({ totalRecords: result.totalRecords, totalPages: result.totalPages })
        setData(result)
      })
      .catch((reason: unknown) => {
        if (ignore) return
        setError(reason instanceof ApiError ? reason.message : 'Could not load entries.')
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })

    return () => {
      ignore = true
    }
  }, [site, range, page, request, nonce])

  if (!site) return null

  const records = data?.records ?? []
  const total = summary?.totalRecords ?? 0
  const totalPages = summary?.totalPages ?? 0
  const start = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const end = Math.min(page * PAGE_SIZE, total)
  const pageLabel = totalPages > 0 ? `Page ${formatCount(page)} of ${formatCount(totalPages)}` : 'Page …'

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            {site.city}, {site.country}
          </p>
          <h1>Crowd entries</h1>
          <p className="sub">
            {windowLabel ? `${windowLabel} · ` : ''}
            Newest activity first. Visitors still inside have no exit time.
          </p>
        </div>
        <div className="page-tools">
          <RangeTabs />
        </div>
      </header>

      {error ? (
        <div className="banner" role="alert">
          <p>{error}</p>
          <button type="button" className="btn-ghost" onClick={() => setNonce((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : null}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{site.name}</h2>
            <p>
              {loading && !data
                ? total > 0
                  ? `Loading page ${formatCount(page)} · ${formatCount(total)} records`
                  : 'Loading records…'
                : `Showing ${formatCount(start)}–${formatCount(end)} of ${formatCount(total)}`}
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Visitor entry and exit records</caption>
            <thead>
              <tr>
                <th scope="col">Visitor</th>
                <th scope="col">Gender</th>
                <th scope="col">Zone</th>
                <th scope="col">Entry</th>
                <th scope="col">Exit</th>
                <th scope="col">Dwell</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <EntryRow key={`${record.personId}-${record.entryUtc}`} record={record} timeZone={site.timezone} siteName={site.name} />
              ))}
            </tbody>
          </table>
          {!loading && records.length === 0 ? <p className="empty">No entry or exit records in this window.</p> : null}
          {loading && records.length === 0 ? <p className="empty">Loading records…</p> : null}
        </div>

        <div className="pager">
          <button type="button" className="btn-ghost" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading}>
            Previous
          </button>
          <p>{pageLabel}</p>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setPage((value) => value + 1)}
            disabled={loading || totalPages === 0 || page >= totalPages}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  )
}

function EntryRow({ record, timeZone, siteName }: { record: EntryRecord; timeZone: string; siteName: string }) {
  const inside = record.exitUtc == null
  return (
    <tr className={inside ? 'on-site' : undefined}>
      <td data-label="Visitor">
        <span className="visitor">
          {record.personName}
          {inside ? <em className="badge">On site</em> : null}
        </span>
      </td>
      <td data-label="Gender">{genderLabel(record.gender)}</td>
      <td data-label="Zone">
        <span className="zone-cell" title={record.zoneName}>
          <i className={`sev-dot sev-${record.severity}`} title={record.severity} />
          {shortZoneName(record.zoneName, siteName)}
        </span>
      </td>
      <td data-label="Entry">{formatInstant(record.entryUtc, timeZone)}</td>
      <td data-label="Exit">{inside ? '—' : formatInstant(record.exitUtc, timeZone)}</td>
      <td data-label="Dwell">{inside || record.dwellMinutes == null ? 'In progress' : formatMinutes(record.dwellMinutes)}</td>
    </tr>
  )
}
