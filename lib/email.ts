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
