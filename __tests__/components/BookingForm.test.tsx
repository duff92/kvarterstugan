import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BookingForm from '@/components/BookingForm'

beforeEach(() => {
  global.fetch = vi.fn()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('BookingForm', () => {
  it('renders all form fields in Swedish', () => {
    render(<BookingForm />)
    expect(screen.getByLabelText(/incheckning/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/utcheckning/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/ditt namn/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/e-postadress/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/husnummer/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/meddelande/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /skicka bokning/i })).toBeInTheDocument()
  })

  it('shows availability badge after dates are selected', async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => [],
    } as Response)

    render(<BookingForm />)
    await userEvent.type(screen.getByLabelText(/incheckning/i), '2026-06-20')
    await userEvent.type(screen.getByLabelText(/utcheckning/i), '2026-06-24')

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeInTheDocument()
    })
  })

  it('disables submit button when dates are unavailable', async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => [{ start: '2026-06-18', end: '2026-06-22' }],
    } as Response)

    render(<BookingForm />)
    await userEvent.type(screen.getByLabelText(/incheckning/i), '2026-06-20')
    await userEvent.type(screen.getByLabelText(/utcheckning/i), '2026-06-24')

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /skicka bokning/i })).toBeDisabled()
    })
  })

  it('shows success message after successful submission', async () => {
    // Use mockResolvedValueOnce for availability, then mockResolvedValueOnce for book
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => [] } as Response)
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) } as Response)

    render(<BookingForm />)
    await userEvent.type(screen.getByLabelText(/incheckning/i), '2026-06-20')
    await userEvent.type(screen.getByLabelText(/utcheckning/i), '2026-06-24')
    await userEvent.type(screen.getByLabelText(/ditt namn/i), 'Anna')
    await userEvent.type(screen.getByLabelText(/e-postadress/i), 'anna@example.com')
    await userEvent.type(screen.getByLabelText(/husnummer/i), '7A')

    // Wait for the availability badge to appear, confirming the fetch resolved
    await waitFor(
      () => expect(screen.getByRole('status')).toBeInTheDocument(),
      { timeout: 2000 }
    )

    // Price summary: 4 nights × 150 kr default
    expect(screen.getByText(/din bokning:/i)).toHaveTextContent('600 kr')

    await userEvent.click(screen.getByRole('button', { name: /skicka bokning/i }))

    await waitFor(() => {
      expect(screen.getByText(/din bokning är bekräftad/i)).toBeInTheDocument()
    })
  })
})
