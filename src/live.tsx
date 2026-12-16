import { useEffect, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { io } from 'socket.io-client'
import { API_BASE } from './api'
import { useAuth } from './auth'
import type { AlertEvent, LiveOccupancyEvent } from './types'

export type SiteLive = {
  siteOccupancy: number
  genderCount: { male: number; female: number }
  zones: Record<string, number>
  ts: number
}

type Connection = 'connecting' | 'live' | 'offline'

type Snapshot = {
  status: Connection
  alerts: AlertEvent[]
  bySite: Record<string, SiteLive>
}

const MAX_ALERTS = 40
const listeners = new Set<() => void>()

let snapshot: Snapshot = {
  status: 'connecting',
  alerts: [],
  bySite: {},
}

function emit(next: Snapshot) {
  snapshot = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function asAlert(value: unknown): AlertEvent | null {
  if (!value || typeof value !== 'object') return null
  const event = value as Partial<AlertEvent>
  if (typeof event.eventId !== 'string' || typeof event.siteId !== 'string') return null
  return event as AlertEvent
}

function asOccupancy(value: unknown): LiveOccupancyEvent | null {
  if (!value || typeof value !== 'object') return null
  const event = value as Partial<LiveOccupancyEvent>
  if (typeof event.siteId !== 'string' || typeof event.zoneId !== 'string') return null
  if (typeof event.siteOccupancy !== 'number' || typeof event.zoneOccupancy !== 'number') return null
  return event as LiveOccupancyEvent
}

export function LiveProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth()

  useEffect(() => {
    const socket = io(API_BASE, {
      transports: ['websocket', 'polling'],
      auth: token ? { token } : undefined,
      reconnection: true,
    })

    const onConnect = () => emit({ ...snapshot, status: 'live' })
    const onDisconnect = () => emit({ ...snapshot, status: 'offline' })
    const onAlert = (payload: unknown) => {
      const event = asAlert(payload)
      if (!event || snapshot.alerts.some((item) => item.eventId === event.eventId)) return
      emit({ ...snapshot, alerts: [event, ...snapshot.alerts].slice(0, MAX_ALERTS) })
    }
    const onOccupancy = (payload: unknown) => {
      const event = asOccupancy(payload)
      if (!event) return
      const previous = snapshot.bySite[event.siteId]
      const sameGender =
        previous &&
        event.genderCount &&
        previous.genderCount.male === event.genderCount.male &&
        previous.genderCount.female === event.genderCount.female
      emit({
        ...snapshot,
        bySite: {
          ...snapshot.bySite,
          [event.siteId]: {
            siteOccupancy: event.siteOccupancy,
            genderCount: sameGender ? previous.genderCount : (event.genderCount ?? previous?.genderCount ?? { male: 0, female: 0 }),
            ts: event.ts,
            zones: { ...previous?.zones, [event.zoneId]: event.zoneOccupancy },
          },
        },
      })
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('alert', onAlert)
    socket.on('live_occupancy', onOccupancy)

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('alert', onAlert)
      socket.off('live_occupancy', onOccupancy)
      socket.close()
      emit({ status: 'connecting', alerts: [], bySite: {} })
    }
  }, [token])

  return children
}

export function useConnectionStatus() {
  return useSyncExternalStore(subscribe, () => snapshot.status, () => snapshot.status)
}

export function useAlerts() {
  return useSyncExternalStore(subscribe, () => snapshot.alerts, () => snapshot.alerts)
}

export function useSiteLive(siteId: string | undefined) {
  return useSyncExternalStore(
    subscribe,
    () => (siteId ? snapshot.bySite[siteId] : undefined),
    () => (siteId ? snapshot.bySite[siteId] : undefined),
  )
}

export function useLatestAlertId(siteId: string | undefined) {
  return useSyncExternalStore(
    subscribe,
    () => {
      if (!siteId) return ''
      return snapshot.alerts.find((alert) => alert.siteId === siteId)?.eventId ?? ''
    },
    () => {
      if (!siteId) return ''
      return snapshot.alerts.find((alert) => alert.siteId === siteId)?.eventId ?? ''
    },
  )
}
