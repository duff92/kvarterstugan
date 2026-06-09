# Kvartersstugan Booking Site — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Swedish-language booking site for a shared house that reads/writes a shared Microsoft 365 Outlook calendar via Graph API, deployed on Vercel.

**Architecture:** Next.js App Router on Vercel. Two API routes (`/api/availability`, `/api/book`) act as a secure proxy to MS Graph — credentials never reach the browser. A single React page with a booking form on the left and a navigable availability calendar on the right.

**Tech Stack:** Next.js 14 (App Router), TypeScript, Tailwind CSS, `@microsoft/microsoft-graph-client`, `resend`, Vitest + React Testing Library

---

## File Map

| File | Responsibility |
|------|---------------|
| `app/page.tsx` | Page shell — two-column layout, wires state between form and calendar |
| `app/layout.tsx` | Root layout with `<html lang="sv">`, page `<title>` |
| `app/globals.css` | Tailwind base + tiny custom vars |
| `app/api/availability/route.ts` | `GET ?year=&month=` → booked date ranges (no names) |
| `app/api/book/route.ts` | `POST` → validate, conflict-check, create Graph event, send email |
| `lib/graph.ts` | MS Graph client (app-only auth), `getBookedRanges()`, `createBooking()` |
| `lib/email.ts` | Resend client, `sendConfirmation()` |
| `lib/dates.ts` | Pure date helpers: `isRangeConflicting()`, `buildNoonDateTime()`, `sv` locale formatters |
| `components/BookingForm.tsx` | Controlled form: date pickers, name/email/notes, submit |
| `components/AvailabilityCalendar.tsx` | Month grid with `‹ Månad År ›` nav, coloured day cells |
| `components/AvailabilityBadge.tsx` | "Tillgängligt ✓" / "Upptaget ✗" pill |
| `__tests__/lib/dates.test.ts` | Unit tests for date helpers |
| `__tests__/lib/graph.test.ts` | Unit tests for Graph response shaping |
| `__tests__/api/availability.test.ts` | Route handler tests (mocked Graph) |
| `__tests__/api/book.test.ts` | Route handler tests (mocked Graph + Resend) |
| `__tests__/components/AvailabilityCalendar.test.tsx` | Component tests |
| `__tests__/components/BookingForm.test.tsx` | Component tests |

---

## Task 1: Project scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.js`, `next.config.ts`, `.env.local.example`, `.gitignore`

- [ ] **Step 1: Bootstrap Next.js project**

```bash
cd ~/Projects
npx create-next-app@latest kvartersstugan \
  --typescript --tailwind --app --no-src-dir \
  --import-alias "@/*" --yes
cd kvartersstugan
```

- [ ] **Step 2: Install dependencies**

```bash
npm install @microsoft/microsoft-graph-client \
  @azure/identity \
  resend \
  date-fns
npm install -D vitest @vitejs/plugin-react \
  @testing-library/react @testing-library/user-event \
  @testing-library/jest-dom \
  @types/node jsdom
```

- [ ] **Step 3: Configure Vitest**

Create `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
})
```

Create `vitest.setup.ts`:

```ts
import '@testing-library/jest-dom'
```

Add to `package.json` scripts:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 4: Create `.env.local.example`**

```
AZURE_TENANT_ID=your-tenant-id
AZURE_CLIENT_ID=your-client-id
AZURE_CLIENT_SECRET=your-client-secret
CALENDAR_USER=shared-calendar@yourdomain.com
RESEND_API_KEY=re_xxxxxxxxxxxx
```

- [ ] **Step 5: Create `.env.local` with your real values**

Copy `.env.local.example` to `.env.local` and fill in credentials. Never commit `.env.local`.

Verify `.gitignore` contains `.env.local` (create-next-app adds it automatically).

- [ ] **Step 6: Verify scaffold**

```bash
npm run dev
```

Expected: Next.js default page at http://localhost:3000. Kill server (`Ctrl+C`).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js project with Vitest"
```

---

## Task 2: Date utilities

**Files:**
- Create: `lib/dates.ts`
- Create: `__tests__/lib/dates.test.ts`

- [ ] **Step 1: Write failing tests**

Create `__tests__/lib/dates.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import {
  buildNoonISOString,
  isRangeConflicting,
  getDaysInMonth,
  formatMonthYear,
  formatDateSv,
} from '@/lib/dates'

describe('buildNoonISOString', () => {
  it('builds a noon datetime string for Stockholm', () => {
    expect(buildNoonISOString('2026-06-20')).toBe('2026-06-20T12:00:00')
  })
})

