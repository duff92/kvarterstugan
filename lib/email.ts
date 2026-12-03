import { ClientSecretCredential } from '@azure/identity'
import { Client } from '@microsoft/microsoft-graph-client'
import { TokenCredentialAuthenticationProvider } from '@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials'
import { formatDateSv } from '@/lib/dates'
import { calculatePrice, countNights, getPricePerDay } from '@/lib/pricing'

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

export function paymentReference(house: string): string {
  return `Hyra kvartersstuga ${house.trim()}`
}

export function buildConfirmationHtml(details: ConfirmationDetails): string {
  const { name, checkIn, checkOut, house, notes } = details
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
              <h1 style="margin:4px 0 0;font-size:22px;color:#ffffff;">Din bokning är bekräftad</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 16px;">
              <p style="margin:0 0 12px;font-size:16px;color:#111827;">Hej ${e(name.trim())},</p>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#374151;">
                Tack för din bokning av Kvartersstugan! Här är en sammanfattning av din vistelse.
              </p>
            </td>
          </tr>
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
          </tr>${notesBlock}
          <tr>
            <td style="padding:24px 32px;border-top:1px solid #e5e7eb;background-color:#f9fafb;">
              <p style="margin:0 0 4px;font-size:13px;line-height:1.6;color:#6b7280;">
                Frågor eller behöver du ändra bokningen? Kontakta styrelsen på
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

export async function sendConfirmation(params: ConfirmationDetails & { to: string }): Promise<void> {
  const { to, name, checkIn, checkOut, house, notes } = params
  const from        = process.env.CALENDAR_USER!
  const notifyEmail = process.env.NOTIFY_EMAIL!
  const checkInFmt  = formatDateSv(checkIn)
  const checkOutFmt = formatDateSv(checkOut)
  const nights      = countNights(checkIn, checkOut)
  const total       = calculatePrice(checkIn, checkOut)
  const pricePerDay = getPricePerDay()

  const notificationBody = [
    'Ny bokning av Kvartersstugan',
    '',
    `Namn:          ${name}`,
    `E-post:        ${to}`,
    `Husnummer:     ${house}`,
    `Incheckning:   ${checkInFmt} kl. 12:00`,
    `Utcheckning:   ${checkOutFmt} kl. 12:00`,
    `Pris:          ${nights} dygn × ${pricePerDay} kr = ${total} kr`,
    `Betalningsref: ${paymentReference(house)}`,
    notes ? `Meddelande:    ${notes}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  await Promise.all([
    sendMail({
      from,
      to,
      subject: `Bokningsbekräftelse – Kvartersstugan ${checkInFmt}–${checkOutFmt}`,
      body: buildConfirmationHtml({ name, checkIn, checkOut, house, notes }),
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
