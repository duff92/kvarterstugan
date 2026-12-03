'use client'

type Props = {
  status: 'loading' | 'available' | 'unavailable' | 'idle'
}

type StatusConfig = { cls: string; text: string }

const STATUS_CONFIG: Record<'loading' | 'available' | 'unavailable', StatusConfig> = {
  loading: {
    cls: 'bg-gray-50 border-gray-200 text-gray-500',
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
}

export default function AvailabilityBadge({ status }: Props) {
  if (status === 'idle') return null

  const config = STATUS_CONFIG[status]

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
