export type RangeKey = 'today' | 'yesterday' | '7d'

type WallClock = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

function wallClock(timeZone: string, date: Date): WallClock {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)

  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  let hour = pick('hour')
  if (hour === 24) hour = 0

  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour,
    minute: pick('minute'),
    second: pick('second'),
  }
}

function zoneOffsetMs(timeZone: string, date: Date) {
  const clock = wallClock(timeZone, date)
  const asUtc = Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, clock.second)
  return asUtc - date.getTime()
}

/** UTC millis for 00:00:00 on the venue's local calendar day. */
export function startOfZonedDay(timeZone: string, ref = new Date()) {
  const clock = wallClock(timeZone, ref)
  const midnightAsUtc = Date.UTC(clock.year, clock.month - 1, clock.day, 0, 0, 0)
  let start = midnightAsUtc - zoneOffsetMs(timeZone, new Date(midnightAsUtc))
  const check = wallClock(timeZone, new Date(start))
  if (check.hour !== 0 || check.minute !== 0 || check.day !== clock.day) {
    start = midnightAsUtc - zoneOffsetMs(timeZone, new Date(start))
  }
  return start
}

export function rangeFor(timeZone: string, key: RangeKey, now = new Date()) {
  const startToday = startOfZonedDay(timeZone, now)
  if (key === 'today') {
    return { fromUtc: startToday, toUtc: now.getTime() }
  }
  if (key === 'yesterday') {
    const startYesterday = startOfZonedDay(timeZone, new Date(startToday - 12 * 60 * 60 * 1000))
    return { fromUtc: startYesterday, toUtc: startToday }
  }
  const startWeek = startOfZonedDay(timeZone, new Date(startToday - 6 * 24 * 60 * 60 * 1000 + 12 * 60 * 60 * 1000))
  return { fromUtc: startWeek, toUtc: now.getTime() }
}

export function sameTimeYesterday(timeZone: string, now = new Date()) {
  const startToday = startOfZonedDay(timeZone, now)
  const elapsed = Math.max(now.getTime() - startToday, 60_000)
  const startYesterday = startOfZonedDay(timeZone, new Date(startToday - 12 * 60 * 60 * 1000))
  return { fromUtc: startYesterday, toUtc: startYesterday + elapsed }
}

export function formatCount(value: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value)
}

export function formatPeople(value: number) {
  if (Number.isInteger(value)) return formatCount(value)
  return value.toFixed(1)
}

export function formatMinutes(mins: number) {
  const rounded = Math.round(mins * 10) / 10
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
  return `${text} min`
}

export function formatInstant(ts: number | null | undefined, timeZone: string) {
  if (ts == null) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ts)
}

export function shortZoneName(zoneName: string, siteName?: string) {
  const stripped = siteName ? zoneName.replace(siteName, '') : zoneName
  const cleaned = stripped.replace(/\s+/g, ' ').trim()
  const label = (cleaned || zoneName).replace(/\b(high|medium|low)\b/i, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
  return label
}

export function formatBucketLabel(local: string, range: RangeKey) {
  const [date, time] = local.split(' ')
  if (!date || !time) return local
  const [day, month] = date.split('/')
  const clock = time.slice(0, 5)
  if (range === '7d') return `${day}/${month} ${clock}`
  return clock
}

export function formatRangeLabel(fromUtc: number, toUtc: number, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${fmt.format(fromUtc)} – ${fmt.format(toUtc)}`
}

export function formatClock(ts: number, timeZone: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(ts)
}

export function percentChange(current: number, previous: number | null) {
  if (previous == null || previous === 0) return null
  return ((current - previous) / previous) * 100
}

export function rangeTitle(range: RangeKey) {
  if (range === 'today') return "Today's"
  if (range === 'yesterday') return "Yesterday's"
  return '7-day'
}

export function directionLabel(direction: string) {
  if (direction.includes('exit')) return 'Exit'
  if (direction.includes('entry')) return 'Entry'
  return direction
}
