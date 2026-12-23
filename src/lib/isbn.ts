// ISBNs: reading one that's typed or scanned, and comparing the 10 and 13 digit forms.

/** Strip spaces and dashes; returns a valid ISBN-10/13 or null. */
export function normalizeIsbn(raw: string): string | null {
  const isbn = raw.replace(/[\s-]/g, '').toUpperCase()
  return /^\d{9}[\dX]$|^\d{13}$/.test(isbn) ? isbn : null
}

/** The EAN-13 checksum: digits alternate weights 1 and 3. With its check digit, a valid code's total is a multiple of 10. */
const weightedSum = (digits: string) => [...digits].reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0)

/** The 13-digit form of an ISBN, so a book's ISBN-10 and ISBN-13 count as the same book. Mirrors public.isbn13 in SQL. */
export function isbn13(isbn: string): string {
  if (isbn.length !== 10) return isbn
  const digits = `978${isbn.slice(0, 9)}`
  return digits + ((10 - (weightedSum(digits) % 10)) % 10)
}

/**
 * The ISBN-13 in a scanned barcode, or null when the barcode isn't a book's or its check digit is wrong. A book's
 * barcode is an EAN-13 that starts with 978 or 979 (the "Bookland" prefixes), and the number it encodes is the
 * ISBN-13. Anything else (a price add-on, a store sticker) is ignored.
 */
export function isbnFromBarcode(raw: string): string | null {
  const digits = raw.trim()
  return /^97[89]\d{10}$/.test(digits) && weightedSum(digits) % 10 === 0 ? digits : null
}
