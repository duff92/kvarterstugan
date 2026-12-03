import { format, getDaysInMonth as dfnsDaysInMonth, parse } from 'date-fns'
import { sv } from 'date-fns/locale'

export interface BookedRange {
  start: string // YYYY-MM-DD
  end: string   // YYYY-MM-DD (exclusive — checkout day)
}

// Returns a wall-clock noon string — callers must set timeZone: 'Europe/Stockholm' when passing to Graph API
export function buildNoonISOString(dateStr: string): string {
  return `${dateStr}T12:00:00`
}

export function isRangeConflicting(
  checkIn: string,
  checkOut: string,
  bookedRanges: BookedRange[]
): boolean {
  // Overlap: requested [checkIn, checkOut) conflicts with booked [start, end)
  // when checkIn < end AND checkOut > start
  return bookedRanges.some(
    (r) => checkIn < r.end && checkOut > r.start
  )
}

export function getDaysInMonth(year: number, month: number): number {
  return dfnsDaysInMonth(new Date(year, month - 1))
}

export function formatMonthYear(year: number, month: number): string {
  return format(new Date(year, month - 1), 'LLLL yyyy', { locale: sv })
}

export function formatDateSv(dateStr: string): string {
  // Use parse() to treat dateStr as local time — new Date('YYYY-MM-DD') parses as UTC midnight
  return format(parse(dateStr, 'yyyy-MM-dd', new Date()), 'd MMM', { locale: sv })
}

export function getFirstDayOfWeek(year: number, month: number): number {
  // Returns 0=Mon … 6=Sun for the first day of the month
  const day = new Date(year, month - 1, 1).getDay()
  // JS: 0=Sun,1=Mon…6=Sat → convert to Mon-first
  return (day + 6) % 7
}

export function isValidDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// Today's date (YYYY-MM-DD) in Stockholm, independent of server/browser timezone
export function todayInStockholm(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Stockholm',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

// Bookings must be made at least one day in advance
export function earliestCheckIn(now: Date = new Date()): string {
  return addDays(todayInStockholm(now), 1)
}

export function formatDateLongSv(dateStr: string): string {
  return format(parse(dateStr, 'yyyy-MM-dd', new Date()), 'EEEE d MMMM yyyy', { locale: sv })
}
