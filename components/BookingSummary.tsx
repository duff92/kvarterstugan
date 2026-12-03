import { formatDateLongSv } from '@/lib/dates'
import { calculatePrice, countNights, getPricePerDay, paymentReference } from '@/lib/pricing'

type Props = {
  checkIn:  string
  checkOut: string
  house:    string
  notes:    string
}

export default function BookingSummary({ checkIn, checkOut, house, notes }: Props) {
  const nights = countNights(checkIn, checkOut)
  const total  = calculatePrice(checkIn, checkOut)

  const rows: Array<[string, React.ReactNode]> = [
    ['Incheckning', <>{formatDateLongSv(checkIn)} kl. 12:00</>],
    ['Utcheckning', <>{formatDateLongSv(checkOut)} kl. 12:00</>],
    ['Husnummer',   house],
    ['Antal dygn',  nights],
    ['Att betala',  <>{total} kr <span className="font-normal text-gray-600">({nights} × {getPricePerDay()} kr)</span></>],
  ]

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="details-heading">
        <h2 id="details-heading" className="text-base font-semibold text-gray-900 mb-2">Bokningsdetaljer</h2>
        <dl className="border-t border-gray-200">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap gap-x-4 py-2 border-b border-gray-200 text-sm">
              <dt className="w-32 shrink-0 text-gray-600">{label}</dt>
              <dd className="min-w-0 font-semibold text-gray-900 first-letter:uppercase">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="payment-heading" className="rounded-md border border-yellow-300 bg-yellow-50 px-4 py-3 text-sm text-yellow-900">
        <h2 id="payment-heading" className="text-base font-semibold mb-1">Så betalar du</h2>
        <p>
          Gör en extra inbetalning på <strong>{calculatePrice(checkIn, checkOut)} kr</strong> till samma
          OCR-nummer som du använder för månadsavgiften.
        </p>
        <p className="mt-1">
          Märk betalningen med: <strong className="break-words">{paymentReference(house)}</strong>
        </p>
      </section>

      <section aria-labelledby="key-heading">
        <h2 id="key-heading" className="text-base font-semibold text-gray-900 mb-1">Nyckel</h2>
        <p className="text-sm text-gray-700">Styrelsen lägger nyckeln i din brevlåda före incheckning.</p>
      </section>

      {notes.trim() && (
        <section aria-labelledby="notes-heading">
          <h2 id="notes-heading" className="text-base font-semibold text-gray-900 mb-1">Ditt meddelande</h2>
          <p className="text-sm text-gray-700 whitespace-pre-line break-words">{notes.trim()}</p>
        </section>
      )}
    </div>
  )
}
