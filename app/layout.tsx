import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'

export const metadata: Metadata = {
  title: 'Kvartersstugan — Boka din vistelse',
  description: 'Boka Kvartersstugan på Åsabackvägen',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv">
      <body className="bg-gray-50 min-h-screen overflow-x-clip">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 focus:bg-white focus:text-gray-900 focus:px-4 focus:py-2 focus:rounded-md focus:ring-2 focus:ring-gray-800"
        >
          Hoppa till innehåll
        </a>
        <header className="bg-gray-900 text-white px-4 sm:px-6 py-4 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <span className="text-2xl" aria-hidden="true">🏠</span>
            <span className="font-bold text-lg">Kvartersstugan</span>
          </Link>
          <span className="sm:ml-auto text-sm text-gray-300 min-w-0">Bäckvägens samfällighetsförening</span>
        </header>
        {children}
      </body>
    </html>
  )
}
