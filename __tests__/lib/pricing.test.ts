import { describe, it, expect, afterEach } from 'vitest'
import { getPricePerDay, countNights, calculatePrice } from '@/lib/pricing'

afterEach(() => {
  delete process.env.NEXT_PUBLIC_PRICE_PER_DAY
})

describe('getPricePerDay', () => {
  it('defaults to 150 when env var is unset', () => {
    expect(getPricePerDay()).toBe(150)
  })

  it('reads NEXT_PUBLIC_PRICE_PER_DAY when set', () => {
    process.env.NEXT_PUBLIC_PRICE_PER_DAY = '200'
    expect(getPricePerDay()).toBe(200)
  })

  it('falls back to default for non-numeric or non-positive values', () => {
    process.env.NEXT_PUBLIC_PRICE_PER_DAY = 'abc'
    expect(getPricePerDay()).toBe(150)
    process.env.NEXT_PUBLIC_PRICE_PER_DAY = '0'
    expect(getPricePerDay()).toBe(150)
  })
})

describe('countNights', () => {
  it('counts nights across the half-open interval', () => {
    expect(countNights('2026-06-20', '2026-06-24')).toBe(4)
  })

  it('returns 0 when checkout is not after checkin', () => {
    expect(countNights('2026-06-20', '2026-06-20')).toBe(0)
    expect(countNights('2026-06-20', '2026-06-19')).toBe(0)
  })
})

describe('calculatePrice', () => {
  it('multiplies nights by the per-day price', () => {
    expect(calculatePrice('2026-06-20', '2026-06-24')).toBe(600)
  })

  it('uses the configured price', () => {
    process.env.NEXT_PUBLIC_PRICE_PER_DAY = '200'
    expect(calculatePrice('2026-06-20', '2026-06-22')).toBe(400)
  })
})
