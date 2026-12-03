import { describe, it, expect } from 'vitest'
import {
  buildNoonISOString,
  isRangeConflicting,
  getDaysInMonth,
  formatMonthYear,
  formatDateSv,
  getFirstDayOfWeek,
  earliestCheckIn,
  isValidDateString,
} from '@/lib/dates'

describe('buildNoonISOString', () => {
  it('builds a noon datetime string for Stockholm', () => {
    expect(buildNoonISOString('2026-06-20')).toBe('2026-06-20T12:00:00')
  })
})

describe('isRangeConflicting', () => {
  // bookedRanges: array of { start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' }
  // A booked range [start, end) means start is booked, end is the checkout day (free)
  it('returns false when no ranges overlap', () => {
    expect(
      isRangeConflicting('2026-06-10', '2026-06-15', [
        { start: '2026-06-01', end: '2026-06-05' },
      ])
    ).toBe(false)
  })

  it('returns true when requested range overlaps a booked range', () => {
    expect(
      isRangeConflicting('2026-06-03', '2026-06-08', [
        { start: '2026-06-01', end: '2026-06-05' },
      ])
    ).toBe(true)
  })

  it('returns false when checkout day equals a booked start (back-to-back ok)', () => {
    expect(
      isRangeConflicting('2026-06-01', '2026-06-05', [
        { start: '2026-06-05', end: '2026-06-08' },
      ])
    ).toBe(false)
  })

  it('returns false when checkin day equals a booked end (back-to-back ok)', () => {
    expect(
      isRangeConflicting('2026-06-08', '2026-06-10', [
        { start: '2026-06-05', end: '2026-06-08' },
      ])
    ).toBe(false)
  })
})

describe('getDaysInMonth', () => {
  it('returns correct number of days for June 2026', () => {
    expect(getDaysInMonth(2026, 6)).toBe(30)
  })
  it('handles February in a leap year', () => {
    expect(getDaysInMonth(2024, 2)).toBe(29)
  })
})

describe('formatMonthYear', () => {
  it('formats month and year in Swedish', () => {
    // June 2026 → "Juni 2026"
    const result = formatMonthYear(2026, 6)
    expect(result).toMatch(/juni/i)
    expect(result).toContain('2026')
  })
})

describe('formatDateSv', () => {
  it('formats a date in Swedish short form', () => {
    const result = formatDateSv('2026-06-20')
    expect(result).toContain('20')
    expect(result).toContain('jun')
  })
})

describe('getFirstDayOfWeek', () => {
  it('returns 0 (Monday) for June 2026 which starts on a Monday', () => {
    // 2026-06-01 is a Monday
    expect(getFirstDayOfWeek(2026, 6)).toBe(0)
  })
  it('returns 6 (Sunday) for a month starting on Sunday', () => {
    // 2026-11-01 is a Sunday
    expect(getFirstDayOfWeek(2026, 11)).toBe(6)
  })
})

describe('earliestCheckIn', () => {
  it('is the day after today', () => {
    expect(earliestCheckIn(new Date('2026-06-01T10:00:00Z'))).toBe('2026-06-02')
  })
  it('uses Stockholm time, not UTC, around midnight', () => {
    // 22:30 UTC on 1 June is 00:30 on 2 June in Stockholm (CEST)
    expect(earliestCheckIn(new Date('2026-06-01T22:30:00Z'))).toBe('2026-06-03')
  })
})

describe('isValidDateString', () => {
  it('accepts real dates and rejects malformed or impossible ones', () => {
    expect(isValidDateString('2026-02-28')).toBe(true)
    expect(isValidDateString('2026-02-30')).toBe(false)
    expect(isValidDateString('2026-6-1')).toBe(false)
    expect(isValidDateString(undefined)).toBe(false)
  })
})
