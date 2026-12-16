import { useEffect, useState } from 'react'
import { ApiError, postJson } from '../api'
import { AlertFeed } from '../components/AlertFeed'
import { DemographicsChart, OccupancyChart } from '../components/Charts'
import { RangeTabs } from '../components/AppShell'
import { useAuth } from '../auth'
import { formatCount, formatMinutes, formatPeople, formatRangeLabel, percentChange, rangeFor, rangeTitle, sameTimeYesterday, shortZoneName } from '../lib/format'
import { useAlerts, useSiteLive } from '../live'
import { useSites } from '../sites'
import type { DemographicsResponse, DwellResponse, FootfallResponse, OccupancyResponse } from '../types'

type DashData = {
  occupancy: OccupancyResponse
  demographics: DemographicsResponse
  footfall: number
  dwell: number
  dwellRecords: number
  prevFootfall: number | null
  prevDwell: number | null
  fromUtc: number
  toUtc: number
}

function Delta({ current, previous, metric }: { current: number; previous: number | null; metric: string }) {
  const pct = percentChange(current, previous)
  if (previous == null) return null
  if (pct == null) return <p className="delta delta-flat">No baseline yesterday</p>
  const dir = pct > 0.05 ? 'up' : pct < -0.05 ? 'down' : 'flat'
  const arrow = dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→'
  const extreme = Math.abs(pct) >= 300
  const text = extreme
    ? pct > 0
      ? `Far above yesterday's ${metric}`
      : `Far below yesterday's ${metric}`
    : `${pct > 0 ? '+' : ''}${pct.toFixed(1)}% ${metric} vs same time yesterday`
  return (
    <p className={`delta delta-${dir}`}>
      <span aria-hidden="true">{arrow} </span>
      {text}
    </p>
  )
}

