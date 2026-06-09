import { NextRequest, NextResponse } from 'next/server'
import { getBookedRanges, createBooking } from '@/lib/graph'
import { sendConfirmation } from '@/lib/email'
import { isRangeConflicting } from '@/lib/dates'

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { checkIn, checkOut, name, email, notes = '' } = body

  // Validation
  if (!name?.trim()) {
    return NextResponse.json({ error: 'Namn krävs' }, { status: 400 })
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: 'Ogiltig e-postadress' }, { status: 400 })
  }
  if (!checkIn || !checkOut || checkOut <= checkIn) {
    return NextResponse.json(
      { error: 'Utcheckning måste vara efter incheckning' },
      { status: 400 }
    )
  }

  // Conflict check — fetch both months in case booking spans month boundary
  const checkInDate  = new Date(checkIn)
  const checkOutDate = new Date(checkOut)
  const months: Array<{ year: number; month: number }> = []
  const cursor = new Date(checkInDate.getFullYear(), checkInDate.getMonth(), 1)
  while (cursor <= checkOutDate) {
    months.push({ year: cursor.getFullYear(), month: cursor.getMonth() + 1 })
    cursor.setMonth(cursor.getMonth() + 1)
  }

  const allRanges = (
    await Promise.all(months.map((m) => getBookedRanges(m.year, m.month)))
  ).flat()

  if (isRangeConflicting(checkIn, checkOut, allRanges)) {
    return NextResponse.json(
      { error: 'Tyvärr är de valda datumen inte längre tillgängliga' },
      { status: 409 }
    )
  }

  await createBooking({ checkIn, checkOut, name, email, notes })
  await sendConfirmation({ to: email, name, checkIn, checkOut, notes })

  return NextResponse.json({ ok: true })
}
