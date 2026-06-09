'use client'

import { useState, useCallback } from 'react'
import BookingForm from '@/components/BookingForm'
import AvailabilityCalendar from '@/components/AvailabilityCalendar'
import type { BookedRange } from '@/lib/dates'

export default function Page() {
  const now = new Date()
  const [calYear,  setCalYear]  = useState(now.getFullYear())
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1)
  const [bookedRanges, setBookedRanges] = useState<BookedRange[]>([])
  const [checkIn,  setCheckIn]  = useState<string | null>(null)
  const [checkOut, setCheckOut] = useState<string | null>(null)

  function handleMonthChange(delta: number) {
    const d = new Date(calYear, calMonth - 1 + delta, 1)
    setCalYear(d.getFullYear())
    setCalMonth(d.getMonth() + 1)
    // Clear external ranges so calendar fetches the new month independently
    setBookedRanges([])
  }

  return (
    <div>
      {/* Header */}
      <header className="bg-gray-900 text-white px-6 py-4 flex items-center gap-3">
        <span className="text-2xl">🏠</span>
        <span className="font-bold text-lg">Kvartersstugan</span>
        <span className="ml-auto text-sm text-gray-400">Boka din vistelse</span>
      </header>

      {/* Info banner */}
      <div className="bg-yellow-50 border-b border-yellow-200 px-6 py-2 text-sm text-yellow-800 flex items-center gap-2">
        <span>🕛</span>
        <span>
          Bokning gäller alltid från <strong>kl 12:00</strong> incheckning till{' '}
          <strong>kl 12:00</strong> utcheckning (hela dygn).
        </span>
      </div>

      {/* Two-column layout */}
      <main className="max-w-4xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-2 gap-8">
        <section aria-labelledby="booking-heading">
          <h2 id="booking-heading" className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-5">
            Ny bokning
          </h2>
          <BookingForm
            onBookedRangesChange={setBookedRanges}
            onDatesChange={(ci, co) => { setCheckIn(ci); setCheckOut(co) }}
          />
        </section>

        <section aria-labelledby="calendar-heading">
          <h2 id="calendar-heading" className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-5">
            Tillgänglighet
          </h2>
          <AvailabilityCalendar
            year={calYear}
            month={calMonth}
            externalRanges={bookedRanges.length > 0 ? bookedRanges : undefined}
            selectedCheckIn={checkIn}
            selectedCheckOut={checkOut}
            onMonthChange={handleMonthChange}
            onRangesLoaded={setBookedRanges}
          />
        </section>
      </main>
    </div>
  )
}
