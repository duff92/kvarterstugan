import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ManageBooking from '@/components/ManageBooking'

const booking = {
  checkIn:  '2026-06-20',
  checkOut: '2026-06-24',
  name:     'Anna',
  email:    'anna@example.com',
  house:    '7A',
  notes:    '',
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-06-01T10:00:00Z'))
  global.fetch = vi.fn(async (url: RequestInfo | URL) =>
    String(url).startsWith('/api/availability')
      ? ({ ok: true, json: async () => [{ start: '2026-06-20', end: '2026-06-24' }] } as Response)
      : ({ ok: true, status: 200, json: async () => ({ ok: true }) } as Response)
  ) as typeof fetch
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('ManageBooking', () => {
  it('shows the confirmation details with payment info', () => {
    render(<ManageBooking token="tok" isNew editable booking={booking} />)
    expect(screen.getByRole('heading', { name: /din bokning är bekräftad/i })).toBeInTheDocument()
    expect(screen.getByText('anna@example.com')).toBeInTheDocument()
    expect(screen.getByText(/hyra kvartersstuga 7a/i)).toBeInTheDocument()
    expect(screen.getAllByText(/600 kr/).length).toBeGreaterThan(0)
  })

  it('changes dates, treating its own booking as free', async () => {
    render(<ManageBooking token="tok" isNew={false} editable booking={booking} />)
    await userEvent.click(screen.getByRole('button', { name: /ändra datum/i }))
    await userEvent.click(screen.getByRole('button', { name: /incheckning/i }))
    await userEvent.click(await screen.findByRole('button', { name: /^måndag 22 juni 2026, ledigt/ }))
    await userEvent.click(await screen.findByRole('button', { name: /^fredag 26 juni 2026/ }))

    const save = screen.getByRole('button', { name: /spara nya datum/i })
    await waitFor(() => expect(save).toBeEnabled())
    await userEvent.click(save)

    await waitFor(() => expect(screen.getByText(/din bokning är ändrad/i)).toBeInTheDocument())
    expect(global.fetch).toHaveBeenCalledWith('/api/booking/tok', expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ checkIn: '2026-06-22', checkOut: '2026-06-26' }),
    }))
  })

  it('cancels after confirmation', async () => {
    render(<ManageBooking token="tok" isNew={false} editable booking={booking} />)
    await userEvent.click(screen.getByRole('button', { name: /^avboka$/i }))
    await userEvent.click(screen.getByRole('button', { name: /ja, avboka/i }))

    await waitFor(() => expect(screen.getByRole('heading', { name: /avbokad/i })).toBeInTheDocument())
    expect(global.fetch).toHaveBeenCalledWith('/api/booking/tok', { method: 'DELETE' })
  })

  it('hides change and cancel once the stay has started', () => {
    render(<ManageBooking token="tok" isNew={false} editable={false} booking={booking} />)
    expect(screen.queryByRole('button', { name: /avboka/i })).not.toBeInTheDocument()
    expect(screen.getByText(/kan inte ändras här/i)).toBeInTheDocument()
  })
})
