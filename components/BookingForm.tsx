'use client'

import { useState, useEffect, useRef } from 'react'
import AvailabilityBadge from './AvailabilityBadge'
import type { BookedRange } from '@/lib/dates'
import { isRangeConflicting, formatDateSv } from "@/lib/dates";
import { calculatePrice, countNights } from "@/lib/pricing";
import { parse } from 'date-fns'

type Props = {
  onBookedRangesChange?: (ranges: BookedRange[]) => void
  onDatesChange?:        (checkIn: string, checkOut: string) => void
}

export default function BookingForm({ onBookedRangesChange, onDatesChange }: Props) {
  const [checkIn,  setCheckIn]  = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [name,     setName]     = useState('')
  const [email,    setEmail]    = useState('')
  const [house, setHouse] = useState("");
  const [notes,    setNotes]    = useState('')

  const [availability, setAvailability] = useState<
    'idle' | 'loading' | 'available' | 'unavailable'
  >('idle')
  const [bookedRanges,  setBookedRanges]  = useState<BookedRange[]>([])
  const [submitError,   setSubmitError]   = useState('')
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [submitting,    setSubmitting]    = useState(false)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setAvailability('idle')
      return
    }

    onDatesChange?.(checkIn, checkOut)

    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setAvailability('loading')
      try {
        // Use date-fns parse to avoid UTC midnight offset bug with new Date('YYYY-MM-DD')
        const inDate  = parse(checkIn,  'yyyy-MM-dd', new Date())
        const outDate = parse(checkOut, 'yyyy-MM-dd', new Date())

        // Fetch all months the stay spans to catch cross-month conflicts
        const months: Array<{ year: number; month: number }> = []
        const cursor = new Date(inDate.getFullYear(), inDate.getMonth(), 1)
        while (
          cursor.getFullYear() < outDate.getFullYear() ||
          (cursor.getFullYear() === outDate.getFullYear() &&
           cursor.getMonth() <= outDate.getMonth())
        ) {
          months.push({ year: cursor.getFullYear(), month: cursor.getMonth() + 1 })
          cursor.setMonth(cursor.getMonth() + 1)
        }

        const results = await Promise.all(
          months.map((m) =>
            fetch(`/api/availability?year=${m.year}&month=${m.month}`).then((r) => r.json())
          )
        )
        const allRanges = results
          .filter((d): d is BookedRange[] => Array.isArray(d))
          .flat()

        setBookedRanges(allRanges)
        onBookedRangesChange?.(allRanges)
        setAvailability(
          isRangeConflicting(checkIn, checkOut, allRanges) ? 'unavailable' : 'available'
        )
      } catch {
        setAvailability('idle')
      }
    }, 400)

    return () => clearTimeout(debounceRef.current)
  }, [checkIn, checkOut, onBookedRangesChange, onDatesChange])

  const canSubmit =
    availability === "available" &&
    name.trim() &&
    email.trim() &&
    house.trim() &&
    !submitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    setSubmitError('')
    try {
      const res = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkIn, checkOut, name, email, house, notes }),
      });
      if (res.status === 409) {
        setAvailability('unavailable')
        setSubmitError('Någon hann boka de här datumen precis före dig. Välj andra datum och försök igen.')
      } else if (!res.ok) {
        const data = await res.json()
        setSubmitError(data.error ?? 'Något gick fel och bokningen kunde inte genomföras. Försök igen om en stund.')
      } else {
        setSubmitSuccess(true)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (submitSuccess) {
    return (
      <div role="status" className="rounded-lg bg-green-50 border border-green-300 p-6 text-center">
        <p className="text-green-800 font-semibold text-lg">Tack! Din bokning är bekräftad.</p>
        <p className="text-green-700 mt-1 text-sm">
          Vi har skickat en bekräftelse med betalningsinformation till{" "}
          <strong>{email}</strong>. Hittar du den inte? Titta i skräpposten.
        </p>
        <button
          onClick={() => {
            setSubmitSuccess(false)
            setCheckIn("");
            setCheckOut("");
            setName("");
            setEmail("");
            setHouse("");
            setNotes("");
            setAvailability('idle')
          }}
          className="mt-4 text-sm underline text-green-700"
        >
          Gör en ny bokning
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label
          htmlFor="checkIn"
          className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1"
        >
          Incheckning
        </label>
        <input
          id="checkIn"
          type="date"
          value={checkIn}
          min={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setCheckIn(e.target.value)}
          className="w-full appearance-none border border-gray-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <div>
        <label
          htmlFor="checkOut"
          className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1"
        >
          Utcheckning
        </label>
        <input
          id="checkOut"
          type="date"
          value={checkOut}
          min={checkIn || new Date().toISOString().slice(0, 10)}
          onChange={(e) => setCheckOut(e.target.value)}
          className="w-full appearance-none border border-gray-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <AvailabilityBadge status={availability} />

      <div>
        <label
          htmlFor="name"
          className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1"
        >
          Ditt namn
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          className="w-full border border-gray-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <div>
        <label
          htmlFor="email"
          className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1"
        >
          E-postadress
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="w-full border border-gray-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <div>
        <label
          htmlFor="house"
          className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1"
        >
          Husnummer
        </label>
        <p id="house-hint" className="text-xs text-gray-600 mb-1">
          Behövs för att vi ska kunna koppla din betalning till bokningen.
        </p>
        <input
          id="house"
          type="text"
          value={house}
          onChange={(e) => setHouse(e.target.value)}
          placeholder="t.ex. 75B"
          aria-describedby="house-hint"
          className="w-full border border-gray-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <div>
        <label
          htmlFor="notes"
          className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1"
        >
          Meddelande till styrelsen (valfritt)
        </label>
        <textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="w-full border border-gray-500 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800 resize-none"
        />
      </div>

      {checkIn && checkOut && checkOut > checkIn && (
        <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-md px-3 py-2">
          Din bokning: <strong>{formatDateSv(checkIn)}</strong> till{" "}
          <strong>{formatDateSv(checkOut)}</strong>,{" "}
          {countNights(checkIn, checkOut)} dygn. Att betala:{" "}
          <strong>{calculatePrice(checkIn, checkOut)} kr</strong>.
        </p>
      )}

      {submitError && (
        <p
          role="alert"
          className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2"
        >
          {submitError}
        </p>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="bg-gray-900 text-white rounded-md py-3 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-700 transition-colors"
      >
        {submitting ? "Skickar bokning…" : "Skicka bokning"}
      </button>

      <p className="text-xs text-gray-600 leading-relaxed">
        Frågor eller problem? Kontakta styrelsen på{" "}
        <a
          href="mailto:styrelsen@asabackvag.se"
          className="underline text-gray-700"
        >
          styrelsen@asabackvag.se
        </a>
      </p>
    </form>
  );
}
