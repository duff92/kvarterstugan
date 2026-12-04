'use client'

import { useState } from 'react'
import Link from 'next/link'
import AvailabilityBadge from './AvailabilityBadge'
import BookingSummary from './BookingSummary'
import DateRangePicker from './DateRangePicker'
import { useAvailability, useStayStatus } from './useAvailability'
import { earliestCheckIn, formatDateSv } from '@/lib/dates'
import { calculatePrice, countNights } from '@/lib/pricing'

type Props = {
  token:    string
  isNew:    boolean
  editable: boolean
  booking: {
    checkIn:  string
    checkOut: string
    name:     string
    email:    string
    house:    string
    notes:    string
  }
}

const CONTACT_EMAIL = 'styrelsen@asabackvag.se'

export default function ManageBooking({ token, isNew, editable, booking }: Props) {
  const [current, setCurrent] = useState({ checkIn: booking.checkIn, checkOut: booking.checkOut })
  const [cancelled, setCancelled] = useState(false)
  const [message,   setMessage]   = useState('')
  const [error,     setError]     = useState('')

  const [editing,   setEditing]   = useState(false)
  const [newIn,     setNewIn]     = useState(booking.checkIn)
  const [newOut,    setNewOut]    = useState(booking.checkOut)
  const [saving,    setSaving]    = useState(false)
  const [conflict,  setConflict]  = useState(false)

  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling,    setCancelling]    = useState(false)

  const [minDate]    = useState(() => earliestCheckIn())
  const availability = useAvailability({ start: current.checkIn, end: current.checkOut })
  const stayStatus   = useStayStatus(availability, editing ? newIn : '', editing ? newOut : '')
  const status       = conflict ? 'unavailable' : stayStatus
  const changed      = newIn !== current.checkIn || newOut !== current.checkOut
  const canSave      = editing && changed && status === 'available' && !saving

  async function saveDates() {
    if (!canSave) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const res  = await fetch(`/api/booking/${token}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkIn: newIn, checkOut: newOut }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409) setConflict(true)
      if (!res.ok) {
        setError(data.error ?? 'Bokningen kunde inte ändras. Försök igen om en stund.')
      } else {
        setCurrent({ checkIn: newIn, checkOut: newOut })
        setEditing(false)
        setMessage(`Din bokning är ändrad. Vi har skickat en uppdaterad bekräftelse till ${booking.email} och meddelat styrelsen.`)
      }
    } catch {
      setError('Bokningen kunde inte ändras. Försök igen om en stund.')
    }
    setSaving(false)
  }

  async function cancelBooking() {
    setCancelling(true)
    setError('')
    setMessage('')
    try {
      const res  = await fetch(`/api/booking/${token}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? 'Bokningen kunde inte avbokas. Försök igen om en stund.')
      } else {
        setCancelled(true)
      }
    } catch {
      setError('Bokningen kunde inte avbokas. Försök igen om en stund.')
    }
    setCancelling(false)
  }

  if (cancelled) {
    return (
      <div role="status" className="rounded-lg bg-green-50 border border-green-300 p-6">
        <h1 className="text-green-900 font-semibold text-lg">Din bokning är avbokad</h1>
        <p className="text-green-800 mt-2 text-sm">
          Bokningen {formatDateSv(current.checkIn)}–{formatDateSv(current.checkOut)} är borttagen och datumen är
          lediga för andra. Vi har skickat en bekräftelse till <strong>{booking.email}</strong> och meddelat styrelsen.
        </p>
        <p className="text-green-800 mt-2 text-sm">
          Har du redan betalat? Kontakta styrelsen på{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a> så ordnar vi återbetalning.
        </p>
        <Link href="/" className="inline-block mt-4 text-sm underline text-green-900">Gör en ny bokning</Link>
      </div>
    )
  }

  const btnPrimary   = 'bg-gray-900 text-white rounded-md px-4 py-2 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-primary-hover'
  const btnSecondary = 'border border-gray-500 text-gray-900 rounded-md px-4 py-2 text-sm font-medium hover:bg-gray-50'

  return (
    <div className="flex flex-col gap-8">
      <div className={isNew ? 'rounded-lg bg-green-50 border border-green-300 p-5' : ''}>
        <h1 className={`text-xl font-bold ${isNew ? 'text-green-900' : 'text-gray-900'}`}>
          {isNew ? 'Tack! Din bokning är bekräftad' : 'Din bokning'}
        </h1>
        <p className={`mt-2 text-sm ${isNew ? 'text-green-800' : 'text-gray-700'}`}>
          {isNew ? (
            <>
              Hej {booking.name}! Vi har skickat en bekräftelse med betalningsinformation till{' '}
              <strong className="break-all">{booking.email}</strong>. Hittar du den inte? Titta i skräpposten.
            </>
          ) : (
            <>Hej {booking.name}! Här ser du din bokning av Kvartersstugan.</>
          )}
        </p>
        <p className={`mt-2 text-sm ${isNew ? 'text-green-800' : 'text-gray-700'}`}>
          Spara länken till den här sidan – här kan du ändra datum eller avboka. Dela den inte med någon annan.
        </p>
      </div>

      <div role="status" aria-live="polite">
        {message && (
          <p className="text-sm text-green-800 bg-green-50 border border-green-300 rounded-md px-3 py-2">{message}</p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">{error}</p>
      )}

      <BookingSummary checkIn={current.checkIn} checkOut={current.checkOut} house={booking.house} notes={booking.notes} />

      <section aria-labelledby="manage-heading" className="border-t border-gray-200 pt-6">
        <h2 id="manage-heading" className="text-base font-semibold text-gray-900 mb-2">Ändra eller avboka</h2>

        {!editable ? (
          <p className="text-sm text-gray-700">
            Bokningen har redan börjat och kan inte ändras här. Kontakta styrelsen på{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a>.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {!editing ? (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() => {
                    setEditing(true)
                    setConfirmCancel(false)
                    setNewIn(current.checkIn)
                    setNewOut(current.checkOut)
                    setConflict(false)
                    setMessage('')
                  }}
                >
                  Ändra datum
                </button>
                {!confirmCancel && (
                  <button
                    type="button"
                    className="border border-red-600 text-red-700 rounded-md px-4 py-2 text-sm font-medium hover:bg-red-50"
                    onClick={() => setConfirmCancel(true)}
                  >
                    Avboka
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4 rounded-lg border border-gray-300 p-4">
                <p className="text-sm text-gray-700">Välj nya datum för din vistelse.</p>
                <DateRangePicker
                  checkIn={newIn}
                  checkOut={newOut}
                  onChange={(ci, co) => {
                    setNewIn(ci)
                    setNewOut(co)
                    setConflict(false)
                    setError('')
                  }}
                  availability={availability}
                  minDate={minDate}
                />
                {changed && <AvailabilityBadge status={status} />}
                {changed && newIn && newOut && newOut > newIn && (
                  <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-md px-3 py-2">
                    Nya datum: <strong>{formatDateSv(newIn)}</strong> till <strong>{formatDateSv(newOut)}</strong>,{' '}
                    {countNights(newIn, newOut)} dygn. Nytt pris: <strong>{calculatePrice(newIn, newOut)} kr</strong>.
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  <button type="button" className={btnPrimary} disabled={!canSave} onClick={saveDates}>
                    {saving ? 'Sparar…' : 'Spara nya datum'}
                  </button>
                  <button type="button" className={btnSecondary} onClick={() => setEditing(false)}>
                    Avbryt
                  </button>
                </div>
              </div>
            )}

            {confirmCancel && !editing && (
              <div className="rounded-lg border border-red-300 bg-red-50 p-4">
                <p className="text-sm text-red-900 font-semibold">Vill du avboka hela bokningen?</p>
                <p className="text-sm text-red-900 mt-1">Det går inte att ångra. Styrelsen meddelas automatiskt.</p>
                <div className="flex flex-wrap gap-3 mt-3">
                  <button
                    type="button"
                    className="bg-red-700 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-red-800 disabled:opacity-40"
                    disabled={cancelling}
                    onClick={cancelBooking}
                  >
                    {cancelling ? 'Avbokar…' : 'Ja, avboka'}
                  </button>
                  <button type="button" className={btnSecondary} onClick={() => setConfirmCancel(false)}>
                    Behåll bokningen
                  </button>
                </div>
              </div>
            )}

            <p className="text-xs text-gray-600">
              Ändringar och avbokningar kan göras fram till dagen före incheckning. Har du redan betalat och priset
              ändras? Kontakta styrelsen på <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a>.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
