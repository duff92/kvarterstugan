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
      <body className="bg-white min-h-screen overflow-x-clip">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-2 focus:left-2 focus:bg-white focus:text-gray-900 focus:px-4 focus:py-2 focus:rounded-md focus:ring-2 focus:ring-gray-800"
        >
          Hoppa till innehåll
        </a>
        <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
          <div className="mx-auto max-w-[1200px] px-[clamp(1rem,5vw,3rem)] min-h-16 flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <Link href="/" className="font-bold text-base tracking-tight text-primary no-underline hover:text-primary-hover min-h-11 inline-flex items-center">
              Bäckvägens samfällighet
            </Link>
            <span className="sm:ml-auto text-sm font-semibold text-primary">Kvartersstugan</span>
          </div>
        </header>
        {children}
      </body>
    </html>
  )
}
