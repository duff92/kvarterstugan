import { ClientSecretCredential } from '@azure/identity'
import { Client } from '@microsoft/microsoft-graph-client'
import { TokenCredentialAuthenticationProvider } from '@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials'
import { formatDateSv } from '@/lib/dates'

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
  from:    string
  to:      string
  subject: string
  body:    string
}): Promise<void> {
  const client = getClient()
  await client.api(`/users/${params.from}/sendMail`).post({
    message: {
      subject: params.subject,
      body: { contentType: 'Text', content: params.body },
      toRecipients: [{ emailAddress: { address: params.to } }],
    },
    saveToSentItems: false,
  })
}

export async function sendConfirmation(params: {
  to:       string
  name:     string
  checkIn:  string // YYYY-MM-DD
  checkOut: string // YYYY-MM-DD
  notes:    string
}): Promise<void> {
  const { to, name, checkIn, checkOut, notes } = params
  const from         = process.env.CALENDAR_USER!
  const notifyEmail  = process.env.NOTIFY_EMAIL!
  const checkInFmt   = formatDateSv(checkIn)
  const checkOutFmt  = formatDateSv(checkOut)

  const confirmationBody = [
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
  ].filter(Boolean).join('\n')

  const notificationBody = [
    'Ny bokning av Kvartersstugan',
    '',
    `Namn:         ${name}`,
    `E-post:       ${to}`,
    `Incheckning:  ${checkInFmt} kl 12:00`,
    `Utcheckning:  ${checkOutFmt} kl 12:00`,
    notes ? `Meddelande:   ${notes}` : '',
  ].filter(Boolean).join('\n')

  await Promise.all([
    sendMail({
      from,
      to,
      subject: 'Bokningsbekräftelse — Kvartersstugan',
      body:    confirmationBody,
    }),
    sendMail({
      from,
      to:      notifyEmail,
      subject: `Ny bokning: ${name} ${checkInFmt}–${checkOutFmt}`,
      body:    notificationBody,
    }),
  ])
}
