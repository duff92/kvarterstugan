import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { POST, rateLimitMap } from '@/app/api/book/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/graph', () => ({
  getBookedEventsBetween: vi.fn(),
  createBooking:          vi.fn(),
}))
vi.mock('@/lib/email', () => ({
  sendConfirmation: vi.fn(),
}))

import { getBookedEventsBetween, createBooking } from '@/lib/graph'
import { sendConfirmation } from '@/lib/email'

beforeEach(() => {
  vi.clearAllMocks()
  rateLimitMap.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-06-01T10:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

function makeRequest(body: unknown) {
  return new NextRequest('http://localhost/api/book', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const validBody = {
  checkIn:  '2026-06-20',
  checkOut: '2026-06-24',
  name:     'Anna',
  email:    'anna@example.com',
  house:    '7A',
  notes:    '',
}

describe('POST /api/book', () => {
  it('creates booking and sends email when dates are free', async () => {
    vi.mocked(getBookedEventsBetween).mockResolvedValue([])
    vi.mocked(createBooking).mockResolvedValue({ eventId: 'evt1', token: 'tok123' })
    vi.mocked(sendConfirmation).mockResolvedValue(undefined as never)

    const res = await POST(makeRequest(validBody))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, token: 'tok123' })
    expect(createBooking).toHaveBeenCalledWith(validBody)
    expect(sendConfirmation).toHaveBeenCalledWith({
      to:        'anna@example.com',
      name:      'Anna',
      checkIn:   '2026-06-20',
      checkOut:  '2026-06-24',
      house:     '7A',
      notes:     '',
      manageUrl: 'http://localhost/bokning/tok123',
    })
  })

  it('rejects check-in today — bookings must be made at least one day ahead', async () => {
    const res = await POST(makeRequest({ ...validBody, checkIn: '2026-06-01', checkOut: '2026-06-03' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/dagen före/)
    expect(createBooking).not.toHaveBeenCalled()
  })

  it('accepts check-in tomorrow', async () => {
    vi.mocked(getBookedEventsBetween).mockResolvedValue([])
    vi.mocked(createBooking).mockResolvedValue({ eventId: 'evt1', token: 'tok123' })
    const res = await POST(makeRequest({ ...validBody, checkIn: '2026-06-02', checkOut: '2026-06-03' }))
    expect(res.status).toBe(200)
  })

  it('returns 409 when dates conflict', async () => {
    vi.mocked(getBookedEventsBetween).mockResolvedValue([
      { id: 'other', start: '2026-06-18', end: '2026-06-22' },
    ])
    const res = await POST(makeRequest(validBody))
    expect(res.status).toBe(409)
    expect(createBooking).not.toHaveBeenCalled()
  })

  it('returns 400 when name is missing', async () => {
    const res = await POST(makeRequest({ ...validBody, name: '' }))
    expect(res.status).toBe(400)
  })

  it('returns 400 when email is missing', async () => {
    const { email: _e, ...noEmail } = validBody
    const res = await POST(makeRequest(noEmail))
    expect(res.status).toBe(400)
  })

  it('returns 400 when email is invalid', async () => {
    const res = await POST(makeRequest({ ...validBody, email: 'not-an-email' }))
    expect(res.status).toBe(400)
  })

  it('returns 400 when house number is missing', async () => {
    const { house: _h, ...noHouse } = validBody
    const res = await POST(makeRequest(noHouse))
    expect(res.status).toBe(400)
  })

  it('returns 400 when checkOut is not after checkIn', async () => {
    const res = await POST(makeRequest({ ...validBody, checkOut: '2026-06-20' }))
    expect(res.status).toBe(400)
  })
})
