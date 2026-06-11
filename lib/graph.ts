import { ClientSecretCredential } from '@azure/identity'
import { Client } from '@microsoft/microsoft-graph-client'
import { TokenCredentialAuthenticationProvider } from '@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials'
import type { BookedRange } from '@/lib/dates'
import { buildNoonISOString } from '@/lib/dates'

interface GraphEvent {
  subject?: string
  start: { dateTime: string; timeZone: string }
  end:   { dateTime: string; timeZone: string }
  [key: string]: unknown
}

function getClient(): Client {
  const credential = new ClientSecretCredential(
    process.env.AZURE_TENANT_ID!,
    process.env.AZURE_CLIENT_ID!,
    process.env.AZURE_CLIENT_SECRET!
  )
  const authProvider = new TokenCredentialAuthenticationProvider(credential, {
    scopes: ['https://graph.microsoft.com/.default'],
  })
  return Client.initWithMiddleware({ authProvider })
}

export function shapeBookedRanges(events: GraphEvent[]): BookedRange[] {
  return events.map((e) => {
    const start = e.start.dateTime.slice(0, 10)
    let end     = e.end.dateTime.slice(0, 10)
    // For same-day events (e.g. meetings), end == start after slicing.
    // Advance end by one day so the half-open interval [start, end) covers the day.
    if (end === start) {
      const [y, m, day] = start.split('-').map(Number)
      const d = new Date(y, m - 1, day + 1)
      end = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }
    return { start, end }
  })
}

export async function getBookedRanges(
  year: number,
  month: number
): Promise<BookedRange[]> {
  const client = getClient()
  const calendarUser = process.env.CALENDAR_USER!

  // UTC boundaries — Graph interprets bare datetimes in the mailbox timezone;
  // using Z ensures consistent window on any Vercel server region.
  const mm = String(month).padStart(2, '0')
  const lastDay = new Date(year, month, 0).getDate()
  const startDateTime = `${year}-${mm}-01T00:00:00Z`
  const endDateTime   = `${year}-${mm}-${lastDay}T23:59:59Z`

  const response = await client
    .api(`/users/${calendarUser}/calendarView`)
    .query({ startDateTime, endDateTime })
    .select('start,end')
    .get()

  return shapeBookedRanges(response.value ?? [])
}

export interface BookingInput {
  checkIn:  string // YYYY-MM-DD
  checkOut: string // YYYY-MM-DD
  name:     string
  email:    string
  house:    string
  notes:    string
}

export async function createBooking(input: BookingInput): Promise<void> {
  const client = getClient()
  const calendarUser = process.env.CALENDAR_USER!

  await client.api(`/users/${calendarUser}/events`).post({
    subject: 'Bokad',
    start: {
      dateTime: buildNoonISOString(input.checkIn),
      timeZone: 'Europe/Stockholm',
    },
    end: {
      dateTime: buildNoonISOString(input.checkOut),
      timeZone: 'Europe/Stockholm',
    },
    body: {
      contentType: 'text',
      content: `Namn: ${input.name}\nE-post: ${input.email}\nHusnummer: ${input.house}\nMeddelande: ${input.notes}`,
    },
    showAs: 'busy',
  })
}