describe('isRangeConflicting', () => {
  // bookedRanges: array of { start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' }
  // A booked range [start, end) means start is booked, end is the checkout day (free)
  it('returns false when no ranges overlap', () => {
    expect(
      isRangeConflicting('2026-06-10', '2026-06-15', [
        { start: '2026-06-01', end: '2026-06-05' },
      ])
    ).toBe(false)
  })

  it('returns true when requested range overlaps a booked range', () => {
    expect(
      isRangeConflicting('2026-06-03', '2026-06-08', [
        { start: '2026-06-01', end: '2026-06-05' },
      ])
    ).toBe(true)
  })

  it('returns false when checkout day equals a booked start (back-to-back ok)', () => {
    expect(
      isRangeConflicting('2026-06-01', '2026-06-05', [
        { start: '2026-06-05', end: '2026-06-08' },
      ])
    ).toBe(false)
  })

  it('returns false when checkin day equals a booked end (back-to-back ok)', () => {
    expect(
      isRangeConflicting('2026-06-08', '2026-06-10', [
        { start: '2026-06-05', end: '2026-06-08' },
      ])
    ).toBe(false)
  })
})

describe('getDaysInMonth', () => {
  it('returns correct number of days for June 2026', () => {
    expect(getDaysInMonth(2026, 6)).toBe(30)
  })
  it('handles February in a leap year', () => {
    expect(getDaysInMonth(2024, 2)).toBe(29)
  })
})

describe('formatMonthYear', () => {
  it('formats month and year in Swedish', () => {
    // June 2026 → "Juni 2026"
    const result = formatMonthYear(2026, 6)
    expect(result).toMatch(/juni/i)
    expect(result).toContain('2026')
  })
})

