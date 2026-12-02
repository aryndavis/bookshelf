// Reading a book's ISBN from its barcode. A book's barcode is an EAN-13 that starts with 978 or 979 (the "Bookland"
// prefixes), and the number it encodes is the ISBN-13. Anything else (a price add-on, a store sticker) is ignored.

/** The ISBN-13 in a scanned barcode, or null when the barcode isn't a book's or its check digit is wrong. */
export function isbnFromBarcode(raw: string): string | null {
  const digits = raw.trim()
  if (!/^97[89]\d{10}$/.test(digits)) return null
  // EAN-13 check digit: digits alternate weights 1 and 3, and the total must be a multiple of 10.
  const total = [...digits].reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0)
  return total % 10 === 0 ? digits : null
}