export function DashboardPage() {
  const { request } = useAuth()
  const { site, sites, range } = useSites()
  const alerts = useAlerts()
  const live = useSiteLive(site?.siteId)
  const [data, setData] = useState<DashData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!site) return
    const venue = site
    let ignore = false

    const load = async (initial: boolean) => {
      if (initial) {
        setLoading(true)
        setData(null)
      } else {
        setRefreshing(true)
      }
      setError(null)
      const now = new Date()
      const span = rangeFor(venue.timezone, range, now)
      const compare = range === 'today' ? sameTimeYesterday(venue.timezone, now) : null
      const body = { siteId: venue.siteId, fromUtc: span.fromUtc, toUtc: span.toUtc }
      try {
        const [occupancy, demographics, footfall, dwell, prevFoot, prevDwell] = await Promise.all([
          request<OccupancyResponse>('/api/analytics/occupancy', postJson(body)),
          request<DemographicsResponse>('/api/analytics/demographics', postJson(body)),
          request<FootfallResponse>('/api/analytics/footfall', postJson(body)),
          request<DwellResponse>('/api/analytics/dwell', postJson(body)),
          compare
            ? request<FootfallResponse>('/api/analytics/footfall', postJson({ siteId: venue.siteId, ...compare }))
            : Promise.resolve(null),
          compare
            ? request<DwellResponse>('/api/analytics/dwell', postJson({ siteId: venue.siteId, ...compare }))
            : Promise.resolve(null),
        ])
        if (ignore) return
        setData({
          occupancy,
          demographics,
          footfall: footfall.footfall,
          dwell: dwell.avgDwellMinutes,
          dwellRecords: dwell.dwellRecords,
          prevFootfall: prevFoot?.footfall ?? null,
          prevDwell: prevDwell?.avgDwellMinutes ?? null,
          fromUtc: span.fromUtc,
          toUtc: span.toUtc,
        })
      } catch (reason) {
        if (ignore) return
        setError(reason instanceof ApiError ? reason.message : 'Could not load analytics.')
      } finally {
        if (!ignore) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    }

    void load(true)
    const timer = window.setInterval(() => {
      if (document.hidden) return
      void load(false)
    }, 60_000)
    return () => {
      ignore = true
      window.clearInterval(timer)
    }
  }, [site, range, request, nonce])

  if (!site) return null
  const title = rangeTitle(range)
  const maxZone = live ? Math.max(site.zones.reduce((max, zone) => Math.max(max, live.zones[zone.zoneId] ?? 0), 0), 1) : 1

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            {site.city}, {site.country}
          </p>
          <h1>{site.name}</h1>
          <p className="sub">
            {data ? formatRangeLabel(data.fromUtc, data.toUtc, site.timezone) : 'Loading the selected window'} · {site.timezone.replaceAll('_', ' ')}
          </p>
        </div>
        <div className="page-tools">
          <RangeTabs />
          <button type="button" className="btn-ghost" onClick={() => setNonce((value) => value + 1)} disabled={loading || refreshing}>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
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

      {loading && !data ? (
        <div className="kpis" aria-busy="true" aria-live="polite">
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
          <p className="sr-only">Loading analytics</p>
        </div>
      ) : null}

      {data ? (
        <>
          <section className="kpis" aria-label="Summary">
            <article className="kpi kpi-live">
              <p className="kpi-label">Live occupancy</p>
              <p className="kpi-value">{live ? formatCount(live.siteOccupancy) : '—'}</p>
              <p className="kpi-note">{live ? 'People on site right now' : 'Waiting for the live feed'}</p>
              <ul className="zones">
                {site.zones.map((zone) => {
                  const count = live?.zones[zone.zoneId]
                  const width = count == null ? 0 : Math.min(100, (count / maxZone) * 100)
                  return (
                    <li key={zone.zoneId}>
                      <div className="zone-meta">
                        <span className={`sev-dot sev-${zone.securityLevel}`} title={zone.securityLevel} />
                        <span title={zone.name}>{shortZoneName(zone.name, site.name)}</span>
                        <strong>{count == null ? '—' : formatCount(count)}</strong>
                      </div>
                      <div className="meter" aria-hidden="true">
                        <span style={{ width: `${width}%` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </article>

            <article className="kpi kpi-foot">
              <p className="kpi-label">{title} footfall</p>
              <p className="kpi-value">{formatCount(data.footfall)}</p>
              <p className="kpi-note">Entry events, not unique visitors</p>
              {range === 'today' ? (
                <>
                  <p className="compare-abs">
                    Same time yesterday: {data.prevFootfall == null ? '—' : formatCount(data.prevFootfall)}
                  </p>
                  <Delta current={data.footfall} previous={data.prevFootfall} metric="footfall" />
                </>
              ) : null}
            </article>

            <article className="kpi kpi-dwell">
              <p className="kpi-label">Average dwell</p>
              <p className="kpi-value kpi-value-sm">{formatMinutes(data.dwell)}</p>
              <p className="kpi-note">Across {formatCount(data.dwellRecords)} completed visits</p>
              {range === 'today' ? (
                <>
                  <p className="compare-abs">
                    Same time yesterday: {data.prevDwell == null ? '—' : formatMinutes(data.prevDwell)}
                  </p>
                  <Delta current={data.dwell} previous={data.prevDwell} metric="average" />
                </>
              ) : null}
            </article>
          </section>

          <section className="split">
            <article className="panel">
              <div className="panel-head">
                <div>
                  <h2>Occupancy over time</h2>
                  <p>Hourly average number of people present</p>
                </div>
              </div>
              <OccupancyChart buckets={data.occupancy.buckets ?? []} range={range} />
            </article>
            <AlertFeed alerts={alerts} site={site} sites={sites} />
          </section>

          <article className="panel demo-panel">
            <div className="panel-head">
              <div>
                <h2>Demographics</h2>
                <p>Hourly average male and female presence, plus the current mix</p>
              </div>
              <ul className="inline-legend">
                <li>
                  <i className="swatch male" /> Male
                </li>
                <li>
                  <i className="swatch female" /> Female
                </li>
              </ul>
            </div>
            <DemographicsChart
              buckets={data.demographics.buckets ?? []}
              range={range}
              liveGender={live?.genderCount ?? null}
            />
          </article>
        </>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {live ? `Live occupancy ${formatPeople(live.siteOccupancy)}` : ''}
      </p>
    </div>
  )
}
