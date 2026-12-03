'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  addDays,
  formatDateLongSv,
  formatDateSv,
  formatMonthYear,
  getDaysInMonth,
  getFirstDayOfWeek,
} from '@/lib/dates'
import type { Availability } from './useAvailability'

type Mode = 'checkIn' | 'checkOut'

type Props = {
  checkIn:      string
  checkOut:     string
  onChange:     (checkIn: string, checkOut: string) => void
  availability: Availability
  minDate:      string // earliest selectable check-in (YYYY-MM-DD)
}

const WEEKDAYS = [
  { short: 'Mån', long: 'måndag' },
  { short: 'Tis', long: 'tisdag' },
  { short: 'Ons', long: 'onsdag' },
  { short: 'Tor', long: 'torsdag' },
  { short: 'Fre', long: 'fredag' },
  { short: 'Lör', long: 'lördag' },
  { short: 'Sön', long: 'söndag' },
]

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function toDateStr(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`
}

function monthOf(dateStr: string) {
  const [y, m] = dateStr.split('-').map(Number)
  return { year: y, month: m }
}

function addMonths(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const target  = new Date(y, m - 1 + delta, 1)
  const maxDay  = getDaysInMonth(target.getFullYear(), target.getMonth() + 1)
  return toDateStr(target.getFullYear(), target.getMonth() + 1, Math.min(d, maxDay))
}

export default function DateRangePicker({ checkIn, checkOut, onChange, availability, minDate }: Props) {
  const id        = useId()
  const panelId   = `${id}-panel`
  const { ranges, loadMonth, monthStatus } = availability

  const [mode,      setMode]      = useState<Mode | null>(null)
  const [focusDate, setFocusDate] = useState(checkIn || minDate)
  const [hoverDate, setHoverDate] = useState<string | null>(null)

  const checkInBtn  = useRef<HTMLButtonElement>(null)
  const checkOutBtn = useRef<HTMLButtonElement>(null)
  const gridRef     = useRef<HTMLTableElement>(null)
  const shouldFocusDay = useRef(false)

  const view = monthOf(focusDate)
  const viewStatus = monthStatus(view.year, view.month)

  useEffect(() => {
    if (mode && !viewStatus) loadMonth(view.year, view.month)
  }, [mode, view.year, view.month, viewStatus, loadMonth])

  useEffect(() => {
    if (!shouldFocusDay.current) return
    shouldFocusDay.current = false
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focusDate}"]`)?.focus()
  }, [focusDate, mode])

  const isBookedNight = (d: string) => ranges.some((r) => r.start <= d && d < r.end)

  // Latest possible check-out: the start of the first booking after check-in
  const maxCheckOut = useMemo(() => {
    if (!checkIn) return null
    const starts = ranges.map((r) => r.start).filter((s) => s > checkIn).sort()
    return starts[0] ?? null
  }, [ranges, checkIn])

  const canCheckIn  = (d: string) => d >= minDate && !isBookedNight(d)
  const canCheckOut = (d: string) =>
    Boolean(checkIn) && d > checkIn && (maxCheckOut === null || d <= maxCheckOut)

  function open(next: Mode) {
    if (mode === next) {
      setMode(null)
      return
    }
    const start = next === 'checkOut' ? checkOut || (checkIn ? addDays(checkIn, 1) : minDate) : checkIn || minDate
    setFocusDate(start < minDate ? minDate : start)
    setHoverDate(null)
    setMode(next)
    shouldFocusDay.current = true
  }

  function close(returnTo: Mode | null = mode) {
    setMode(null)
    setHoverDate(null)
    const btn = returnTo === 'checkOut' ? checkOutBtn.current : checkInBtn.current
    btn?.focus()
  }

  function select(d: string) {
    if (mode === 'checkOut' && canCheckOut(d)) {
      onChange(checkIn, d)
      close('checkOut')
      return
    }
    if (canCheckIn(d)) {
      // Keep the current check-out if it is still valid for the new check-in
      const firstStartAfter = ranges.map((r) => r.start).filter((s) => s > d).sort()[0]
      const keepCheckOut = checkOut && checkOut > d && (!firstStartAfter || checkOut <= firstStartAfter)
      onChange(d, keepCheckOut ? checkOut : '')
      setMode('checkOut')
      setFocusDate(keepCheckOut ? checkOut : addDays(d, 1))
      shouldFocusDay.current = true
    }
  }

  function moveFocus(next: string) {
    setFocusDate(next < minDate ? minDate : next)
    shouldFocusDay.current = true
  }

  function onGridKeyDown(e: React.KeyboardEvent) {
    const keyMoves: Record<string, () => string> = {
      ArrowLeft:  () => addDays(focusDate, -1),
      ArrowRight: () => addDays(focusDate, 1),
      ArrowUp:    () => addDays(focusDate, -7),
      ArrowDown:  () => addDays(focusDate, 7),
      PageUp:     () => addMonths(focusDate, -1),
      PageDown:   () => addMonths(focusDate, 1),
    }
    if (keyMoves[e.key]) {
      e.preventDefault()
      moveFocus(keyMoves[e.key]())
    }
  }

  function changeMonth(delta: number) {
    const next = addMonths(focusDate, delta)
    setFocusDate(next < minDate ? minDate : next)
  }

  const minMonth     = monthOf(minDate)
  const prevDisabled = view.year < minMonth.year || (view.year === minMonth.year && view.month <= minMonth.month)

  const rangeEnd = mode === 'checkOut' && hoverDate && canCheckOut(hoverDate) ? hoverDate : checkOut

  const daysInMonth = getDaysInMonth(view.year, view.month)
  const leading     = getFirstDayOfWeek(view.year, view.month)
  const cells: Array<string | null> = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toDateStr(view.year, view.month, i + 1)),
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))

  const triggerCls = (active: boolean) =>
    [
      'w-full min-w-0 text-left border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800',
      active ? 'border-gray-900 ring-1 ring-gray-900' : 'border-gray-500',
    ].join(' ')

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <span id={`${id}-in-label`} className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1">
            Incheckning
          </span>
          <button
            ref={checkInBtn}
            id={`${id}-in`}
            type="button"
            aria-labelledby={`${id}-in-label ${id}-in`}
            aria-expanded={mode === 'checkIn'}
            aria-controls={panelId}
            onClick={() => open('checkIn')}
            className={triggerCls(mode === 'checkIn')}
          >
            <span className={checkIn ? 'text-gray-900' : 'text-gray-600'}>
              {checkIn ? formatDateSv(checkIn) : 'Välj datum'}
            </span>
          </button>
        </div>
        <div className="min-w-0">
          <span id={`${id}-out-label`} className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1">
            Utcheckning
          </span>
          <button
            ref={checkOutBtn}
            id={`${id}-out`}
            type="button"
            aria-labelledby={`${id}-out-label ${id}-out`}
            aria-expanded={mode === 'checkOut'}
            aria-controls={panelId}
            onClick={() => open('checkOut')}
            className={triggerCls(mode === 'checkOut')}
          >
            <span className={checkOut ? 'text-gray-900' : 'text-gray-600'}>
              {checkOut ? formatDateSv(checkOut) : 'Välj datum'}
            </span>
          </button>
        </div>
      </div>

      {mode && (
        <div
          id={panelId}
          role="group"
          aria-labelledby={`${id}-prompt`}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              close()
            }
          }}
          className="mt-2 border border-gray-300 rounded-lg bg-white p-3 shadow-sm"
        >
          <p id={`${id}-prompt`} className="text-sm font-semibold text-gray-900 mb-2">
            {mode === 'checkIn' || !checkIn ? 'Välj incheckningsdatum' : 'Välj utcheckningsdatum'}
          </p>

          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              disabled={prevDisabled}
              aria-label="Föregående månad"
              className="w-9 h-9 flex items-center justify-center border border-gray-300 rounded-md hover:bg-gray-50 text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              ‹
            </button>
            <span className="font-semibold text-sm capitalize" aria-live="polite">
              {formatMonthYear(view.year, view.month)}
            </span>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Nästa månad"
              className="w-9 h-9 flex items-center justify-center border border-gray-300 rounded-md hover:bg-gray-50 text-gray-700"
            >
              ›
            </button>
          </div>

          {viewStatus === 'error' ? (
            <p role="alert" className="text-sm text-red-700 py-6 text-center">
              Kunde inte hämta tillgänglighet för månaden.{' '}
              <button type="button" className="underline" onClick={() => loadMonth(view.year, view.month)}>
                Försök igen
              </button>
            </p>
          ) : (
            <div className="relative">
              <table
                ref={gridRef}
                className="w-full table-fixed border-collapse text-center text-sm"
                onKeyDown={onGridKeyDown}
                aria-busy={viewStatus !== 'loaded'}
              >
                <thead>
                  <tr>
                    {WEEKDAYS.map((d) => (
                      <th key={d.short} scope="col" abbr={d.long} className="text-xs font-semibold text-gray-600 pb-1">
                        {d.short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {weeks.map((week, wi) => (
                    <tr key={wi}>
                      {week.map((d, di) => {
                        if (!d) return <td key={di} />

                        const booked     = isBookedNight(d)
                        const past       = d < minDate
                        const selectable = viewStatus === 'loaded' &&
                          ((mode === 'checkOut' && canCheckOut(d)) || canCheckIn(d))
                        const isStart    = d === checkIn
                        const isEnd      = d === rangeEnd
                        const inRange    = Boolean(checkIn && rangeEnd && d > checkIn && d < rangeEnd)
                        const showBooked = booked && !past && !(mode === 'checkOut' && canCheckOut(d))

                        let stateLabel = 'ledigt'
                        if (past) stateLabel = 'kan inte väljas'
                        else if (booked && !(mode === 'checkOut' && canCheckOut(d))) stateLabel = 'upptaget'
                        else if (booked) stateLabel = 'upptaget, går att välja som utcheckning'
                        if (d === checkIn) stateLabel += ', vald incheckning'
                        if (d === checkOut) stateLabel += ', vald utcheckning'

                        const cls = [
                          'w-full h-9 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-1',
                          isStart || isEnd
                            ? 'bg-gray-900 text-white font-semibold'
                            : inRange
                              ? 'bg-blue-100 text-blue-900'
                              : showBooked
                                ? 'bg-red-100 text-red-800 line-through'
                                : '',
                          !selectable && !isStart && !isEnd ? 'cursor-not-allowed' : 'hover:ring-1 hover:ring-gray-400',
                          past ? 'text-gray-400' : !isStart && !isEnd && !inRange && !showBooked ? 'text-gray-900' : '',
                        ].join(' ')

                        return (
                          <td key={d} className="p-0.5">
                            <button
                              type="button"
                              data-date={d}
                              tabIndex={d === focusDate ? 0 : -1}
                              aria-label={`${formatDateLongSv(d)}, ${stateLabel}`}
                              aria-disabled={!selectable}
                              aria-pressed={isStart || d === checkOut}
                              onClick={() => selectable && select(d)}
                              onMouseEnter={() => setHoverDate(d)}
                              onMouseLeave={() => setHoverDate(null)}
                              onFocus={() => setFocusDate(d)}
                              className={cls}
                            >
                              {Number(d.slice(8))}
                            </button>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {viewStatus !== 'loaded' && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm text-gray-700">
                  Hämtar tillgänglighet…
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-gray-700">
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded border border-gray-300 inline-block" aria-hidden="true" /> Ledigt
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-red-100 inline-block" aria-hidden="true" /> Upptaget
            </span>
            <span className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-blue-100 inline-block" aria-hidden="true" /> Ditt val
            </span>
          </div>
          <p className="mt-2 text-xs text-gray-600">
            Bokning måste göras senast dagen före incheckning. Du kan checka ut samma dag som nästa gäst checkar in.
            Inga personuppgifter visas.
          </p>
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={() => close()} className="text-sm underline text-gray-700">
              Stäng
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
