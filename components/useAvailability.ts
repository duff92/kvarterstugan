'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { parse } from 'date-fns'
import type { BookedRange } from '@/lib/dates'

export type MonthStatus = 'loading' | 'loaded' | 'error'

function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function monthsBetween(start: string, end: string): Array<{ year: number; month: number }> {
  const s = parse(start, 'yyyy-MM-dd', new Date())
  const e = parse(end, 'yyyy-MM-dd', new Date())
  const months: Array<{ year: number; month: number }> = []
  const cursor = new Date(s.getFullYear(), s.getMonth(), 1)
  while (cursor <= e) {
    months.push({ year: cursor.getFullYear(), month: cursor.getMonth() + 1 })
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return months
}

// Loads booked ranges per month from /api/availability and caches them.
// `exclude` hides one range (the visitor's own booking when changing dates).
export function useAvailability(exclude?: BookedRange) {
  const [byMonth, setByMonth] = useState<Record<string, BookedRange[]>>({})
  const [status, setStatus]   = useState<Record<string, MonthStatus>>({})
  const inFlight = useRef(new Set<string>())

  const loadMonth = useCallback((year: number, month: number) => {
    const key = monthKey(year, month)
    if (inFlight.current.has(key)) return
    inFlight.current.add(key)
    setStatus((s) => ({ ...s, [key]: 'loading' }))
    fetch(`/api/availability?year=${year}&month=${month}`)
      .then((r) => r.json())
      .then((data: unknown) => {
        if (!Array.isArray(data)) throw new Error('Invalid response')
        setByMonth((m) => ({ ...m, [key]: data as BookedRange[] }))
        setStatus((s) => ({ ...s, [key]: 'loaded' }))
      })
      .catch(() => {
        // Allow a retry on next request
        inFlight.current.delete(key)
        setStatus((s) => ({ ...s, [key]: 'error' }))
      })
  }, [])

  const monthStatus = useCallback(
    (year: number, month: number): MonthStatus | undefined => status[monthKey(year, month)],
    [status]
  )

  const excludeStart = exclude?.start
  const excludeEnd   = exclude?.end
  const ranges = useMemo(
    () =>
      Object.values(byMonth)
        .flat()
        .filter((r) => !(r.start === excludeStart && r.end === excludeEnd)),
    [byMonth, excludeStart, excludeEnd]
  )

  return { ranges, loadMonth, monthStatus }
}

export type Availability = ReturnType<typeof useAvailability>

export type StayStatus = 'idle' | 'loading' | 'available' | 'unavailable' | 'error'

// Availability of a selected stay, loading every month it spans
export function useStayStatus(availability: Availability, checkIn: string, checkOut: string): StayStatus {
  const { ranges, loadMonth, monthStatus } = availability
  const hasStay = Boolean(checkIn && checkOut && checkOut > checkIn)
  const months  = useMemo(() => (hasStay ? monthsBetween(checkIn, checkOut) : []), [hasStay, checkIn, checkOut])

  useEffect(() => {
    months.forEach((m) => {
      if (!monthStatus(m.year, m.month)) loadMonth(m.year, m.month)
    })
  }, [months, loadMonth, monthStatus])

  if (!hasStay) return 'idle'
  const statuses = months.map((m) => monthStatus(m.year, m.month))
  if (statuses.includes('error')) return 'error'
  if (statuses.some((s) => s !== 'loaded')) return 'loading'
  return ranges.some((r) => checkIn < r.end && checkOut > r.start) ? 'unavailable' : 'available'
}
