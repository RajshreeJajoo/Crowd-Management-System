import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import { useConnectionStatus } from '../live'
import { useSites } from '../sites'
import type { RangeKey } from '../lib/format'

const RANGES: { id: RangeKey; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: '7 days' },
]

export function RangeTabs() {
  const { range, setRange } = useSites()
  return (
    <div className="segmented" role="group" aria-label="Time range">
      {RANGES.map((item) => (
        <button key={item.id} type="button" className={range === item.id ? 'on' : ''} onClick={() => setRange(item.id)}>
          {item.label}
        </button>
      ))}
    </div>
  )
}

export function AppShell() {
  const { user, logout } = useAuth()
  const status = useConnectionStatus()
  const { sites, site, selectSite, status: siteStatus, error, retry } = useSites()
  const liveLabel = status === 'live' ? 'Live' : status === 'offline' ? 'Reconnecting' : 'Connecting'

  return (
    <div className="app">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand" end>
            <span className="mark" aria-hidden="true">
              <svg viewBox="0 0 48 48">
                <path d="M8 40V22a16 16 0 0 1 32 0v18" fill="none" stroke="currentColor" strokeWidth="3" />
                <path d="M18 40V26a6 6 0 0 1 12 0v14" fill="none" stroke="currentColor" strokeWidth="3" />
              </svg>
            </span>
            <span>
              <strong>Crowd</strong>
              <small>Management</small>
            </span>
          </NavLink>

          <nav className="nav" aria-label="Primary">
            <NavLink to="/" end>
              Overview
            </NavLink>
            <NavLink to="/entries">Entries</NavLink>
          </nav>

          <div className="top-actions">
            <p className={`live-pill ${status}`} aria-live="polite">
              <span className="dot" aria-hidden="true" />
              {liveLabel}
            </p>
            <label className="venue">
              <span className="sr-only">Venue</span>
              <select
                value={site?.siteId ?? ''}
                onChange={(event) => selectSite(event.target.value)}
                disabled={siteStatus !== 'ready' || sites.length === 0}
              >
                {sites.length === 0 ? <option value="">No venues</option> : null}
                {sites.map((item) => (
                  <option key={item.siteId} value={item.siteId}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="user-menu">
              <span title={user?.email}>{user?.name}</span>
              <button type="button" className="btn-text" onClick={logout}>
                Log out
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="content" className="wrap">
        {siteStatus === 'loading' ? <p className="status-line">Loading venues…</p> : null}
        {siteStatus === 'error' ? (
          <div className="banner" role="alert">
            <p>{error}</p>
            <button type="button" className="btn-ghost" onClick={retry}>
              Try again
            </button>
          </div>
        ) : null}
        {siteStatus === 'ready' && !site ? <p className="status-line">No venues are available for this account.</p> : null}
        {siteStatus === 'ready' && site ? <Outlet /> : null}
      </main>
    </div>
  )
}
