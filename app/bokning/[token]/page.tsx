import type { Metadata } from 'next'
import Link from 'next/link'
import ManageBooking from '@/components/ManageBooking'
import { getBookingByToken, type Booking } from '@/lib/graph'
import { isBookingEditable } from '@/lib/booking-rules'

export const metadata: Metadata = {
  title: 'Din bokning – Kvartersstugan',
  robots: { index: false, follow: false },
  // The URL contains a secret token — never leak it via the Referer header
  referrer: 'no-referrer',
}

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { token } = await params
  const { ny }    = await searchParams

  let booking: Booking | null = null
  let failed = false
  try {
    booking = await getBookingByToken(token)
  } catch (err) {
    console.error('Failed to load booking', err)
    failed = true
  }

  return (
    <main id="main-content" className="max-w-2xl mx-auto px-4 py-8">
      {booking ? (
        <ManageBooking
          token={token}
          isNew={ny === '1'}
          editable={isBookingEditable(booking.checkIn)}
          booking={{
            checkIn:  booking.checkIn,
            checkOut: booking.checkOut,
            name:     booking.name,
            email:    booking.email,
            house:    booking.house,
            notes:    booking.notes,
          }}
        />
      ) : (
        <div className="rounded-lg border border-gray-300 bg-white p-6">
          <h1 className="text-xl font-bold text-gray-900">
            {failed ? 'Bokningen kunde inte hämtas' : 'Bokningen hittades inte'}
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            {failed
              ? 'Något gick fel när vi försökte hämta din bokning. Försök igen om en stund.'
              : 'Länken är ogiltig eller så har bokningen redan avbokats.'}{' '}
            Frågor? Kontakta styrelsen på{' '}
            <a href="mailto:styrelsen@asabackvag.se" className="underline">styrelsen@asabackvag.se</a>.
          </p>
          <Link href="/" className="inline-block mt-4 text-sm underline text-gray-900">Till bokningssidan</Link>
        </div>
      )}
    </main>
  )
}
