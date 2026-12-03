import { ClientSecretCredential } from '@azure/identity'
import { Client } from '@microsoft/microsoft-graph-client'
import { TokenCredentialAuthenticationProvider } from '@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials'
import { formatDateSv } from '@/lib/dates'
import { calculatePrice, countNights, getPricePerDay, paymentReference } from '@/lib/pricing'

const CONTACT_EMAIL = 'styrelsen@asabackvag.se'
const ASSOCIATION   = 'Bäckvägens samfällighetsförening'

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

async function sendMail(params: {
  from:        string
  to:          string
  subject:     string
  body:        string
  contentType: 'Text' | 'HTML'
}): Promise<void> {
  const client = getClient()
  await client.api(`/users/${params.from}/sendMail`).post({
    message: {
      subject: params.subject,
      body: { contentType: params.contentType, content: params.body },
      toRecipients: [{ emailAddress: { address: params.to } }],
    },
    saveToSentItems: false,
  })
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export interface ConfirmationDetails {
  name:     string
  checkIn:  string // YYYY-MM-DD
  checkOut: string // YYYY-MM-DD
  house:    string
  notes:    string
}

export interface ConfirmationOptions {
  manageUrl?: string
  heading?:   string
  intro?:     string
  notice?:    string
}

export { paymentReference }

export function buildConfirmationHtml(
  details: ConfirmationDetails,
  options: ConfirmationOptions = {}
): string {
  const { name, checkIn, checkOut, house, notes } = details
  const {
    manageUrl,
    heading = 'Din bokning är bekräftad',
    intro   = 'Tack för din bokning av Kvartersstugan! Här är en sammanfattning av din vistelse.',
    notice,
  } = options
  const nights      = countNights(checkIn, checkOut)
  const total       = calculatePrice(checkIn, checkOut)
  const pricePerDay = getPricePerDay()
  const e = escapeHtml

  const row = (label: string, value: string) => `
              <tr>
                <td style="padding:8px 0;color:#6b7280;font-size:14px;width:140px;vertical-align:top;">${label}</td>
                <td style="padding:8px 0;color:#111827;font-size:14px;font-weight:600;">${value}</td>
              </tr>`

  const notesBlock = notes.trim()
    ? `
          <tr>
            <td style="padding:0 32px 24px;">
              <h2 style="margin:0 0 8px;font-size:16px;color:#111827;">Ditt meddelande</h2>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#374151;white-space:pre-line;">${e(notes.trim())}</p>
            </td>
          </tr>`
    : ''

  const noticeBlock = notice
    ? `
          <tr>
            <td style="padding:0 32px 24px;">
              <p style="margin:0;padding:12px 16px;font-size:14px;line-height:1.6;color:#1e3a8a;background-color:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;">${e(notice)}</p>
            </td>
          </tr>`
    : ''

  const manageBlock = manageUrl
    ? `
          <tr>
            <td style="padding:0 32px 24px;">
              <h2 style="margin:0 0 8px;font-size:16px;color:#111827;">Ändra eller avboka</h2>
              <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#374151;">
                Du kan ändra datum eller avboka via din personliga bokningssida. Dela inte länken med någon annan.
              </p>
              <a href="${e(manageUrl)}" style="display:inline-block;padding:10px 18px;background-color:#111827;color:#ffffff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600;">Hantera din bokning</a>
            </td>
          </tr>`
    : ''

  return `<!DOCTYPE html>
<html lang="sv">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Bokningsbekräftelse – Kvartersstugan</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:8px;overflow:hidden;">
          <tr>
            <td style="background-color:#111827;padding:24px 32px;">
              <p style="margin:0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#d1d5db;">${ASSOCIATION}</p>
              <h1 style="margin:4px 0 0;font-size:22px;color:#ffffff;">${e(heading)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 16px;">
              <p style="margin:0 0 12px;font-size:16px;color:#111827;">Hej ${e(name.trim())},</p>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#374151;">
                ${e(intro)}
              </p>
            </td>
          </tr>${noticeBlock}
          <tr>
            <td style="padding:0 32px 24px;">
              <h2 style="margin:0 0 8px;font-size:16px;color:#111827;">Bokningsdetaljer</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e5e7eb;">${row('Incheckning', `${e(formatDateSv(checkIn))} kl. 12:00`)}${row('Utcheckning', `${e(formatDateSv(checkOut))} kl. 12:00`)}${row('Husnummer', e(house.trim()))}${row('Antal dygn', String(nights))}${row('Att betala', `${total} kr <span style="font-weight:400;color:#6b7280;">(${nights} × ${pricePerDay} kr)</span>`)}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px 24px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#fefce8;border:1px solid #fde68a;border-radius:6px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <h2 style="margin:0 0 8px;font-size:16px;color:#713f12;">Så betalar du</h2>
                    <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#713f12;">
                      Gör en extra inbetalning på <strong>${total} kr</strong> till samma OCR-nummer som du använder för månadsavgiften.
                    </p>
                    <p style="margin:0;font-size:14px;line-height:1.6;color:#713f12;">
                      Märk betalningen med: <strong>${e(paymentReference(house))}</strong>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px 24px;">
              <h2 style="margin:0 0 8px;font-size:16px;color:#111827;">Nyckel</h2>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#374151;">
                Styrelsen lägger nyckeln i din brevlåda före incheckning.
              </p>
            </td>
          </tr>${manageBlock}${notesBlock}
          <tr>
            <td style="padding:24px 32px;border-top:1px solid #e5e7eb;background-color:#f9fafb;">
              <p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:#6b7280;">
                Frågor? Kontakta styrelsen på
                <a href="mailto:${CONTACT_EMAIL}" style="color:#111827;">${CONTACT_EMAIL}</a>.
              </p>
              <p style="margin:0;font-size:13px;color:#6b7280;">Vänliga hälsningar,<br>Styrelsen, ${ASSOCIATION}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function boardSummary(params: {
  name:     string
  email:    string
  house:    string
  checkIn:  string
  checkOut: string
  notes?:   string
}): string[] {
  const { name, email, house, checkIn, checkOut, notes } = params
  const nights      = countNights(checkIn, checkOut)
  const total       = calculatePrice(checkIn, checkOut)
  const pricePerDay = getPricePerDay()
  return [
    `Namn:          ${name}`,
    `E-post:        ${email}`,
    `Husnummer:     ${house}`,
    `Incheckning:   ${formatDateSv(checkIn)} kl. 12:00`,
    `Utcheckning:   ${formatDateSv(checkOut)} kl. 12:00`,
    `Pris:          ${nights} dygn × ${pricePerDay} kr = ${total} kr`,
    `Betalningsref: ${paymentReference(house)}`,
    notes ? `Meddelande:    ${notes}` : '',
  ].filter(Boolean)
}

export async function sendConfirmation(
  params: ConfirmationDetails & { to: string; manageUrl?: string }
): Promise<void> {
  const { to, name, checkIn, checkOut, house, notes, manageUrl } = params
  const from        = process.env.CALENDAR_USER!
  const notifyEmail = process.env.NOTIFY_EMAIL!
  const checkInFmt  = formatDateSv(checkIn)
  const checkOutFmt = formatDateSv(checkOut)

  const notificationBody = [
    'Ny bokning av Kvartersstugan',
    '',
    ...boardSummary({ name, email: to, house, checkIn, checkOut, notes }),
  ].join('\n')

  await Promise.all([
    sendMail({
      from,
      to,
      subject: `Bokningsbekräftelse – Kvartersstugan ${checkInFmt}–${checkOutFmt}`,
      body: buildConfirmationHtml({ name, checkIn, checkOut, house, notes }, { manageUrl }),
      contentType: 'HTML',
    }),
    sendMail({
      from,
      to: notifyEmail,
      subject: `Ny bokning: ${name}, ${checkInFmt}–${checkOutFmt}`,
      body: notificationBody,
      contentType: 'Text',
    }),
  ])
}

export interface ManagedBooking extends ConfirmationDetails {
  email: string
}

export async function sendBookingChanged(params: {
  booking:   ManagedBooking // with the new dates
  previous:  { checkIn: string; checkOut: string }
  manageUrl: string
}): Promise<void> {
  const { booking, previous, manageUrl } = params
  const from        = process.env.CALENDAR_USER!
  const notifyEmail = process.env.NOTIFY_EMAIL!
  const checkInFmt  = formatDateSv(booking.checkIn)
  const checkOutFmt = formatDateSv(booking.checkOut)
  const oldTotal    = calculatePrice(previous.checkIn, previous.checkOut)
  const newTotal    = calculatePrice(booking.checkIn, booking.checkOut)

  const notificationBody = [
    'En bokning av Kvartersstugan har ändrats av hyresgästen',
    '',
    `Tidigare datum: ${formatDateSv(previous.checkIn)}–${formatDateSv(previous.checkOut)} (${oldTotal} kr)`,
    `Nya datum:      ${checkInFmt}–${checkOutFmt} (${newTotal} kr)`,
    newTotal !== oldTotal ? `Prisskillnad:   ${newTotal - oldTotal > 0 ? '+' : ''}${newTotal - oldTotal} kr` : '',
    '',
    ...boardSummary({ ...booking }),
  ].join('\n')

  await Promise.all([
    sendMail({
      from,
      to: booking.email,
      subject: `Ändrad bokning – Kvartersstugan ${checkInFmt}–${checkOutFmt}`,
      body: buildConfirmationHtml(booking, {
        manageUrl,
        heading: 'Din bokning är ändrad',
        intro:   'Vi har uppdaterat din bokning av Kvartersstugan. Här är de nya uppgifterna.',
        notice:  newTotal !== oldTotal
          ? `Priset har ändrats från ${oldTotal} kr till ${newTotal} kr. Har du redan betalat? Kontakta styrelsen om mellanskillnaden.`
          : undefined,
      }),
      contentType: 'HTML',
    }),
    sendMail({
      from,
      to: notifyEmail,
      subject: `Ändrad bokning: ${booking.name}, ${checkInFmt}–${checkOutFmt}`,
      body: notificationBody,
      contentType: 'Text',
    }),
  ])
}

export function buildCancellationHtml(details: ConfirmationDetails): string {
  const e = escapeHtml
  return `<!DOCTYPE html>
<html lang="sv">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Avbokning – Kvartersstugan</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f4f6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:8px;overflow:hidden;">
          <tr>
            <td style="background-color:#111827;padding:24px 32px;">
              <p style="margin:0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#d1d5db;">${ASSOCIATION}</p>
              <h1 style="margin:4px 0 0;font-size:22px;color:#ffffff;">Din bokning är avbokad</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 12px;font-size:16px;color:#111827;">Hej ${e(details.name.trim())},</p>
              <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#374151;">
                Din bokning av Kvartersstugan ${e(formatDateSv(details.checkIn))}–${e(formatDateSv(details.checkOut))} (hus ${e(details.house.trim())}) är nu avbokad.
              </p>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#374151;">
                Har du redan betalat? Kontakta styrelsen på
                <a href="mailto:${CONTACT_EMAIL}" style="color:#111827;">${CONTACT_EMAIL}</a> så ordnar vi återbetalning.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 32px;border-top:1px solid #e5e7eb;background-color:#f9fafb;">
              <p style="margin:0;font-size:13px;color:#6b7280;">Vänliga hälsningar,<br>Styrelsen, ${ASSOCIATION}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export async function sendBookingCancelled(booking: ManagedBooking): Promise<void> {
  const from        = process.env.CALENDAR_USER!
  const notifyEmail = process.env.NOTIFY_EMAIL!
  const checkInFmt  = formatDateSv(booking.checkIn)
  const checkOutFmt = formatDateSv(booking.checkOut)

  const notificationBody = [
    'En bokning av Kvartersstugan har avbokats av hyresgästen',
    '',
    ...boardSummary({ ...booking }),
    '',
    'Kontrollera om betalning redan har gjorts och behöver återbetalas.',
  ].join('\n')

  await Promise.all([
    sendMail({
      from,
      to: booking.email,
      subject: `Avbokning – Kvartersstugan ${checkInFmt}–${checkOutFmt}`,
      body: buildCancellationHtml(booking),
      contentType: 'HTML',
    }),
    sendMail({
      from,
      to: notifyEmail,
      subject: `Avbokning: ${booking.name}, ${checkInFmt}–${checkOutFmt}`,
      body: notificationBody,
      contentType: 'Text',
    }),
  ])
}
