import BookingForm from '@/components/BookingForm'
import { getPricePerDay } from '@/lib/pricing'

const CHAIR_PRICE_PER_DAY = 50

export default function Page() {
  return (
    <>
      <div className="bg-yellow-50 border-b border-yellow-200 px-4 sm:px-6 py-2 text-sm text-yellow-900 flex items-start gap-2">
        <span aria-hidden="true">🕛</span>
        <span>
          Bokning gäller alltid från <strong>kl 12:00</strong> incheckning till <strong>kl 12:00</strong> utcheckning
          (hela dygn). Boka senast dagen före incheckning.
        </span>
      </div>

      <main id="main-content" className="max-w-xl mx-auto px-4 py-8">
        <h1 className="text-xl font-bold text-gray-900">Boka Kvartersstugan</h1>
        <p className="mt-1 mb-6 text-sm text-gray-700">
          Hyra: <strong>{getPricePerDay()} kr/dygn</strong>. Välj datum nedan – kalendern visar vilka dagar som är lediga.
        </p>

        <BookingForm />

        <aside
          aria-labelledby="chairs-heading"
          className="mt-10 rounded-lg border border-gray-300 bg-white p-4 text-sm text-gray-700"
        >
          <h2 id="chairs-heading" className="text-base font-semibold text-gray-900 mb-1">
            Behöver du bara låna stolar?
          </h2>
          <p>
            Det går att hyra enbart stolar för <strong>{CHAIR_PRICE_PER_DAY} kr/dygn</strong>. Stolar bokas inte här –
            mejla styrelsen på{' '}
            <a
              href="mailto:styrelsen@asabackvag.se?subject=Hyra%20stolar"
              className="underline text-gray-900"
            >
              styrelsen@asabackvag.se
            </a>{' '}
            och berätta vilka datum och hur många stolar du behöver.
          </p>
        </aside>
      </main>
    </>
  )
}
