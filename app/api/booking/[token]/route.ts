import { NextRequest, NextResponse } from 'next/server'
import { deleteBooking, getBookedEventsBetween, getBookingByToken, updateBookingDates } from '@/lib/graph'
import { sendBookingCancelled, sendBookingChanged } from '@/lib/email'
import { isRangeConflicting } from '@/lib/dates'
import { getBaseUrl, isBookingEditable, manageUrlFor, validateStayDates } from '@/lib/booking-rules'

type Context = { params: Promise<{ token: string }> }

const NOT_FOUND    = { error: 'Bokningen hittades inte. Den kan redan ha avbokats.' }
const NOT_EDITABLE = {
  error: 'Bokningen kan inte längre ändras eller avbokas här. Kontakta styrelsen på styrelsen@asabackvag.se.',
}

async function loadEditableBooking(token: string) {
  let booking
  try {
    booking = await getBookingByToken(token)
  } catch {
    return { response: NextResponse.json({ error: 'Kunde inte hämta bokningen. Försök igen om en stund.' }, { status: 502 }) }
  }
  if (!booking) return { response: NextResponse.json(NOT_FOUND, { status: 404 }) }
  if (!isBookingEditable(booking.checkIn)) return { response: NextResponse.json(NOT_EDITABLE, { status: 403 }) }
  return { booking }
}

export async function PATCH(req: NextRequest, { params }: Context) {
  const { token } = await params
  const body = await req.json().catch(() => ({}))
  const { checkIn, checkOut } = body ?? {}

  const dateError = validateStayDates(checkIn, checkOut)
  if (dateError) {
    return NextResponse.json({ error: dateError }, { status: 400 })
  }

  const { booking, response } = await loadEditableBooking(token)
  if (!booking) return response

  if (booking.checkIn === checkIn && booking.checkOut === checkOut) {
    return NextResponse.json({ ok: true, checkIn, checkOut })
  }

  try {
    const others = (await getBookedEventsBetween(checkIn, checkOut)).filter((e) => e.id !== booking.eventId)
    if (isRangeConflicting(checkIn, checkOut, others)) {
      return NextResponse.json(
        { error: 'Tyvärr är de valda datumen inte lediga. Välj andra datum.' },
        { status: 409 }
      )
    }
    await updateBookingDates(booking.eventId, checkIn, checkOut)
  } catch {
    return NextResponse.json({ error: 'Bokningen kunde inte ändras. Försök igen om en stund.' }, { status: 502 })
  }

  try {
    await sendBookingChanged({
      booking:   { ...booking, checkIn, checkOut },
      previous:  { checkIn: booking.checkIn, checkOut: booking.checkOut },
      manageUrl: manageUrlFor(getBaseUrl(req.nextUrl.origin), token),
    })
  } catch (err) {
    console.error('Failed to send change notification for booking', booking.eventId, err)
  }

  return NextResponse.json({ ok: true, checkIn, checkOut })
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  const { token } = await params

  const { booking, response } = await loadEditableBooking(token)
  if (!booking) return response

  try {
    await deleteBooking(booking.eventId)
  } catch {
    return NextResponse.json({ error: 'Bokningen kunde inte avbokas. Försök igen om en stund.' }, { status: 502 })
  }

  try {
    await sendBookingCancelled(booking)
  } catch (err) {
    console.error('Failed to send cancellation notification for booking', booking.eventId, err)
  }

  return NextResponse.json({ ok: true })
}
