import { useState } from 'react'
import { directionLabel, formatClock, shortZoneName } from '../lib/format'
import type { AlertEvent, Site } from '../types'

export function AlertFeed({
  alerts,
  site,
  sites,
}: {
  alerts: AlertEvent[]
  site: Site
  sites: Site[]
}) {
  const [scope, setScope] = useState<'site' | 'all'>('site')
  const zones = new Map(sites.map((item) => [item.siteId, item.timezone]))
  const visible = scope === 'site' ? alerts.filter((alert) => alert.siteId === site.siteId) : alerts
  const highCount = visible.filter((alert) => alert.severity === 'high').length

  return (
    <section className="panel alert-panel" aria-labelledby="alerts-heading">
      <div className="panel-head">
        <div>
          <h2 id="alerts-heading">Live movement</h2>
          <p>{highCount > 0 ? `${highCount} high-severity in view` : 'Entry and exit as they happen'}</p>
        </div>
        <div className="segmented" role="group" aria-label="Alert scope">
          <button type="button" className={scope === 'site' ? 'on' : ''} onClick={() => setScope('site')}>
            This venue
          </button>
          <button type="button" className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>
            All venues
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="empty">No movement yet. Alerts appear as people enter or leave.</p>
      ) : (
        <ol className="alert-list">
          {visible.map((alert) => {
            const timeZone = zones.get(alert.siteId) ?? site.timezone
            return (
              <li key={alert.eventId} className={`alert sev-${alert.severity}`}>
                <time dateTime={new Date(alert.ts).toISOString()}>{formatClock(alert.ts, timeZone)}</time>
                <div>
                  <strong>
                    {directionLabel(alert.direction)} · {alert.personName}
                  </strong>
                  <span>
                    {shortZoneName(alert.zoneName, alert.siteName)}
                    {scope === 'all' ? ` · ${alert.siteName}` : ''}
                  </span>
                </div>
                <em>{alert.severity}</em>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
