'use client'

import { useState, useCallback } from 'react'
import BookingForm from '@/components/BookingForm'
import AvailabilityCalendar from '@/components/AvailabilityCalendar'
import type { BookedRange } from '@/lib/dates'

export default function Page() {
  const now = new Date()
  const [calYear,  setCalYear]  = useState(now.getFullYear())
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1)
  // formRanges: set by BookingForm's multi-month fetch — passed as externalRanges to calendar
  // calRanges: set by calendar's own per-month fetch — kept separate to avoid last-write-wins race
  const [formRanges, setFormRanges] = useState<BookedRange[]>([])
  const [checkIn,  setCheckIn]  = useState<string | null>(null)
  const [checkOut, setCheckOut] = useState<string | null>(null)

  const handleDatesChange = useCallback((ci: string, co: string) => {
    setCheckIn(ci)
    setCheckOut(co)
  }, [])

  function handleMonthChange(delta: number) {
    const d = new Date(calYear, calMonth - 1 + delta, 1)
    setCalYear(d.getFullYear())
    setCalMonth(d.getMonth() + 1)
    // Clear form ranges so calendar self-fetches for the new month
    setFormRanges([])
  }

  return (
    <div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 focus:bg-white focus:text-gray-900 focus:px-4 focus:py-2 focus:rounded-md focus:ring-2 focus:ring-gray-800"
      >
        Hoppa till innehåll
      </a>

      {/* Header */}
      <header className="bg-gray-900 text-white px-6 py-4 flex items-center gap-3">
        <span className="text-2xl" aria-hidden="true">
          🏠
        </span>
        <h1 className="font-bold text-lg">Boka Kvartersstugan</h1>
        <span className="ml-auto text-sm text-gray-300">
          Bäckvägens samfällighetsförening
        </span>
      </header>

      {/* Info banner */}
      <div className="bg-yellow-50 border-b border-yellow-200 px-6 py-2 text-sm text-yellow-800 flex items-center gap-2">
        <span aria-hidden="true">🕛</span>
        <span>
          Bokning gäller alltid från <strong>kl 12:00</strong> incheckning till{" "}
          <strong>kl 12:00</strong> utcheckning (hela dygn).
        </span>
      </div>

      {/* Two-column layout */}
      <main
        id="main-content"
        className="max-w-4xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-2 gap-8"
      >
        <section
          aria-labelledby="booking-heading"
          className="min-w-0 order-2 md:order-1"
        >
          <h2
            id="booking-heading"
            className="text-xs font-bold uppercase tracking-widest text-gray-600 mb-5"
          >
            Ny bokning
          </h2>
          <BookingForm
            onBookedRangesChange={setFormRanges}
            onDatesChange={handleDatesChange}
          />
        </section>

        <section
          aria-labelledby="calendar-heading"
          className="min-w-0 order-1 md:order-2"
        >
          <h2
            id="calendar-heading"
            className="text-xs font-bold uppercase tracking-widest text-gray-600 mb-5"
          >
            Tillgänglighet
          </h2>
          <AvailabilityCalendar
            year={calYear}
            month={calMonth}
            externalRanges={formRanges.length > 0 ? formRanges : undefined}
            selectedCheckIn={checkIn}
            selectedCheckOut={checkOut}
            onMonthChange={handleMonthChange}
            onRangesLoaded={() => {
              /* calendar manages its own fetchedRanges state */
            }}
          />
        </section>
      </main>
    </div>
  );
}
