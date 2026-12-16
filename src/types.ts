export type SecurityLevel = 'high' | 'medium' | 'low'

export type SiteZone = {
  zoneId: string
  name: string
  securityLevel: SecurityLevel | string
}

export type Site = {
  siteId: string
  name: string
  city: string
  country: string
  timezone: string
  zones: SiteZone[]
}

export type FootfallResponse = {
  siteId: string
  fromUtc: number
  toUtc: number
  footfall: number
}

export type DwellResponse = {
  siteId: string
  fromUtc: number
  toUtc: number
  avgDwellMinutes: number
  dwellRecords: number
}

export type OccupancyBucket = {
  utc: number
  local: string
  avg: number
}

export type OccupancyResponse = {
  siteId: string
  fromUtc: number
  toUtc: number
  timezone: string
  buckets: OccupancyBucket[]
}

export type DemographicBucket = {
  utc: number
  local: string
  male: number
  female: number
}

export type DemographicsResponse = {
  siteId: string
  fromUtc: number
  toUtc: number
  timezone: string
  buckets: DemographicBucket[]
}

export type EntryRecord = {
  personId: string
  personName: string
  gender?: string
  zoneId: string
  zoneName: string
  severity: string
  entryUtc: number
  entryLocal: string
  exitUtc: number | null
  exitLocal: string | null
  dwellMinutes: number | null
}

export type EntryExitResponse = {
  siteId: string
  totalRecords: number
  totalPages: number
  pageNumber: number
  pageSize: number
  records: EntryRecord[]
}

export type AlertEvent = {
  ts: number
  eventId: string
  direction: string
  personName: string
  severity: string
  zoneName: string
  zoneId: string
  siteName: string
  siteId: string
}

export type LiveOccupancyEvent = {
  ts: number
  siteId: string
  siteOccupancy: number
  zoneId: string
  zoneOccupancy: number
  genderCount: { male: number; female: number }
}

export type SessionUser = {
  sub: string
  email: string
  name: string
  role: string
  exp: number
}
