import { format, getDaysInMonth as dfnsDaysInMonth } from 'date-fns'
import { sv } from 'date-fns/locale'

export interface BookedRange {
  start: string // YYYY-MM-DD
  end: string   // YYYY-MM-DD (exclusive — checkout day)
}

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
  return format(new Date(dateStr), 'd MMM', { locale: sv })
}

export function getFirstDayOfWeek(year: number, month: number): number {
  // Returns 0=Mon … 6=Sun for the first day of the month
  const day = new Date(year, month - 1, 1).getDay()
  // JS: 0=Sun,1=Mon…6=Sat → convert to Mon-first
  return (day + 6) % 7
}
