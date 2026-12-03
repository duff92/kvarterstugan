'use client'

type Props = {
  status: 'loading' | 'available' | 'unavailable' | 'error' | 'idle'
}

type StatusConfig = { cls: string; text: string }

const STATUS_CONFIG: Record<Exclude<Props['status'], 'idle'>, StatusConfig> = {
  loading: {
    cls: 'bg-gray-50 border-gray-200 text-gray-600',
    text: 'Kontrollerar tillgänglighet…',
  },
  available: {
    cls: 'bg-green-50 border-green-300 text-green-800',
    text: '✓ Datumen är lediga',
  },
  unavailable: {
    cls: 'bg-red-50 border-red-300 text-red-800',
    text: '✗ Datumen är redan bokade – välj andra datum',
  },
  error: {
    cls: 'bg-red-50 border-red-300 text-red-800',
    text: 'Kunde inte hämta tillgänglighet. Ladda om sidan och försök igen.',
  },
}

export default function AvailabilityBadge({ status }: Props) {
  return (
    <div role="status" aria-live="polite">
      {status !== 'idle' && (
        <p className={`border rounded-md px-3 py-2 text-sm ${STATUS_CONFIG[status].cls}`}>
          {STATUS_CONFIG[status].text}
        </p>
      )}
    </div>
  )
}
