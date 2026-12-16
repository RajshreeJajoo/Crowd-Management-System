import { memo, useId } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatBucketLabel, formatPeople } from '../lib/format'
import type { RangeKey } from '../lib/format'
import type { DemographicBucket, OccupancyBucket } from '../types'

const tooltipStyle = {
  background: '#1b2621',
  border: '1px solid rgba(214, 196, 160, 0.22)',
  borderRadius: 12,
  color: '#f3efe6',
  fontSize: 12,
}

export const OccupancyChart = memo(function OccupancyChart({ buckets, range }: { buckets: OccupancyBucket[]; range: RangeKey }) {
  const gradientId = useId().replace(/:/g, '')
  const data = buckets.map((bucket) => ({
    label: formatBucketLabel(bucket.local, range),
    full: bucket.local,
    avg: bucket.avg,
  }))

  if (data.length === 0) {
    return <p className="empty">No occupancy samples in this window.</p>
  }

  return (
    <div className="chart-box" role="img" aria-label="Hourly average occupancy">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d7a35a" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#d7a35a" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(243,239,230,0.06)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#9aa89a', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            interval={data.length > 14 ? Math.floor(data.length / 7) : 0}
            minTickGap={16}
          />
          <YAxis
            tick={{ fill: '#9aa89a', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={36}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(_, payload) => {
              const row = payload?.[0]?.payload as { full?: string } | undefined
              return row?.full ?? ''
            }}
            formatter={(value) => [formatPeople(Number(value)), 'Avg occupancy']}
          />
          <Area type="monotone" dataKey="avg" stroke="#d7a35a" fill={`url(#${gradientId})`} strokeWidth={2} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
})

export const DemographicsChart = memo(function DemographicsChart({
  buckets,
  range,
  liveGender,
}: {
  buckets: DemographicBucket[]
  range: RangeKey
  liveGender: { male: number; female: number } | null
}) {
  const data = buckets.map((bucket) => ({
    label: formatBucketLabel(bucket.local, range),
    full: bucket.local,
    male: bucket.male,
    female: bucket.female,
  }))
  const latest = buckets[buckets.length - 1]
  const mix = liveGender ?? (latest ? { male: latest.male, female: latest.female } : null)
  const mixLabel = liveGender ? 'Live mix' : 'Latest hour'
  const total = mix ? mix.male + mix.female : 0

  return (
    <div className="demo-layout">
      {data.length === 0 ? (
        <p className="empty">No demographic samples in this window.</p>
      ) : (
        <div className="chart-box chart-box-short" role="img" aria-label="Male and female presence over time">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="rgba(243,239,230,0.06)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#9aa89a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval={data.length > 14 ? Math.floor(data.length / 7) : 0}
                minTickGap={16}
              />
              <YAxis tick={{ fill: '#9aa89a', fontSize: 11 }} axisLine={false} tickLine={false} width={36} />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(_, payload) => {
                  const row = payload?.[0]?.payload as { full?: string } | undefined
                  return row?.full ?? ''
                }}
                formatter={(value, name) => [
                  formatPeople(Number(value)),
                  name === 'male' ? 'Male' : 'Female',
                ]}
              />
              <Line type="monotone" dataKey="male" stroke="#8eb7e8" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="female" stroke="#e7a3c4" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mix">
        <p className="mix-label">{mixLabel}</p>
        {mix && total > 0 ? (
          <>
            <div className="donut" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Male', value: mix.male },
                      { name: 'Female', value: mix.female },
                    ]}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={46}
                    outerRadius={68}
                    paddingAngle={3}
                    stroke="none"
                  >
                    <Cell fill="#8eb7e8" />
                    <Cell fill="#e7a3c4" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">{formatPeople(total)}</div>
            </div>
            <p className="mix-note">{liveGender ? 'People on site right now' : 'Last hour from the chart'}</p>
            <ul className="mix-legend">
              <li>
                <i className="swatch male" /> Male {formatPeople(mix.male)}
              </li>
              <li>
                <i className="swatch female" /> Female {formatPeople(mix.female)}
              </li>
            </ul>
          </>
        ) : (
          <p className="empty">Waiting for a gender sample.</p>
        )}
      </div>
    </div>
  )
})
