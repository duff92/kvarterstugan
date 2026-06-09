import { NextRequest, NextResponse } from 'next/server'
import { getBookedRanges } from '@/lib/graph'

export async function GET(req: NextRequest) {
  const year  = Number(req.nextUrl.searchParams.get('year'))
  const month = Number(req.nextUrl.searchParams.get('month'))

  if (!year || !month || month < 1 || month > 12) {
    return NextResponse.json({ error: 'Ogiltiga parametrar' }, { status: 400 })
  }

  try {
    const ranges = await getBookedRanges(year, month)
    return NextResponse.json(ranges)
  } catch {
    return NextResponse.json({ error: 'Kunde inte hämta tillgänglighet. Försök igen.' }, { status: 502 })
  }
}
