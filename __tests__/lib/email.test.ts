import { describe, it, expect } from 'vitest'
import { buildConfirmationHtml } from '@/lib/email'

const base = { name: 'Anna', checkIn: '2026-06-20', checkOut: '2026-06-24', house: '75B', notes: '' }

describe('buildConfirmationHtml', () => {
  it('includes price, OCR-nummer payment instructions and reference', () => {
    const html = buildConfirmationHtml(base)
    expect(html).toContain('OCR-nummer')
    expect(html).toContain('600 kr')
    expect(html).toContain('Hyra kvartersstuga 75B')
    expect(html).not.toContain('Ditt meddelande')
  })

  it('includes the personal manage link when given', () => {
    const html = buildConfirmationHtml(base, { manageUrl: 'https://example.com/bokning/abc' })
    expect(html).toContain('href="https://example.com/bokning/abc"')
    expect(html).toContain('Hantera din bokning')
    expect(buildConfirmationHtml(base)).not.toContain('Hantera din bokning')
  })

  it('escapes user-provided content', () => {
    const html = buildConfirmationHtml({ ...base, name: '<b>Eve</b>', notes: '<script>x</script>' })
    expect(html).toContain('&lt;b&gt;Eve&lt;/b&gt;')
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;')
    expect(html).not.toContain('<script>')
  })
})
