import { ClientSecretCredential } from '@azure/identity'
import { Client } from '@microsoft/microsoft-graph-client'
import { TokenCredentialAuthenticationProvider } from '@microsoft/microsoft-graph-client/authProviders/azureTokenCredentials'
import { formatDateSv } from '@/lib/dates'
import { calculatePrice, countNights, getPricePerDay } from "@/lib/pricing";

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
  to: string;
  name: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  house: string;
  notes: string;
}): Promise<void> {
  const { to, name, checkIn, checkOut, house, notes } = params;
  const from = process.env.CALENDAR_USER!;
  const notifyEmail = process.env.NOTIFY_EMAIL!;
  const checkInFmt = formatDateSv(checkIn);
  const checkOutFmt = formatDateSv(checkOut);
  const nights = countNights(checkIn, checkOut);
  const total = calculatePrice(checkIn, checkOut);
  const pricePerDay = getPricePerDay();

  const confirmationBody = [
    `Hej ${name},`,
    "",
    "Din bokning av Bäckvägens samfällighetsförenings Kvartersstuga är bekräftad!",
    "Nyckel lämnas ut i din brevlåda innan din incheckningstid av styrelsen.",
    "",
    `Incheckning:  ${checkInFmt} kl 12:00`,
    `Utcheckning:  ${checkOutFmt} kl 12:00`,
    `Pris:         ${nights} dygn × ${pricePerDay} kr = ${total} kr`,
    notes ? `Meddelande: ${notes}` : "",
    "",
    "Betalning:",
    `Gör en extra inbetalning på samma nummer som månadsavgiften, men märk den med "Hyra kvarterstuga ${house}". ${pricePerDay} kr per dygn.`,
    "",
    "Frågor? Kontakta styrelsen på styrelsen@asabackvag.se",
    "",
    "— Styrelsen Bäckvägens samfällighetsförening",
  ]
    .filter(Boolean)
    .join("\n");

  const notificationBody = [
    "Ny bokning av Bäckvägens samfällighetsförenings Kvartersstuga",
    "",
    `Namn:         ${name}`,
    `E-post:       ${to}`,
    `Husnummer:    ${house}`,
    `Incheckning:  ${checkInFmt} kl 12:00`,
    `Utcheckning:  ${checkOutFmt} kl 12:00`,
    `Pris:         ${nights} dygn × ${pricePerDay} kr = ${total} kr`,
    notes ? `Meddelande:   ${notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  await Promise.all([
    sendMail({
      from,
      to,
      subject: "Bokningsbekräftelse — Kvartersstugan",
      body: confirmationBody,
    }),
    sendMail({
      from,
      to: notifyEmail,
      subject: `Ny bokning: ${name} ${checkInFmt}–${checkOutFmt}`,
      body: notificationBody,
    }),
  ]);
}
