import type { Book, BookInput } from './types'

/** A book's editable fields, for saving it back with a change. */
export const toBookInput = ({ id: _id, createdAt: _createdAt, ...input }: Book): BookInput => input

/** A random item, for surprise cover colors and patterns. */
export const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

/**
 * The New Arrivals shelf: books acquired on or after `since`, newest first, up to `max`.
 * Empty when every book would qualify (say, a whole collection cataloged at once), since the shelf would just repeat the catalog.
 */
export function newArrivals(books: readonly Book[], since: string, max = 8): Book[] {
  const recent = books.filter((b) => b.acquiredOn >= since)
  if (recent.length === books.length) return []
  return recent.sort((a, b) => b.acquiredOn.localeCompare(a.acquiredOn) || b.createdAt.localeCompare(a.createdAt)).slice(0, max)
}

/** Shown when a book would be added (or edited into) a second time. */
export const DUPLICATE_BOOK = 'That book is already in the library.'

/** The 13-digit form of an ISBN, so a book's ISBN-10 and ISBN-13 count as the same book. Mirrors public.isbn13 in SQL. */
export function isbn13(isbn: string): string {
  if (isbn.length !== 10) return isbn
  const digits = `978${isbn.slice(0, 9)}`
  const sum = [...digits].reduce((total, d, i) => total + Number(d) * (i % 2 ? 3 : 1), 0)
  return digits + ((10 - (sum % 10)) % 10)
}

/** A title or author for comparing, with case, spaces and punctuation ignored. Mirrors the SQL unique index. */
export const matchKey = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/**
 * The book already in the library that `input` would duplicate: the same ISBN (in either form), or the same title
 * and author. `ignoreId` is the book being edited, which can't duplicate itself.
 */
export function findDuplicate(books: readonly Book[], input: Pick<BookInput, 'title' | 'author' | 'isbn'>, ignoreId?: string): Book | undefined {
  const isbn = input.isbn && isbn13(input.isbn)
  const title = matchKey(input.title)
  const author = matchKey(input.author)
  return books.find(
    (b) => b.id !== ignoreId && ((isbn && b.isbn && isbn13(b.isbn) === isbn) || (matchKey(b.title) === title && matchKey(b.author) === author)),
  )
}