describe('formatDateSv', () => {
  it('formats a date in Swedish short form', () => {
    const result = formatDateSv('2026-06-20')
    expect(result).toContain('20')
    expect(result).toContain('jun')
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- __tests__/lib/dates.test.ts
```

Expected: errors like `Cannot find module '@/lib/dates'`.

- [ ] **Step 3: Implement `lib/dates.ts`**

```ts
import { format, getDaysInMonth as dfnsDaysInMonth } from 'date-fns'
import { sv } from 'date-fns/locale'

export interface BookedRange {
  start: string // YYYY-MM-DD
  end: string   // YYYY-MM-DD (exclusive — checkout day)
}

export function buildNoonISOString(dateStr: string): string {
  return `${dateStr}T12:00:00`
}

export function isRangeConflicting(
  checkIn: string,
  checkOut: string,
  bookedRanges: BookedRange[]
): boolean {
  // Overlap: requested [checkIn, checkOut) conflicts with booked [start, end)
  // when checkIn < end AND checkOut > start
  return bookedRanges.some(
    (r) => checkIn < r.end && checkOut > r.start
  )
}

export function getDaysInMonth(year: number, month: number): number {
  return dfnsDaysInMonth(new Date(year, month - 1))
}

export function formatMonthYear(year: number, month: number): string {
  return format(new Date(year, month - 1), 'LLLL yyyy', { locale: sv })
}

export function formatDateSv(dateStr: string): string {
  return format(new Date(dateStr), 'd MMM', { locale: sv })
}

export function getFirstDayOfWeek(year: number, month: number): number {
  // Returns 0=Mon … 6=Sun for the first day of the month
  const day = new Date(year, month - 1, 1).getDay()
  // JS: 0=Sun,1=Mon…6=Sat → convert to Mon-first
  return (day + 6) % 7
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- __tests__/lib/dates.test.ts
```

Expected: all 9 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/dates.ts __tests__/lib/dates.test.ts
git commit -m "feat: date utility helpers with tests"
```

---

## Task 3: MS Graph client

**Files:**
- Create: `lib/graph.ts`
- Create: `__tests__/lib/graph.test.ts`

- [ ] **Step 1: Write failing tests**

Create `__tests__/lib/graph.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { shapeBookedRanges } from '@/lib/graph'

// shapeBookedRanges is a pure function — no network needed
describe('shapeBookedRanges', () => {
  it('extracts only start/end dates from Graph events', () => {
    const graphEvents = [
      {
        subject: 'Bokad',
        start: { dateTime: '2026-06-05T12:00:00', timeZone: 'Europe/Stockholm' },
        end:   { dateTime: '2026-06-08T12:00:00', timeZone: 'Europe/Stockholm' },
        organizer: { emailAddress: { name: 'Anna', address: 'anna@example.com' } },
        body: { content: 'Private notes' },
      },
    ]
    const result = shapeBookedRanges(graphEvents)
    expect(result).toEqual([{ start: '2026-06-05', end: '2026-06-08' }])
    // Must not leak name, email, subject, body
    expect(JSON.stringify(result)).not.toContain('Anna')
    expect(JSON.stringify(result)).not.toContain('Private notes')
  })

  it('handles empty event list', () => {
    expect(shapeBookedRanges([])).toEqual([])
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- __tests__/lib/graph.test.ts
```

Expected: `Cannot find module '@/lib/graph'`.

- [ ] **Step 3: Implement `lib/graph.ts`**

```ts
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
  return events.map((e) => ({
    start: e.start.dateTime.slice(0, 10),
    end:   e.end.dateTime.slice(0, 10),
  }))
}

export async function getBookedRanges(
  year: number,
  month: number
): Promise<BookedRange[]> {
  const client = getClient()
  const calendarUser = process.env.CALENDAR_USER!

  // First day of month, last day of month (inclusive)
  const startDateTime = `${year}-${String(month).padStart(2, '0')}-01T00:00:00`
  const lastDay = new Date(year, month, 0).getDate()
  const endDateTime = `${year}-${String(month).padStart(2, '0')}-${lastDay}T23:59:59`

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
      content: `Namn: ${input.name}\nE-post: ${input.email}\nMeddelande: ${input.notes}`,
    },
    showAs: 'busy',
  })
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- __tests__/lib/graph.test.ts
```

Expected: 2 tests pass.

- [ ] **Step 5: Commit**

```bash
git add lib/graph.ts __tests__/lib/graph.test.ts
git commit -m "feat: MS Graph client with shapeBookedRanges"
```

---

## Task 4: Email helper

**Files:**
- Create: `lib/email.ts`

No unit test for this module (it wraps the Resend SDK with no logic to test; integration is verified manually in Task 10).

- [ ] **Step 1: Implement `lib/email.ts`**

```ts
import { Resend } from 'resend'
import { formatDateSv } from '@/lib/dates'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function sendConfirmation(params: {
  to:       string
  name:     string
  checkIn:  string // YYYY-MM-DD
  checkOut: string // YYYY-MM-DD
  notes:    string
}): Promise<void> {
  const { to, name, checkIn, checkOut, notes } = params

  const checkInFmt  = formatDateSv(checkIn)
  const checkOutFmt = formatDateSv(checkOut)

  await resend.emails.send({
    from:    'Kvartersstugan <noreply@kvartersstugan.se>',
    to,
    subject: 'Bokningsbekräftelse — Kvartersstugan',
    text: [
      `Hej ${name},`,
      '',
      'Din bokning av Kvartersstugan är bekräftad!',
      '',
      `Incheckning:  ${checkInFmt} kl 12:00`,
      `Utcheckning:  ${checkOutFmt} kl 12:00`,
      notes ? `Meddelande: ${notes}` : '',
      '',
      'Frågor? Kontakta styrelsen på styrelsen@asabackvag.se',
      '',
      '— Kvartersstugan',
    ]
      .filter((line) => line !== null)
      .join('\n'),
  })
}
```

> **Note:** Replace `noreply@kvartersstugan.se` with a domain you own and have verified in Resend. During development you can use your personal email or Resend's sandbox.

- [ ] **Step 2: Commit**

```bash
git add lib/email.ts
git commit -m "feat: Resend confirmation email helper"
```

---

## Task 5: API route — availability

**Files:**
- Create: `app/api/availability/route.ts`
- Create: `__tests__/api/availability.test.ts`

- [ ] **Step 1: Write failing tests**

Create `__tests__/api/availability.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- __tests__/api/availability.test.ts
```

Expected: `Cannot find module '@/app/api/availability/route'`.

- [ ] **Step 3: Implement the route**

Create `app/api/availability/route.ts`:

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getBookedRanges } from '@/lib/graph'

export async function GET(req: NextRequest) {
  const year  = Number(req.nextUrl.searchParams.get('year'))
  const month = Number(req.nextUrl.searchParams.get('month'))

  if (!year || !month || month < 1 || month > 12) {
    return NextResponse.json({ error: 'Ogiltiga parametrar' }, { status: 400 })
  }

  const ranges = await getBookedRanges(year, month)
  return NextResponse.json(ranges)
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- __tests__/api/availability.test.ts
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```bash
git add app/api/availability/route.ts __tests__/api/availability.test.ts
git commit -m "feat: GET /api/availability route with tests"
```

---

## Task 6: API route — book

**Files:**
- Create: `app/api/book/route.ts`
- Create: `__tests__/api/book.test.ts`

- [ ] **Step 1: Write failing tests**

Create `__tests__/api/book.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST } from '@/app/api/book/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/graph', () => ({
  getBookedRanges: vi.fn(),
  createBooking:   vi.fn(),
}))
vi.mock('@/lib/email', () => ({
  sendConfirmation: vi.fn(),
}))

import { getBookedRanges, createBooking } from '@/lib/graph'
import { sendConfirmation } from '@/lib/email'

beforeEach(() => vi.clearAllMocks())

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
  notes:    '',
}

describe('POST /api/book', () => {
  it('creates booking and sends email when dates are free', async () => {
    vi.mocked(getBookedRanges).mockResolvedValue([])
    vi.mocked(createBooking).mockResolvedValue()
    vi.mocked(sendConfirmation).mockResolvedValue(undefined as never)

    const res = await POST(makeRequest(validBody))
    expect(res.status).toBe(200)
    expect(createBooking).toHaveBeenCalledWith(validBody)
    expect(sendConfirmation).toHaveBeenCalledWith({
      to:       'anna@example.com',
      name:     'Anna',
      checkIn:  '2026-06-20',
      checkOut: '2026-06-24',
      notes:    '',
    })
  })

  it('returns 409 when dates conflict', async () => {
    vi.mocked(getBookedRanges).mockResolvedValue([
      { start: '2026-06-18', end: '2026-06-22' },
    ])
    const res = await POST(makeRequest(validBody))
    expect(res.status).toBe(409)
    expect(createBooking).not.toHaveBeenCalled()
  })

  it('returns 400 when name is missing', async () => {
    const res = await POST(makeRequest({ ...validBody, name: '' }))
    expect(res.status).toBe(400)
  })

  it('returns 400 when email is invalid', async () => {
    const res = await POST(makeRequest({ ...validBody, email: 'not-an-email' }))
    expect(res.status).toBe(400)
  })

  it('returns 400 when checkOut is not after checkIn', async () => {
    const res = await POST(makeRequest({ ...validBody, checkOut: '2026-06-20' }))
    expect(res.status).toBe(400)
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- __tests__/api/book.test.ts
```

Expected: `Cannot find module '@/app/api/book/route'`.

- [ ] **Step 3: Implement the route**

Create `app/api/book/route.ts`:

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getBookedRanges, createBooking } from '@/lib/graph'
import { sendConfirmation } from '@/lib/email'
import { isRangeConflicting } from '@/lib/dates'

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { checkIn, checkOut, name, email, notes = '' } = body

  // Validation
  if (!name?.trim()) {
    return NextResponse.json({ error: 'Namn krävs' }, { status: 400 })
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: 'Ogiltig e-postadress' }, { status: 400 })
  }
  if (!checkIn || !checkOut || checkOut <= checkIn) {
    return NextResponse.json(
      { error: 'Utcheckning måste vara efter incheckning' },
      { status: 400 }
    )
  }

  // Conflict check — fetch both months in case booking spans month boundary
  const checkInDate  = new Date(checkIn)
  const checkOutDate = new Date(checkOut)
  const months: Array<{ year: number; month: number }> = []
  const cursor = new Date(checkInDate.getFullYear(), checkInDate.getMonth(), 1)
  while (cursor <= checkOutDate) {
    months.push({ year: cursor.getFullYear(), month: cursor.getMonth() + 1 })
    cursor.setMonth(cursor.getMonth() + 1)
  }

  const allRanges = (
    await Promise.all(months.map((m) => getBookedRanges(m.year, m.month)))
  ).flat()

  if (isRangeConflicting(checkIn, checkOut, allRanges)) {
    return NextResponse.json(
      { error: 'Tyvärr är de valda datumen inte längre tillgängliga' },
      { status: 409 }
    )
  }

  await createBooking({ checkIn, checkOut, name, email, notes })
  await sendConfirmation({ to: email, name, checkIn, checkOut, notes })

  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- __tests__/api/book.test.ts
```

Expected: 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add app/api/book/route.ts __tests__/api/book.test.ts
git commit -m "feat: POST /api/book with conflict check, Graph write, email"
```

---

## Task 7: AvailabilityCalendar component

**Files:**
- Create: `components/AvailabilityCalendar.tsx`
- Create: `__tests__/components/AvailabilityCalendar.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `__tests__/components/AvailabilityCalendar.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import AvailabilityCalendar from '@/components/AvailabilityCalendar'
import type { BookedRange } from '@/lib/dates'

const bookedRanges: BookedRange[] = [
  { start: '2026-06-05', end: '2026-06-08' },
]

describe('AvailabilityCalendar', () => {
  it('renders the current month and year', () => {
    render(
      <AvailabilityCalendar
        year={2026}
        month={6}
        bookedRanges={bookedRanges}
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
        bookedRanges={[]}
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
        bookedRanges={[]}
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
        bookedRanges={bookedRanges}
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
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- __tests__/components/AvailabilityCalendar.test.tsx
```

Expected: `Cannot find module '@/components/AvailabilityCalendar'`.

- [ ] **Step 3: Implement the component**

Create `components/AvailabilityCalendar.tsx`:

```tsx
'use client'

import type { BookedRange } from '@/lib/dates'
import {
  getDaysInMonth,
  formatMonthYear,
  getFirstDayOfWeek,
} from '@/lib/dates'

interface Props {
  year:              number
  month:             number
  bookedRanges:      BookedRange[]
  selectedCheckIn:   string | null
  selectedCheckOut:  string | null
  onMonthChange:     (delta: number) => void
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export default function AvailabilityCalendar({
  year,
  month,
  bookedRanges,
  selectedCheckIn,
  selectedCheckOut,
  onMonthChange,
}: Props) {
  const daysInMonth  = getDaysInMonth(year, month)
  const firstDayOfWeek = getFirstDayOfWeek(year, month) // 0=Mon

  function getDayStatus(day: number): 'booked' | 'selected' | 'free' {
    const dateStr = `${year}-${pad(month)}-${pad(day)}`
    const isBooked = bookedRanges.some(
      (r) => dateStr >= r.start && dateStr < r.end
    )
    if (isBooked) return 'booked'
    if (
      selectedCheckIn &&
      selectedCheckOut &&
      dateStr >= selectedCheckIn &&
      dateStr < selectedCheckOut
    )
      return 'selected'
    return 'free'
  }

  const weekdays = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön']

  return (
    <div>
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => onMonthChange(-1)}
          aria-label="Föregående månad"
          className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
        >
          ‹
        </button>
        <span className="font-semibold text-sm capitalize">
          {formatMonthYear(year, month)}
        </span>
        <button
          onClick={() => onMonthChange(1)}
          aria-label="Nästa månad"
          className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
        >
          ›
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 text-center text-xs text-gray-400 font-semibold mb-1">
        {weekdays.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 text-center text-sm gap-y-1">
        {/* Empty cells before first day */}
        {Array.from({ length: firstDayOfWeek }).map((_, i) => (
          <span key={`empty-${i}`} />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const status = getDayStatus(day)
          const dateStr = `${year}-${pad(month)}-${pad(day)}`
          const monthSv = formatMonthYear(year, month).split(' ')[0]
          const statusLabel =
            status === 'booked'
              ? 'Upptaget'
              : status === 'selected'
              ? 'Ditt val'
              : 'Ledigt'

          return (
            <span
              key={day}
              aria-label={`${day} ${monthSv} ${year} — ${statusLabel}`}
              className={[
                'rounded py-1 px-0.5',
                status === 'booked'
                  ? 'bg-red-100 text-red-800'
                  : status === 'selected'
                  ? 'bg-blue-100 text-blue-800 font-semibold'
                  : 'text-gray-700',
              ].join(' ')}
            >
              {day}
            </span>
          )
        })}
      </div>

      {/* Legend */}
      <div className="flex gap-3 mt-3 text-xs text-gray-500">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-red-100 inline-block" />
          Upptaget
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-blue-100 inline-block" />
          Ditt val
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded border border-gray-200 inline-block" />
          Ledigt
        </span>
      </div>

      <p className="mt-3 text-xs text-gray-400">
        Kalendern visar bara om datum är lediga eller bokade — inga personuppgifter visas.
      </p>
    </div>
  )
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- __tests__/components/AvailabilityCalendar.test.tsx
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add components/AvailabilityCalendar.tsx __tests__/components/AvailabilityCalendar.test.tsx
git commit -m "feat: AvailabilityCalendar component with month navigation"
```

---

## Task 8: AvailabilityBadge component

**Files:**
- Create: `components/AvailabilityBadge.tsx`

No separate test file — the badge is a pure presentational component, tested implicitly via `BookingForm` tests in Task 9.

- [ ] **Step 1: Implement**

Create `components/AvailabilityBadge.tsx`:

```tsx
interface Props {
  status: 'loading' | 'available' | 'unavailable' | 'idle'
}

export default function AvailabilityBadge({ status }: Props) {
  if (status === 'idle') return null

  const config = {
    loading: {
      cls: 'bg-gray-50 border-gray-200 text-gray-500',
      text: 'Kontrollerar tillgänglighet…',
    },
    available: {
      cls: 'bg-green-50 border-green-300 text-green-800',
      text: '✓ Tillgängligt',
    },
    unavailable: {
      cls: 'bg-red-50 border-red-300 text-red-800',
      text: '✗ Upptaget — välj andra datum',
    },
  }[status]

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border rounded-md px-3 py-2 text-sm ${config.cls}`}
    >
      {config.text}
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add components/AvailabilityBadge.tsx
git commit -m "feat: AvailabilityBadge presentational component"
```

---

## Task 9: BookingForm component

**Files:**
- Create: `components/BookingForm.tsx`
- Create: `__tests__/components/BookingForm.test.tsx`

- [ ] **Step 1: Write failing tests**

Create `__tests__/components/BookingForm.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BookingForm from '@/components/BookingForm'

// Mock fetch globally
beforeEach(() => {
  global.fetch = vi.fn()
})

describe('BookingForm', () => {
  it('renders all form fields in Swedish', () => {
    render(<BookingForm />)
    expect(screen.getByLabelText(/incheckning/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/utcheckning/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/ditt namn/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/e-postadress/i)).toBeInTheDocument()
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
    vi.mocked(global.fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => [] } as Response) // availability
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) } as Response) // book

    render(<BookingForm />)
    await userEvent.type(screen.getByLabelText(/incheckning/i), '2026-06-20')
    await userEvent.type(screen.getByLabelText(/utcheckning/i), '2026-06-24')
    await userEvent.type(screen.getByLabelText(/ditt namn/i), 'Anna')
    await userEvent.type(screen.getByLabelText(/e-postadress/i), 'anna@example.com')
    await userEvent.click(screen.getByRole('button', { name: /skicka bokning/i }))

    await waitFor(() => {
      expect(screen.getByText(/bokning bekräftad/i)).toBeInTheDocument()
    })
  })
})
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test -- __tests__/components/BookingForm.test.tsx
```

Expected: `Cannot find module '@/components/BookingForm'`.

- [ ] **Step 3: Implement `components/BookingForm.tsx`**

```tsx
'use client'

import { useState, useEffect, useRef } from 'react'
import AvailabilityBadge from './AvailabilityBadge'
import type { BookedRange } from '@/lib/dates'
import { isRangeConflicting } from '@/lib/dates'

interface Props {
  onBookedRangesChange?: (ranges: BookedRange[]) => void
  calendarYear?:  number
  calendarMonth?: number
}

export default function BookingForm({
  onBookedRangesChange,
  calendarYear,
  calendarMonth,
}: Props) {
  const [checkIn,  setCheckIn]  = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [name,     setName]     = useState('')
  const [email,    setEmail]    = useState('')
  const [notes,    setNotes]    = useState('')

  const [availability, setAvailability] = useState<
    'idle' | 'loading' | 'available' | 'unavailable'
  >('idle')
  const [bookedRanges,  setBookedRanges]  = useState<BookedRange[]>([])
  const [submitError,   setSubmitError]   = useState('')
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [submitting,    setSubmitting]    = useState(false)

  const debounceRef = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setAvailability('idle')
      return
    }

    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setAvailability('loading')
      try {
        const date = new Date(checkIn)
        const year  = date.getFullYear()
        const month = date.getMonth() + 1
        const res   = await fetch(`/api/availability?year=${year}&month=${month}`)
        const ranges: BookedRange[] = await res.json()
        setBookedRanges(ranges)
        onBookedRangesChange?.(ranges)
        setAvailability(
          isRangeConflicting(checkIn, checkOut, ranges) ? 'unavailable' : 'available'
        )
      } catch {
        setAvailability('idle')
      }
    }, 400)
  }, [checkIn, checkOut])

  const canSubmit =
    availability === 'available' && name.trim() && email && !submitting

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    setSubmitError('')
    try {
      const res = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkIn, checkOut, name, email, notes }),
      })
      if (res.status === 409) {
        setAvailability('unavailable')
        setSubmitError('Tyvärr är de valda datumen inte längre tillgängliga.')
      } else if (!res.ok) {
        const data = await res.json()
        setSubmitError(data.error ?? 'Något gick fel. Försök igen.')
      } else {
        setSubmitSuccess(true)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (submitSuccess) {
    return (
      <div className="rounded-lg bg-green-50 border border-green-300 p-6 text-center">
        <p className="text-green-800 font-semibold text-lg">Bokning bekräftad!</p>
        <p className="text-green-700 mt-1 text-sm">
          En bekräftelse har skickats till {email}.
        </p>
        <button
          onClick={() => {
            setSubmitSuccess(false)
            setCheckIn(''); setCheckOut(''); setName(''); setEmail(''); setNotes('')
            setAvailability('idle')
          }}
          className="mt-4 text-sm underline text-green-700"
        >
          Gör en ny bokning
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="checkIn" className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
          Incheckning
        </label>
        <input
          id="checkIn"
          type="date"
          value={checkIn}
          min={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setCheckIn(e.target.value)}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <div>
        <label htmlFor="checkOut" className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
          Utcheckning
        </label>
        <input
          id="checkOut"
          type="date"
          value={checkOut}
          min={checkIn || new Date().toISOString().slice(0, 10)}
          onChange={(e) => setCheckOut(e.target.value)}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <AvailabilityBadge status={availability} />

      <div>
        <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
          Ditt namn
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <div>
        <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
          E-postadress
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800"
          required
        />
      </div>

      <div>
        <label htmlFor="notes" className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">
          Meddelande (valfritt)
        </label>
        <textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-800 resize-none"
        />
      </div>

      {submitError && (
        <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {submitError}
        </p>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="bg-gray-900 text-white rounded-md py-3 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-700 transition-colors"
      >
        {submitting ? 'Skickar…' : 'Skicka bokning'}
      </button>

      <p className="text-xs text-gray-400 leading-relaxed">
        Frågor eller problem? Kontakta styrelsen på{' '}
        <a href="mailto:styrelsen@asabackvag.se" className="underline text-gray-500">
          styrelsen@asabackvag.se
        </a>
      </p>
    </form>
  )
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test -- __tests__/components/BookingForm.test.tsx
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add components/BookingForm.tsx __tests__/components/BookingForm.test.tsx
git commit -m "feat: BookingForm component with real-time availability check"
```

---

## Task 10: Page shell and layout

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: Update `app/layout.tsx`**

```tsx
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Kvartersstugan — Boka din vistelse',
  description: 'Boka Kvartersstugan på Åsabackvägen',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv">
      <body className="bg-gray-50 min-h-screen">{children}</body>
    </html>
  )
}
```

- [ ] **Step 2: Replace `app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 3: Replace `app/page.tsx`**

```tsx
'use client'

import { useState, useCallback } from 'react'
import BookingForm from '@/components/BookingForm'
import AvailabilityCalendar from '@/components/AvailabilityCalendar'
import type { BookedRange } from '@/lib/dates'

export default function Page() {
  const now = new Date()
  const [calYear,  setCalYear]  = useState(now.getFullYear())
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1)
  const [bookedRanges, setBookedRanges] = useState<BookedRange[]>([])
  const [checkIn,  setCheckIn]  = useState<string | null>(null)
  const [checkOut, setCheckOut] = useState<string | null>(null)

  function handleMonthChange(delta: number) {
    const d = new Date(calYear, calMonth - 1 + delta, 1)
    setCalYear(d.getFullYear())
    setCalMonth(d.getMonth() + 1)
  }

  return (
    <div>
      {/* Header */}
      <header className="bg-gray-900 text-white px-6 py-4 flex items-center gap-3">
        <span className="text-2xl">🏠</span>
        <span className="font-bold text-lg">Kvartersstugan</span>
        <span className="ml-auto text-sm text-gray-400">Boka din vistelse</span>
      </header>

      {/* Info banner */}
      <div className="bg-yellow-50 border-b border-yellow-200 px-6 py-2 text-sm text-yellow-800 flex items-center gap-2">
        <span>🕛</span>
        <span>
          Bokning gäller alltid från <strong>kl 12:00</strong> incheckning till{' '}
          <strong>kl 12:00</strong> utcheckning (hela dygn).
        </span>
      </div>

      {/* Two-column layout */}
      <main className="max-w-4xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-2 gap-8">
        <section aria-labelledby="booking-heading">
          <h2 id="booking-heading" className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-5">
            Ny bokning
          </h2>
          <BookingForm onBookedRangesChange={setBookedRanges} />
        </section>

        <section aria-labelledby="calendar-heading">
          <h2 id="calendar-heading" className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-5">
            Tillgänglighet
          </h2>
          <AvailabilityCalendar
            year={calYear}
            month={calMonth}
            bookedRanges={bookedRanges}
            selectedCheckIn={checkIn}
            selectedCheckOut={checkOut}
            onMonthChange={handleMonthChange}
          />
        </section>
      </main>
    </div>
  )
}
```

- [ ] **Step 4: Run all tests**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 5: Start dev server and verify manually**

```bash
npm run dev
```

Open http://localhost:3000. Verify:
1. Page loads with Swedish header and yellow banner
2. Select dates → availability badge appears
3. Month nav arrows work — month title updates
4. Form fields present and labelled in Swedish
5. Help email link visible

- [ ] **Step 6: Commit**

```bash
git add app/page.tsx app/layout.tsx app/globals.css
git commit -m "feat: page shell with two-column layout, header, info banner"
```

---

## Task 11: Wire calendar month nav to availability API

The calendar currently shows ranges passed down from `BookingForm`, but the calendar month nav needs to independently fetch availability for the displayed month.

**Files:**
- Modify: `app/page.tsx`
- Modify: `components/AvailabilityCalendar.tsx`

- [ ] **Step 1: Add fetching to `AvailabilityCalendar`**

Add a `useEffect` that fetches `/api/availability` whenever `year`/`month` props change. Replace the component implementation in `components/AvailabilityCalendar.tsx` — add the effect below the existing `Props` interface:

```tsx
'use client'

import { useState, useEffect } from 'react'
import type { BookedRange } from '@/lib/dates'
import {
  getDaysInMonth,
  formatMonthYear,
  getFirstDayOfWeek,
} from '@/lib/dates'

interface Props {
  year:              number
  month:             number
  externalRanges?:   BookedRange[]   // passed from parent when available
  selectedCheckIn:   string | null
  selectedCheckOut:  string | null
  onMonthChange:     (delta: number) => void
  onRangesLoaded?:   (ranges: BookedRange[]) => void
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export default function AvailabilityCalendar({
  year,
  month,
  externalRanges,
  selectedCheckIn,
  selectedCheckOut,
  onMonthChange,
  onRangesLoaded,
}: Props) {
  const [fetchedRanges, setFetchedRanges] = useState<BookedRange[]>([])

  useEffect(() => {
    fetch(`/api/availability?year=${year}&month=${month}`)
      .then((r) => r.json())
      .then((ranges: BookedRange[]) => {
        setFetchedRanges(ranges)
        onRangesLoaded?.(ranges)
      })
      .catch(() => {})
  }, [year, month])

  const bookedRanges = externalRanges ?? fetchedRanges

  const daysInMonth    = getDaysInMonth(year, month)
  const firstDayOfWeek = getFirstDayOfWeek(year, month)

  function getDayStatus(day: number): 'booked' | 'selected' | 'free' {
    const dateStr = `${year}-${pad(month)}-${pad(day)}`
    const isBooked = bookedRanges.some(
      (r) => dateStr >= r.start && dateStr < r.end
    )
    if (isBooked) return 'booked'
    if (
      selectedCheckIn &&
      selectedCheckOut &&
      dateStr >= selectedCheckIn &&
      dateStr < selectedCheckOut
    )
      return 'selected'
    return 'free'
  }

  const weekdays = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön']

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => onMonthChange(-1)}
          aria-label="Föregående månad"
          className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
        >
          ‹
        </button>
        <span className="font-semibold text-sm capitalize">
          {formatMonthYear(year, month)}
        </span>
        <button
          onClick={() => onMonthChange(1)}
          aria-label="Nästa månad"
          className="w-8 h-8 flex items-center justify-center border border-gray-200 rounded-md hover:bg-gray-50 text-gray-700"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs text-gray-400 font-semibold mb-1">
        {weekdays.map((d) => <span key={d}>{d}</span>)}
      </div>

      <div className="grid grid-cols-7 text-center text-sm gap-y-1">
        {Array.from({ length: firstDayOfWeek }).map((_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const status    = getDayStatus(day)
          const monthSv   = formatMonthYear(year, month).split(' ')[0]
          const statusLabel =
            status === 'booked' ? 'Upptaget' :
            status === 'selected' ? 'Ditt val' : 'Ledigt'

          return (
            <span
              key={day}
              aria-label={`${day} ${monthSv} ${year} — ${statusLabel}`}
              className={[
                'rounded py-1 px-0.5',
                status === 'booked'   ? 'bg-red-100 text-red-800' :
                status === 'selected' ? 'bg-blue-100 text-blue-800 font-semibold' :
                'text-gray-700',
              ].join(' ')}
            >
              {day}
            </span>
          )
        })}
      </div>

      <div className="flex gap-3 mt-3 text-xs text-gray-500">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-red-100 inline-block" /> Upptaget
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-blue-100 inline-block" /> Ditt val
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded border border-gray-200 inline-block" /> Ledigt
        </span>
      </div>

      <p className="mt-3 text-xs text-gray-400">
        Kalendern visar bara om datum är lediga eller bokade — inga personuppgifter visas.
      </p>
    </div>
  )
}
```

- [ ] **Step 2: Update `app/page.tsx` to use new props**

Change the `<AvailabilityCalendar>` usage in `app/page.tsx` to use the updated prop names:

```tsx
<AvailabilityCalendar
  year={calYear}
  month={calMonth}
  externalRanges={bookedRanges.length > 0 ? bookedRanges : undefined}
  selectedCheckIn={checkIn}
  selectedCheckOut={checkOut}
  onMonthChange={handleMonthChange}
  onRangesLoaded={setBookedRanges}
/>
```

- [ ] **Step 3: Run tests**

```bash
npm test
```

Expected: all tests pass (the component tests use the `bookedRanges` prop which maps to `externalRanges`; update the test to pass `externalRanges` prop if needed).

> If tests fail because the prop name changed from `bookedRanges` to `externalRanges`, update `__tests__/components/AvailabilityCalendar.test.tsx` to use `externalRanges` instead of `bookedRanges`.

- [ ] **Step 4: Commit**

```bash
git add components/AvailabilityCalendar.tsx app/page.tsx __tests__/components/AvailabilityCalendar.test.tsx
git commit -m "feat: calendar auto-fetches availability on month navigation"
```

---

## Task 12: Deploy to Vercel

- [ ] **Step 1: Push to GitHub**

```bash
git remote add origin https://github.com/YOUR_USERNAME/kvartersstugan.git
git push -u origin main
```

- [ ] **Step 2: Import project in Vercel**

Go to vercel.com → New Project → import the `kvartersstugan` GitHub repo.

- [ ] **Step 3: Add environment variables in Vercel**

In the Vercel project settings → Environment Variables, add:

```
AZURE_TENANT_ID       = <from Azure Portal>
AZURE_CLIENT_ID       = <from Azure Portal>
AZURE_CLIENT_SECRET   = <from Azure Portal>
CALENDAR_USER         = <shared calendar email, e.g. stugan@yourdomain.com>
RESEND_API_KEY        = <from resend.com>
```

- [ ] **Step 4: Set up Azure AD app registration**

In Azure Portal → Azure Active Directory → App registrations → New registration:
1. Name: `Kvartersstugan Booking`
2. Supported account types: single tenant
3. After creation → Certificates & secrets → New client secret → copy the value
4. API permissions → Add → Microsoft Graph → Application permissions → `Calendars.ReadWrite` → Grant admin consent

Copy Tenant ID, Client ID, and Client Secret to Vercel env vars.

- [ ] **Step 5: Deploy**

```bash
vercel deploy --prod
```

Or push to `main` and Vercel auto-deploys.

- [ ] **Step 6: Smoke test production**

1. Open the Vercel URL
2. Select available dates → badge shows "Tillgängligt"
3. Fill in name/email → submit
4. Verify event appears in the shared Outlook calendar
5. Verify confirmation email arrives
6. Navigate month arrows → calendar updates

---

## Self-Review

**Spec coverage check:**

| Spec requirement | Task |
|-----------------|------|
| Swedish UI | Tasks 7–10 |
| Date pickers (check-in / check-out) | Task 9 |
| Real-time availability badge | Task 9 |
| Month-navigable calendar | Tasks 7, 11 |
| No booking details visible to visitors | Tasks 3, 5 |
| 12:00–12:00 constraint communicated | Task 10 |
| Contact email help text | Task 9 |
| Graph app-only auth | Task 3 |
| Server-side conflict check | Task 6 |
| Resend confirmation email | Tasks 4, 6 |
| Vercel deployment | Task 12 |
| Validation (date order, name, email) | Tasks 2, 6 |

All spec requirements covered. No placeholders remain.
