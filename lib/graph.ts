import { randomBytes } from 'crypto'
import { ClientSecretCredential } from '@azure/identity'
import { Client } from '@microsoft/microsoft-graph-client'
import { TokenCredentialAuthenticationProvider } from '@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials'
import type { BookedRange } from '@/lib/dates'
import { buildNoonISOString } from '@/lib/dates'

interface GraphEvent {
  id?:     string
  subject?: string
  start: { dateTime: string; timeZone: string }
  end:   { dateTime: string; timeZone: string }
  [key: string]: unknown
}

export interface BookedEvent extends BookedRange {
  id: string
}

// Custom extended properties stored on the calendar event, used to look up a booking by its secret token
const PROPERTY_SET  = '{6a3c1f52-8d4e-4b7a-9f0e-2c5d8b1a7e34}'
const TOKEN_PROP_ID = `String ${PROPERTY_SET} Name KvarterstuganToken`
const DATA_PROP_ID  = `String ${PROPERTY_SET} Name KvarterstuganData`

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/

export function generateBookingToken(): string {
  return randomBytes(24).toString('base64url')
}

export function isValidBookingToken(token: unknown): token is string {
  return typeof token === 'string' && TOKEN_PATTERN.test(token)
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

function toRange(e: GraphEvent): BookedRange {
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
}

export function shapeBookedRanges(events: GraphEvent[]): BookedRange[] {
  return events.map(toRange)
}

export function shapeBookedEvents(events: GraphEvent[]): BookedEvent[] {
  return events.map((e) => ({ id: String(e.id ?? ''), ...toRange(e) }))
}

// Returns all events overlapping [startDate, endDate] (inclusive dates, YYYY-MM-DD)
export async function getBookedEventsBetween(
  startDate: string,
  endDate: string
): Promise<BookedEvent[]> {
  const client = getClient()
  const calendarUser = process.env.CALENDAR_USER!

  // UTC boundaries — Graph interprets bare datetimes in the mailbox timezone;
  // using Z ensures consistent window on any Vercel server region.
  const response = await client
    .api(`/users/${calendarUser}/calendarView`)
    .query({
      startDateTime: `${startDate}T00:00:00Z`,
      endDateTime:   `${endDate}T23:59:59Z`,
    })
    .select('id,start,end')
    .top(500)
    .get()

  return shapeBookedEvents(response.value ?? [])
}

export async function getBookedRanges(
  year: number,
  month: number
): Promise<BookedRange[]> {
  const mm = String(month).padStart(2, '0')
  const lastDay = new Date(year, month, 0).getDate()
  const events = await getBookedEventsBetween(`${year}-${mm}-01`, `${year}-${mm}-${lastDay}`)
  return events.map(({ start, end }) => ({ start, end }))
}

export interface BookingDetails {
  name:  string
  email: string
  house: string
  notes: string
}

export interface BookingInput extends BookingDetails {
  checkIn:  string // YYYY-MM-DD
  checkOut: string // YYYY-MM-DD
}

export interface Booking extends BookingInput {
  eventId: string
  token:   string
}

function eventTimes(checkIn: string, checkOut: string) {
  return {
    start: { dateTime: buildNoonISOString(checkIn),  timeZone: 'Europe/Stockholm' },
    end:   { dateTime: buildNoonISOString(checkOut), timeZone: 'Europe/Stockholm' },
  }
}

export async function createBooking(input: BookingInput): Promise<{ eventId: string; token: string }> {
  const client = getClient()
  const calendarUser = process.env.CALENDAR_USER!
  const token = generateBookingToken()
  const details: BookingDetails = {
    name:  input.name,
    email: input.email,
    house: input.house,
    notes: input.notes,
  }

  const event = await client.api(`/users/${calendarUser}/events`).post({
    subject: 'Bokad',
    ...eventTimes(input.checkIn, input.checkOut),
    body: {
      contentType: 'text',
      content: `Namn: ${input.name}\nE-post: ${input.email}\nHusnummer: ${input.house}\nMeddelande: ${input.notes}`,
    },
    showAs: 'busy',
    singleValueExtendedProperties: [
      { id: TOKEN_PROP_ID, value: token },
      { id: DATA_PROP_ID,  value: JSON.stringify(details) },
    ],
  })

  return { eventId: event?.id ?? '', token }
}

export async function getBookingByToken(token: string): Promise<Booking | null> {
  if (!isValidBookingToken(token)) return null

  const client = getClient()
  const calendarUser = process.env.CALENDAR_USER!

  const response = await client
    .api(`/users/${calendarUser}/events`)
    .header('Prefer', 'outlook.timezone="Europe/Stockholm"')
    .filter(`singleValueExtendedProperties/Any(ep: ep/id eq '${TOKEN_PROP_ID}' and ep/value eq '${token}')`)
    .expand(`singleValueExtendedProperties($filter=id eq '${DATA_PROP_ID}')`)
    .select('id,start,end')
    .top(1)
    .get()

  const event = response.value?.[0] as
    | (GraphEvent & { id: string; singleValueExtendedProperties?: Array<{ id: string; value: string }> })
    | undefined
  if (!event) return null

  let details: BookingDetails = { name: '', email: '', house: '', notes: '' }
  const raw = event.singleValueExtendedProperties?.[0]?.value
  if (raw) {
    try {
      details = { ...details, ...JSON.parse(raw) }
    } catch {
      // Keep empty details if the stored data is corrupt
    }
  }

  return {
    eventId:  event.id,
    token,
    checkIn:  event.start.dateTime.slice(0, 10),
    checkOut: event.end.dateTime.slice(0, 10),
    ...details,
  }
}

export async function updateBookingDates(eventId: string, checkIn: string, checkOut: string): Promise<void> {
  const client = getClient()
  const calendarUser = process.env.CALENDAR_USER!
  await client
    .api(`/users/${calendarUser}/events/${encodeURIComponent(eventId)}`)
    .patch(eventTimes(checkIn, checkOut))
}

export async function deleteBooking(eventId: string): Promise<void> {
  const client = getClient()
  const calendarUser = process.env.CALENDAR_USER!
  await client.api(`/users/${calendarUser}/events/${encodeURIComponent(eventId)}`).delete()
}
