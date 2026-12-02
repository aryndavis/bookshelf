import { describe, expect, it } from 'vitest'
import { isbnFromBarcode } from './barcode'

describe('isbnFromBarcode', () => {
  it('reads a book barcode as its ISBN-13', () => {
    expect(isbnFromBarcode('9780141439518')).toBe('9780141439518')
    expect(isbnFromBarcode('9798886450125')).toBe('9798886450125')
    expect(isbnFromBarcode(' 9780141439518 ')).toBe('9780141439518')
  })

  it('refuses a misread (wrong check digit)', () => {
    expect(isbnFromBarcode('9780141439519')).toBeNull()
  })

  it('ignores barcodes that are not books', () => {
    expect(isbnFromBarcode('5012345678900')).toBeNull() // a grocery EAN-13
    expect(isbnFromBarcode('51299')).toBeNull() // a price add-on
    expect(isbnFromBarcode('978014143951')).toBeNull() // too short
    expect(isbnFromBarcode('')).toBeNull()
  })
})
