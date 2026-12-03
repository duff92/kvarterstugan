import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'
import { PATCH, DELETE } from '@/app/api/booking/[token]/route'

vi.mock('@/lib/graph', () => ({
  getBookingByToken:      vi.fn(),
  getBookedEventsBetween: vi.fn(),
  updateBookingDates:     vi.fn(),
  deleteBooking:          vi.fn(),
}))
vi.mock('@/lib/email', () => ({
  sendBookingChanged:   vi.fn(),
  sendBookingCancelled: vi.fn(),
}))

import { deleteBooking, getBookedEventsBetween, getBookingByToken, updateBookingDates } from '@/lib/graph'
import { sendBookingCancelled, sendBookingChanged } from '@/lib/email'

const booking = {
  eventId:  'evt1',
  token:    'tok',
  checkIn:  '2026-06-20',
  checkOut: '2026-06-24',
  name:     'Anna',
  email:    'anna@example.com',
  house:    '7A',
  notes:    '',
}

const ctx = { params: Promise.resolve({ token: 'tok' }) }

function patch(body: unknown) {
  return new NextRequest('http://localhost/api/booking/tok', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-06-01T10:00:00Z'))
  vi.mocked(getBookingByToken).mockResolvedValue(booking)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('PATCH /api/booking/[token]', () => {
  it('moves the booking, ignoring its own calendar event, and notifies the board', async () => {
    vi.mocked(getBookedEventsBetween).mockResolvedValue([
      { id: 'evt1', start: '2026-06-20', end: '2026-06-24' },
    ])
    const res = await PATCH(patch({ checkIn: '2026-06-22', checkOut: '2026-06-26' }), ctx)
    expect(res.status).toBe(200)
    expect(updateBookingDates).toHaveBeenCalledWith('evt1', '2026-06-22', '2026-06-26')
    expect(sendBookingChanged).toHaveBeenCalledWith({
      booking:   { ...booking, checkIn: '2026-06-22', checkOut: '2026-06-26' },
      previous:  { checkIn: '2026-06-20', checkOut: '2026-06-24' },
      manageUrl: 'http://localhost/bokning/tok',
    })
  })

  it('returns 409 when the new dates overlap another booking', async () => {
    vi.mocked(getBookedEventsBetween).mockResolvedValue([
      { id: 'other', start: '2026-06-25', end: '2026-06-27' },
    ])
    const res = await PATCH(patch({ checkIn: '2026-06-22', checkOut: '2026-06-26' }), ctx)
    expect(res.status).toBe(409)
    expect(updateBookingDates).not.toHaveBeenCalled()
  })

  it('rejects new check-in earlier than tomorrow', async () => {
    const res = await PATCH(patch({ checkIn: '2026-06-01', checkOut: '2026-06-03' }), ctx)
    expect(res.status).toBe(400)
  })

  it('returns 404 for an unknown token', async () => {
    vi.mocked(getBookingByToken).mockResolvedValue(null)
    const res = await PATCH(patch({ checkIn: '2026-06-22', checkOut: '2026-06-26' }), ctx)
    expect(res.status).toBe(404)
  })
})

describe('DELETE /api/booking/[token]', () => {
  it('deletes the booking and notifies the board', async () => {
    const res = await DELETE(new NextRequest('http://localhost/api/booking/tok', { method: 'DELETE' }), ctx)
    expect(res.status).toBe(200)
    expect(deleteBooking).toHaveBeenCalledWith('evt1')
    expect(sendBookingCancelled).toHaveBeenCalledWith(booking)
  })

  it('refuses once the stay has started', async () => {
    vi.mocked(getBookingByToken).mockResolvedValue({ ...booking, checkIn: '2026-06-01', checkOut: '2026-06-03' })
    const res = await DELETE(new NextRequest('http://localhost/api/booking/tok', { method: 'DELETE' }), ctx)
    expect(res.status).toBe(403)
    expect(deleteBooking).not.toHaveBeenCalled()
  })
})
