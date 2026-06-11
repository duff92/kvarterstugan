import { NextRequest, NextResponse } from 'next/server'
import { getBookedRanges, createBooking } from '@/lib/graph'
import { sendConfirmation } from '@/lib/email'
import { isRangeConflicting } from '@/lib/dates'

// Simple in-memory rate limiter: max 3 booking attempts per IP per hour
export const rateLimitMap = new Map<string, { count: number; resetAt: number }>()
const RATE_LIMIT = 3
const RATE_WINDOW_MS = 60 * 60 * 1000

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(ip)
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return false
  }
  if (entry.count >= RATE_LIMIT) return true
  entry.count++
  return false
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: 'För många försök. Försök igen om en stund.' }, { status: 429 })
  }

  const body = await req.json()
  const { checkIn, checkOut, name, email, house, notes = '' } = body

  // Validation
  if (!name?.trim()) {
    return NextResponse.json({ error: 'Namn krävs' }, { status: 400 })
  }
  if (name.trim().length > 200) {
    return NextResponse.json({ error: 'Namn är för långt' }, { status: 400 })
  }
  if (!email || !isValidEmail(email)) {
    return NextResponse.json({ error: 'Ogiltig e-postadress' }, { status: 400 })
  }
  if (!house?.trim()) {
    return NextResponse.json({ error: 'Husnummer krävs' }, { status: 400 })
  }
  if (house.trim().length > 20) {
    return NextResponse.json({ error: 'Husnummer är för långt' }, { status: 400 })
  }
  if (notes.length > 2000) {
    return NextResponse.json({ error: 'Meddelandet är för långt (max 2000 tecken)' }, { status: 400 })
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

  try {
    await createBooking({ checkIn, checkOut, name, email, house, notes })
  } catch {
    return NextResponse.json({ error: 'Bokning misslyckades. Försök igen.' }, { status: 502 })
  }

  // Send email after booking is confirmed — a Resend failure does not undo the booking
  try {
    await sendConfirmation({ to: email, name, checkIn, checkOut, house, notes })
  } catch (err) {
    // Log but don't fail — booking is already in the calendar
    console.error('Failed to send confirmation email to', email, err)
  }

  return NextResponse.json({ ok: true })
}
