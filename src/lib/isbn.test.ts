import { describe, expect, it } from 'vitest'
import { isbn13, isbnFromBarcode, normalizeIsbn } from './isbn'

describe('normalizeIsbn', () => {
  it('accepts ISBN-10 and ISBN-13 with spaces or dashes', () => {
    expect(normalizeIsbn('978-0-14-241037-0')).toBe('9780142410370')
    expect(normalizeIsbn(' 0 14 241037 x ')).toBe('014241037X')
  })

  it('rejects anything else', () => {
    expect(normalizeIsbn('12345')).toBeNull()
    expect(normalizeIsbn('97801424103701')).toBeNull()
    expect(normalizeIsbn('abc0142410370')).toBeNull()
  })
})

describe('isbn13', () => {
  it('turns an ISBN-10 into its ISBN-13, check digit included', () => {
    expect(isbn13('0142410373')).toBe('9780142410370')
    expect(isbn13('080442957X')).toBe('9780804429573')
    expect(isbn13('9780142410370')).toBe('9780142410370')
  })
})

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
    expect(isbnFromBarcode('97801414395180')).toBeNull() // too long
    expect(isbnFromBarcode('19780141439518')).toBeNull()
    expect(isbnFromBarcode('')).toBeNull()
  })
})
