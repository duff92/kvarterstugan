import { parse, differenceInCalendarDays } from 'date-fns'

const DEFAULT_PRICE_PER_DAY = 150

export function getPricePerDay(): number {
  const raw = process.env.NEXT_PUBLIC_PRICE_PER_DAY
  const parsed = raw ? Number(raw) : NaN
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_PRICE_PER_DAY
}

// Nights billed = length of the half-open interval [checkIn, checkOut).
export function countNights(checkIn: string, checkOut: string): number {
  const inDate  = parse(checkIn,  'yyyy-MM-dd', new Date())
  const outDate = parse(checkOut, 'yyyy-MM-dd', new Date())
  return Math.max(0, differenceInCalendarDays(outDate, inDate))
}

export function calculatePrice(checkIn: string, checkOut: string): number {
  return countNights(checkIn, checkOut) * getPricePerDay()
}

export function paymentReference(house: string): string {
  return `Hyra kvartersstuga ${house.trim()}`
}
