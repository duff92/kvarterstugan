'use client'

import { useState, useEffect } from 'react'
import type { BookedRange } from '@/lib/dates'
import {
  getDaysInMonth,
  formatMonthYear,
  getFirstDayOfWeek,
} from '@/lib/dates'

type Props = {
  year:              number
  month:             number
  externalRanges?:   BookedRange[]   // passed from parent when available (overrides internal fetch)
  selectedCheckIn:   string | null
  selectedCheckOut:  string | null
  onMonthChange:     (delta: number) => void
  onRangesLoaded?:   (ranges: BookedRange[]) => void
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export default function AvailabilityCalendar({
  year,
  month,
  externalRanges,
  selectedCheckIn,
  selectedCheckOut,
  onMonthChange,
  onRangesLoaded,
}: Props) {
  const [fetchedRanges, setFetchedRanges] = useState<BookedRange[]>([])

  useEffect(() => {
    fetch(`/api/availability?year=${year}&month=${month}`)
      .then((r) => r.json())
      .then((data: unknown) => {
        const ranges = Array.isArray(data) ? (data as BookedRange[]) : []
        setFetchedRanges(ranges)
        onRangesLoaded?.(ranges)
      })
      .catch(() => {})
  }, [year, month, onRangesLoaded])

  const bookedRanges = externalRanges ?? fetchedRanges

  const daysInMonth    = getDaysInMonth(year, month)
  const firstDayOfWeek = getFirstDayOfWeek(year, month)

  function getDayStatus(day: number): 'booked' | 'selected' | 'free' {
    const dateStr = `${year}-${pad(month)}-${pad(day)}`
    const isBooked = bookedRanges.some(
      (r) => dateStr >= r.start && dateStr < r.end
    )
    if (isBooked) return 'booked'
    if (
      selectedCheckIn &&
      selectedCheckOut &&
      dateStr >= selectedCheckIn &&
      dateStr < selectedCheckOut
    )
      return 'selected'
    return 'free'
  }

  const weekdays = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön']

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => onMonthChange(-1)}
          aria-label="Föregående månad"
          className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
        >
          ‹
        </button>
        <span className="font-semibold text-sm capitalize">
          {formatMonthYear(year, month)}
        </span>
        <button
          onClick={() => onMonthChange(1)}
          aria-label="Nästa månad"
          className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs text-gray-400 font-semibold mb-1">
        {weekdays.map((d) => <span key={d}>{d}</span>)}
      </div>

      <div className="grid grid-cols-7 text-center text-sm gap-y-1">
        {Array.from({ length: firstDayOfWeek }).map((_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const status    = getDayStatus(day)
          const monthSv   = formatMonthYear(year, month).split(' ')[0]
          const statusLabel =
            status === 'booked' ? 'Upptaget' :
            status === 'selected' ? 'Ditt val' : 'Ledigt'

          return (
            <span
              key={day}
              aria-label={`${day} ${monthSv} ${year} — ${statusLabel}`}
              className={[
                'rounded py-1 px-0.5',
                status === 'booked'   ? 'bg-red-100 text-red-800' :
                status === 'selected' ? 'bg-blue-100 text-blue-800 font-semibold' :
                'text-gray-700',
              ].join(' ')}
            >
              {day}
            </span>
          )
        })}
      </div>

      <div className="flex gap-3 mt-3 text-xs text-gray-500">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-red-100 inline-block" /> Upptaget
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-blue-100 inline-block" /> Ditt val
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded border border-gray-200 inline-block" /> Ledigt
        </span>
      </div>

      <p className="mt-3 text-xs text-gray-400">
        Kalendern visar bara om datum är lediga eller bokade — inga personuppgifter visas.
      </p>
    </div>
  )
}
