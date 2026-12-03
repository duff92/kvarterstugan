import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BookingForm from '@/components/BookingForm'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

function mockAvailability(ranges: Array<{ start: string; end: string }>) {
  vi.mocked(global.fetch).mockImplementation(async (url) => {
    if (String(url).startsWith('/api/availability')) {
      return { ok: true, json: async () => ranges } as Response
    }
    return { ok: true, status: 200, json: async () => ({ ok: true, token: 'tok123' }) } as Response
  })
}

const day = (label: RegExp) => screen.findByRole('button', { name: label })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-06-01T10:00:00Z'))
  global.fetch = vi.fn()
  push.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('BookingForm', () => {
  it('renders all form fields in Swedish', () => {
    render(<BookingForm />)
    expect(screen.getByRole('button', { name: /incheckning/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /utcheckning/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/ditt namn/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/e-postadress/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/husnummer/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/meddelande/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /skicka bokning/i })).toBeInTheDocument()
  })

  it('shows availability in the date picker and blocks booked and too-early days', async () => {
    mockAvailability([{ start: '2026-06-10', end: '2026-06-12' }])
    render(<BookingForm />)
    await userEvent.click(screen.getByRole('button', { name: /incheckning/i }))

    expect(await day(/^onsdag 10 juni 2026, upptaget/)).toHaveAttribute('aria-disabled', 'true')
    // Today (1 June) cannot be booked — earliest check-in is tomorrow
    expect(await day(/^måndag 1 juni 2026, kan inte väljas/)).toHaveAttribute('aria-disabled', 'true')
    expect(await day(/^tisdag 2 juni 2026, ledigt/)).toHaveAttribute('aria-disabled', 'false')
  })

  it('does not allow a check-out beyond the next booking', async () => {
    mockAvailability([{ start: '2026-06-22', end: '2026-06-25' }])
    render(<BookingForm />)
    await userEvent.click(screen.getByRole('button', { name: /incheckning/i }))
    await userEvent.click(await day(/^lördag 20 juni 2026/))

    // Check-out on the next guest's check-in day is fine, later is not
    expect(await day(/^måndag 22 juni 2026/)).toHaveAttribute('aria-disabled', 'false')
    expect(await day(/^tisdag 23 juni 2026/)).toHaveAttribute('aria-disabled', 'true')
  })

  it('submits the booking and goes to the confirmation page', async () => {
    mockAvailability([])
    render(<BookingForm />)
    await userEvent.click(screen.getByRole('button', { name: /incheckning/i }))
    await userEvent.click(await day(/^lördag 20 juni 2026/))
    await userEvent.click(await day(/^onsdag 24 juni 2026/))
    await userEvent.type(screen.getByLabelText(/ditt namn/i), 'Anna')
    await userEvent.type(screen.getByLabelText(/e-postadress/i), 'anna@example.com')
    await userEvent.type(screen.getByLabelText(/husnummer/i), '7A')

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/lediga/))
    // Price summary: 4 nights × 150 kr default
    expect(screen.getByText(/din bokning:/i)).toHaveTextContent('600 kr')

    await userEvent.click(screen.getByRole('button', { name: /skicka bokning/i }))

    await waitFor(() => expect(push).toHaveBeenCalledWith('/bokning/tok123?ny=1'))
    const bookCall = vi.mocked(global.fetch).mock.calls.find(([url]) => url === '/api/book')
    expect(JSON.parse(String(bookCall?.[1]?.body))).toMatchObject({ checkIn: '2026-06-20', checkOut: '2026-06-24' })
  })
})
