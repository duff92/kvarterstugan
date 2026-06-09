# Kvartersstugan Booking Site — Design Spec

**Date:** 2026-06-09  
**Status:** Approved

---

## Context

A shared house ("Kvartersstugan") is used by residents who need to book it for full-day stays. Currently there is no self-service booking tool — coordination happens informally. This site provides a minimal, open (no login) booking page that reads and writes to a shared Microsoft 365 Outlook calendar via the Graph API. Anyone with the link can book; the calendar is the single source of truth.

---

## Constraints

- Bookings are always **check-in kl 12:00 → check-out kl 12:00** (full days, noon-to-noon)
- No authentication — open to anyone with the URL
- Visitor privacy: the calendar shows only occupied/free status, never names or details
- Deployed on **Vercel**
- Contact for help: `styrelsen@asabackvag.se`

---

## Architecture

**Next.js (App Router) on Vercel.**

```
kvartersstugan/
├── app/
│   ├── page.tsx              # Single-page booking UI
│   └── api/
│       ├── availability/
│       │   └── route.ts      # GET ?year=2026&month=6 → booked date ranges
│       └── book/
│           └── route.ts      # POST → create calendar event
├── components/
│   ├── BookingForm.tsx        # Date pickers + name/email/notes + submit
│   ├── AvailabilityCalendar.tsx  # Month calendar with nav arrows
│   └── AvailabilityBadge.tsx  # "Tillgängligt / Upptaget" status
├── lib/
│   └── graph.ts              # MS Graph API client (app-only auth)
└── .env.local                # AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, CALENDAR_USER, RESEND_API_KEY
```

### Microsoft Graph integration

Uses **app-only (client credentials) auth** — no user login required. An Azure AD app registration is granted `Calendars.ReadWrite` application permission on the M365 tenant. Credentials live in Vercel environment variables, never exposed to the browser.

- `GET /api/availability?year=&month=` — calls `GET /users/{calendarUser}/calendarView` for the full month, returns an array of booked date ranges (start/end only, no subject/organizer)
- `POST /api/book` — validates input, checks for conflicts, calls `POST /users/{calendarUser}/events` with a noon-to-noon all-day-style event

---

## UI

Single page, two-column layout (stacks to one column on mobile):

**Left — Ny bokning**
1. Incheckning date picker
2. Utcheckning date picker
3. Availability badge — updates in real-time as dates are selected (fetches `/api/availability` for the relevant month(s))
4. Ditt namn (text input)
5. E-postadress (email input)
6. Meddelande (textarea, optional)
7. "Skicka bokning" submit button
8. Help text: *"Frågor eller problem? Kontakta styrelsen på styrelsen@asabackvag.se"*

**Right — Tillgänglighet**
1. `‹ Månad År ›` navigation header — fetches availability for adjacent month on click
2. 7-column calendar grid (Mån–Sön), booked days in red, selected range in blue, free days white
3. Legend: Upptaget / Ditt val / Ledigt
4. Privacy note: *"Kalendern visar bara om datum är lediga eller bokade — inga personuppgifter visas."*

**Info banner** (full width, below header):
> 🕛 Bokning gäller alltid från **kl 12:00** incheckning till **kl 12:00** utcheckning (hela dygn).

---

## Data flow

```
User selects dates
  → AvailabilityCalendar fetches GET /api/availability for visible month
  → API calls Graph calendarView, strips to date ranges only
  → Calendar renders red/blue/white days
  → AvailabilityBadge shows Tillgängligt or Upptaget

User submits form
  → POST /api/book { checkIn, checkOut, name, email, notes }
  → Server re-validates no conflict
  → Creates Graph event: subject = "Bokad", start = checkIn T12:00, end = checkOut T12:00, body = name + notes
  → 200 → success message; 409 → "Tyvärr är de valda datumen inte längre tillgängliga"
```

---

## Booking event format on calendar

| Field | Value |
|-------|-------|
| Subject | `Bokad` |
| Start | `{checkIn}T12:00:00` (local time, Stockholm) |
| End | `{checkOut}T12:00:00` |
| Body | Name + email + notes (not shown to site visitors) |
| ShowAs | `Busy` |

The subject is intentionally generic — visitor privacy. Styrelsen can open the event in Outlook to see details.

---

## Confirmation email

After a successful booking, a confirmation email is sent to the address the user provided. Uses **Resend** (simple API, generous free tier, works well from Vercel serverless functions).

Email content (Swedish):
- Subject: *"Bokningsbekräftelse — Kvartersstugan"*
- Body: dates, name, kl 12:00 check-in/out reminder, contact address `styrelsen@asabackvag.se`

`RESEND_API_KEY` added to Vercel environment variables.

---

## Validation

- Check-in must be today or later
- Check-out must be at least 1 day after check-in
- Name and email required; notes optional
- Server-side conflict check before writing (race condition protection)

---

## Internationalisation

All UI copy in Swedish. Dates formatted with `sv-SE` locale. No i18n library needed — hardcoded Swedish.

---

## Verification

1. `pnpm dev` — confirm page loads at localhost:3000
2. Select available dates → badge shows "Tillgängligt", calendar highlights in blue
3. Select conflicting dates → badge shows "Upptaget", submit button disabled
4. Navigate calendar month arrows → new month loads from API
5. Submit a booking → event appears in shared Outlook calendar with noon-to-noon times, confirmation email arrives at provided address
6. Attempt double-booking same dates → server returns 409, UI shows error message
7. `vercel deploy` → confirm works in production with real M365 credentials
