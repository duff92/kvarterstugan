import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import AvailabilityCalendar from '@/components/AvailabilityCalendar'
import type { BookedRange } from '@/lib/dates'

beforeEach(() => {
  global.fetch = vi.fn().mockResolvedValue({
    json: async () => [],
  } as unknown as Response)
})

const bookedRanges: BookedRange[] = [
  { start: '2026-06-05', end: '2026-06-08' },
]

describe('AvailabilityCalendar', () => {
  it('renders the current month and year', () => {
    render(
      <AvailabilityCalendar
        year={2026}
        month={6}
        externalRanges={bookedRanges}
        selectedCheckIn={null}
        selectedCheckOut={null}
        onMonthChange={vi.fn()}
      />
    )
    expect(screen.getByText(/juni/i)).toBeInTheDocument()
    expect(screen.getByText(/2026/i)).toBeInTheDocument()
  })

  it('calls onMonthChange(-1) when prev button clicked', () => {
    const onMonthChange = vi.fn()
    render(
      <AvailabilityCalendar
        year={2026}
        month={6}
        externalRanges={[]}
        selectedCheckIn={null}
        selectedCheckOut={null}
        onMonthChange={onMonthChange}
      />
    )
    fireEvent.click(screen.getByLabelText('Föregående månad'))
    expect(onMonthChange).toHaveBeenCalledWith(-1)
  })

  it('calls onMonthChange(+1) when next button clicked', () => {
    const onMonthChange = vi.fn()
    render(
      <AvailabilityCalendar
        year={2026}
        month={6}
        externalRanges={[]}
        selectedCheckIn={null}
        selectedCheckOut={null}
        onMonthChange={onMonthChange}
      />
    )
    fireEvent.click(screen.getByLabelText('Nästa månad'))
    expect(onMonthChange).toHaveBeenCalledWith(1)
  })

  it('marks booked days with aria-label containing "Upptaget"', () => {
    render(
      <AvailabilityCalendar
        year={2026}
        month={6}
        externalRanges={bookedRanges}
        selectedCheckIn={null}
        selectedCheckOut={null}
        onMonthChange={vi.fn()}
      />
    )
    // Day 6 is in the booked range 5–8
    const day6 = screen.getByLabelText(/6 juni.*Upptaget/i)
    expect(day6).toBeInTheDocument()
  })
})
