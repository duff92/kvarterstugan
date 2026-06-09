import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET } from '@/app/api/availability/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/graph', () => ({
  getBookedRanges: vi.fn(),
}))

import { getBookedRanges } from '@/lib/graph'

beforeEach(() => vi.clearAllMocks())

function makeRequest(params: Record<string, string>) {
  const url = new URL('http://localhost/api/availability')
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
  return new NextRequest(url)
}

describe('GET /api/availability', () => {
  it('returns booked ranges for a valid month', async () => {
    vi.mocked(getBookedRanges).mockResolvedValue([
      { start: '2026-06-05', end: '2026-06-08' },
    ])
    const res = await GET(makeRequest({ year: '2026', month: '6' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual([{ start: '2026-06-05', end: '2026-06-08' }])
  })

  it('returns 400 when year/month are missing', async () => {
    const res = await GET(makeRequest({}))
    expect(res.status).toBe(400)
  })

  it('returns 400 when month is out of range', async () => {
    const res = await GET(makeRequest({ year: '2026', month: '13' }))
    expect(res.status).toBe(400)
  })
})
