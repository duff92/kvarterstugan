import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Kvartersstugan — Boka din vistelse',
  description: 'Boka Kvartersstugan på Åsabackvägen',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv">
      <body className="bg-gray-50 min-h-screen">{children}</body>
    </html>
  )
}
