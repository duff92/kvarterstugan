'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import AvailabilityBadge from './AvailabilityBadge'
import DateRangePicker from './DateRangePicker'
import { useAvailability, useStayStatus } from './useAvailability'
import { earliestCheckIn, formatDateSv } from '@/lib/dates'
import { calculatePrice, countNights } from '@/lib/pricing'

export default function BookingForm() {
  const router = useRouter()
  const [checkIn,  setCheckIn]  = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [name,     setName]     = useState('')
  const [email,    setEmail]    = useState('')
  const [house,    setHouse]    = useState('')
  const [notes,    setNotes]    = useState('')

  const [minDate]     = useState(() => earliestCheckIn())
  const availability  = useAvailability()
  const stayStatus    = useStayStatus(availability, checkIn, checkOut)

  const [conflict,    setConflict]    = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitting,  setSubmitting]  = useState(false)

  const status = conflict ? 'unavailable' : stayStatus

  const canSubmit =
    status === 'available' &&
    name.trim() &&
    email.trim() &&
    house.trim() &&
    !submitting

  function handleDatesChange(ci: string, co: string) {
    setCheckIn(ci)
    setCheckOut(co)
    setConflict(false)
    setSubmitError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    setSubmitError('')
    try {
      const res = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkIn, checkOut, name, email, house, notes }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409) {
        setConflict(true)
        setSubmitError('Någon hann boka de här datumen precis före dig. Välj andra datum och försök igen.')
      } else if (!res.ok) {
        setSubmitError(data.error ?? 'Något gick fel och bokningen kunde inte genomföras. Försök igen om en stund.')
      } else {
        router.push(`/bokning/${data.token}?ny=1`)
        return
      }
    } catch {
      setSubmitError('Något gick fel och bokningen kunde inte genomföras. Försök igen om en stund.')
    }
    setSubmitting(false)
  }

  const inputCls =
    'w-full border border-gray-500 rounded-md px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-gray-800'
  const labelCls = 'block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1'

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <DateRangePicker
        checkIn={checkIn}
        checkOut={checkOut}
        onChange={handleDatesChange}
        availability={availability}
        minDate={minDate}
      />

      <AvailabilityBadge status={status} />

      <div>
        <label htmlFor="name" className={labelCls}>Ditt namn</label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          className={inputCls}
          required
        />
      </div>

      <div>
        <label htmlFor="email" className={labelCls}>E-postadress</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className={inputCls}
          required
        />
      </div>

      <div>
        <label htmlFor="house" className={labelCls}>Husnummer</label>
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
          className={inputCls}
          required
        />
      </div>

      <div>
        <label htmlFor="notes" className={labelCls}>Meddelande till styrelsen (valfritt)</label>
        <textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className={`${inputCls} resize-none`}
        />
      </div>

      {checkIn && checkOut && checkOut > checkIn && (
        <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-md px-3 py-2">
          Din bokning: <strong>{formatDateSv(checkIn)}</strong> till{' '}
          <strong>{formatDateSv(checkOut)}</strong>, {countNights(checkIn, checkOut)} dygn. Att betala:{' '}
          <strong>{calculatePrice(checkIn, checkOut)} kr</strong>.
        </p>
      )}

      {submitError && (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {submitError}
        </p>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="bg-primary text-white rounded-md py-3 text-sm font-bold tracking-wide disabled:opacity-40 disabled:cursor-not-allowed hover:bg-primary-hover transition-colors"
      >
        {submitting ? 'Skickar bokning…' : 'Skicka bokning'}
      </button>

      <p className="text-xs text-gray-600 leading-relaxed">
        Frågor eller problem? Kontakta styrelsen på{' '}
        <a href="mailto:styrelsen@asabackvag.se" className="underline text-gray-700">
          styrelsen@asabackvag.se
        </a>
      </p>
    </form>
  )
}
