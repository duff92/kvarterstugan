import { describe, it, expect } from 'vitest'
import { shapeBookedRanges } from '@/lib/graph'

// shapeBookedRanges is a pure function — no network needed
describe('shapeBookedRanges', () => {
  it('extracts only start/end dates from Graph events', () => {
    const graphEvents = [
      {
        subject: 'Bokad',
        start: { dateTime: '2026-06-05T12:00:00', timeZone: 'Europe/Stockholm' },
        end:   { dateTime: '2026-06-08T12:00:00', timeZone: 'Europe/Stockholm' },
        organizer: { emailAddress: { name: 'Anna', address: 'anna@example.com' } },
        body: { content: 'Private notes' },
      },
    ]
    const result = shapeBookedRanges(graphEvents)
    expect(result).toEqual([{ start: '2026-06-05', end: '2026-06-08' }])
    // Must not leak name, email, subject, body
    expect(JSON.stringify(result)).not.toContain('Anna')
    expect(JSON.stringify(result)).not.toContain('Private notes')
    expect(JSON.stringify(result)).not.toContain('Bokad')
  })

  it('handles empty event list', () => {
    expect(shapeBookedRanges([])).toEqual([])
  })

  it('advances end by one day for same-day events (meetings)', () => {
    const result = shapeBookedRanges([{
      start: { dateTime: '2026-06-14T16:00:00', timeZone: 'UTC' },
      end:   { dateTime: '2026-06-14T18:00:00', timeZone: 'UTC' },
    }])
    expect(result).toEqual([{ start: '2026-06-14', end: '2026-06-15' }])
  })
})
