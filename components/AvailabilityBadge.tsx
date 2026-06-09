interface Props {
  status: 'loading' | 'available' | 'unavailable' | 'idle'
}

export default function AvailabilityBadge({ status }: Props) {
  if (status === 'idle') return null

  const config = {
    loading: {
      cls: 'bg-gray-50 border-gray-200 text-gray-500',
      text: 'Kontrollerar tillgänglighet…',
    },
    available: {
      cls: 'bg-green-50 border-green-300 text-green-800',
      text: '✓ Tillgängligt',
    },
    unavailable: {
      cls: 'bg-red-50 border-red-300 text-red-800',
      text: '✗ Upptaget — välj andra datum',
    },
  }[status]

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
