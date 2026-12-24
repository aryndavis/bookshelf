// The numbers on the Stats page, worked out from the books alone, so any visitor can see them. A book missing a
// detail (no page count, no year) is left out of the stats that need it, and the page says how many were.
import { daysBetween } from './dates'
import { DEFAULT_ICON, iconFor } from './genreIcons'
import { COVER_COLORS, READING_STATUSES, type Book, type CoverColor, type ReadingStatus } from './types'

/** About how thick one page is, cover included: a 300-page book stands about 3 cm tall. */
export const MM_PER_PAGE = 0.1

/** Real things to measure the stack against, shortest first. */
export const LANDMARKS = [
  { name: 'a coffee mug', meters: 0.1 },
  { name: 'a bowling pin', meters: 0.381 },
  { name: 'a kitchen counter', meters: 0.91 },
  { name: 'a doorway', meters: 2.03 },
  { name: 'a basketball hoop', meters: 3.05 },
  { name: 'a giraffe', meters: 5.5 },
  { name: 'the Statue of Liberty', meters: 93 },
  { name: 'the Eiffel Tower', meters: 330 },
] as const

export interface PageStack {
  pages: number
  /** Books with a page count, which are the ones in the stack. */
  counted: number
  /** Books without one. */
  missing: number
  meters: number
  /** "taller than a doorway", or "shorter than a coffee mug". */
  comparison: string
}

/** Every page in the library, stacked up and measured against something real. */
export function pageStack(books: readonly Book[]): PageStack {
  const withPages = books.filter((b) => b.pages !== null && b.pages > 0)
  const pages = withPages.reduce((sum, b) => sum + (b.pages ?? 0), 0)
  const meters = (pages * MM_PER_PAGE) / 1000
  const passed = LANDMARKS.filter((landmark) => meters >= landmark.meters).at(-1)
  return {
    pages,
    counted: withPages.length,
    missing: books.length - withPages.length,
    meters,
    comparison: passed ? `taller than ${passed.name}` : `shorter than ${LANDMARKS[0].name}`,
  }
}

/** A height in meters as feet and inches: "8 inches", "1 foot 9 inches", "3 feet", or "1,083 feet" past 100 feet. */
export function formatHeight(meters: number): string {
  const totalInches = Math.round(meters / 0.0254)
  const feet = Math.floor(totalInches / 12)
  const inches = totalInches % 12
  const unit = (count: number, one: string, many: string) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`
  if (feet === 0) return unit(totalInches, 'inch', 'inches')
  if (feet >= 100 || inches === 0) return unit(Math.round(totalInches / 12), 'foot', 'feet')
  return `${unit(feet, 'foot', 'feet')} ${unit(inches, 'inch', 'inches')}`
}

/** The row for books with no genre at all, which a librarian can fill in. */
export const NO_GENRE = 'No genre yet'

/**
 * How many books are in each genre, grouped the way the Genre key groups them, biggest first. Books with no genre get
 * their own row rather than joining "Fiction and anything else", which is for genres that aren't on the list.
 */
export function genreBreakdown(books: readonly Book[]): { genre: string; count: number; other: boolean }[] {
  const counts = new Map<string, number>()
  for (const book of books) {
    const genre = book.genre.trim() ? iconFor(book.genre) : NO_GENRE
    counts.set(genre, (counts.get(genre) ?? 0) + 1)
  }
  return [...counts]
    .map(([genre, count]) => ({ genre, count, other: genre === DEFAULT_ICON }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre))
}

export interface Extremes {
  longest: Book | null
  shortest: Book | null
  oldest: Book | null
  newest: Book | null
}

/** The first book with the most (or least) of something, skipping books that don't have it. */
function most(books: readonly Book[], value: (book: Book) => number | null, sign: 1 | -1): Book | null {
  let best: Book | null = null
  for (const book of books) {
    const v = value(book)
    if (v === null || v <= 0) continue
    if (best === null || sign * (v - (value(best) ?? 0)) > 0) best = book
  }
  return best
}

/** The longest and shortest books by pages, and the oldest and newest by publication year. */
export function extremes(books: readonly Book[]): Extremes {
  return {
    longest: most(books, (b) => b.pages, 1),
    shortest: most(books, (b) => b.pages, -1),
    oldest: most(books, (b) => b.year, -1),
    newest: most(books, (b) => b.year, 1),
  }
}

/** How many books are To be read, Reading and Read, and how many have no status yet (added before statuses existed). */
export function readingSplit(books: readonly Book[]): Record<ReadingStatus | 'unset', number> {
  const split = Object.fromEntries([...READING_STATUSES, 'unset'].map((status) => [status, 0])) as Record<ReadingStatus | 'unset', number>
  for (const book of books) split[book.readingStatus ?? 'unset']++
  return split
}

/** What a book is missing, in words: "genre and page count". */
export function missingDetails(book: Pick<Book, 'genre' | 'year' | 'pages'>): string {
  const missing = [!book.genre.trim() && 'genre', book.year === null && 'year', book.pages === null && 'page count'].filter(Boolean) as string[]
  return missing.length < 3 ? missing.join(' and ') : `${missing.slice(0, -1).join(', ')}, and ${missing.at(-1)}`
}

export interface TopAuthors {
  /** The authors with the most books, tied ones included, in alphabetical order. Empty if no author has two. */
  names: string[]
  /** How many books each of them has. */
  count: number
  /** The first top author's books, for their covers. */
  books: Book[]
  /** Books with an author, which are the ones counted. */
  counted: number
}

/** Co-authors each get the book: "Neil Gaiman & Terry Pratchett" counts for both. */
const authorsOf = (book: Book) => [...new Set(book.author.split(/\s*&\s*|\s+and\s+/i).map((a) => a.trim().replace(/\s+/g, ' ')).filter(Boolean))]

/** The author with the most books in the library, or everyone tied for most. Names match ignoring case. */
export function topAuthors(books: readonly Book[]): TopAuthors {
  const byAuthor = new Map<string, { name: string; books: Book[] }>()
  let counted = 0
  for (const book of books) {
    const authors = authorsOf(book)
    if (authors.length) counted++
    for (const name of new Map(authors.map((a) => [a.toLowerCase(), a])).values()) {
      const entry = byAuthor.get(name.toLowerCase()) ?? { name, books: [] }
      if (!entry.books.includes(book)) entry.books.push(book)
      byAuthor.set(name.toLowerCase(), entry)
    }
  }
  const count = Math.max(0, ...[...byAuthor.values()].map((a) => a.books.length))
  if (count < 2) return { names: [], count, books: [], counted }
  const top = [...byAuthor.values()].filter((a) => a.books.length === count).sort((a, b) => a.name.localeCompare(b.name))
  return { names: top.map((a) => a.name), count, books: top[0].books, counted }
}

/** Books published before this year share one row, so a few old classics don't add a row per decade. */
export const OLD_BOOKS_BEFORE = 1900

export interface Decades {
  /** Oldest first: "Before 1900", then "1900s" and so on, only decades that have books. */
  rows: { label: string; count: number }[]
  /** The decade with the most books (the newest of any tie), or null with no years. */
  busiest: string | null
  /** Books with a publication year, which are the ones counted. */
  counted: number
}

/** How many books were published in each decade. */
export function decades(books: readonly Book[]): Decades {
  const counts = new Map<number, number>()
  for (const book of books) {
    if (book.year === null || book.year <= 0) continue
    const decade = book.year < OLD_BOOKS_BEFORE ? 0 : Math.floor(book.year / 10) * 10
    counts.set(decade, (counts.get(decade) ?? 0) + 1)
  }
  const rows = [...counts]
    .sort((a, b) => a[0] - b[0])
    .map(([decade, count]) => ({ label: decade === 0 ? `Before ${OLD_BOOKS_BEFORE}` : `${decade}s`, count }))
  const busiest = rows.reduce<(typeof rows)[number] | null>((best, row) => (best === null || row.count >= best.count ? row : best), null)
  return { rows, busiest: busiest?.label ?? null, counted: rows.reduce((sum, row) => sum + row.count, 0) }
}

/** About how long a page takes to read: a typical 300-page novel is about 7 1/2 hours. */
export const MINUTES_PER_PAGE = 1.5

export interface ToReadPile {
  /** Books marked To be read. */
  books: number
  /** Pages in the ones with a page count. */
  pages: number
  /** To-read books with a page count, which are the ones in the pages and hours. */
  counted: number
  hours: number
  meters: number
}

/** The To be read pile: how many pages are waiting, how long they'd take to read, and how tall they'd stand. */
export function toReadPile(books: readonly Book[]): ToReadPile {
  const pile = books.filter((b) => b.readingStatus === 'to-read')
  const stack = pageStack(pile)
  return { books: pile.length, pages: stack.pages, counted: stack.counted, hours: (stack.pages * MINUTES_PER_PAGE) / 60, meters: stack.meters }
}

export interface ReadingPace {
  /** Average days from starting a book to finishing it, counting both days: a book started and finished the same day took 1. */
  averageDays: number
  /** The quickest read, in days. */
  fastestDays: number
  /** Books with both dates, finished on or after they were started: the ones counted. */
  counted: number
}

/** How long books take to read, from the ones with a start and a finish date. Null when none have both. */
export function readingPace(books: readonly Book[]): ReadingPace | null {
  const days = books
    .filter((b) => b.startedOn && b.finishedOn && b.finishedOn >= b.startedOn)
    .map((b) => daysBetween(b.startedOn as string, b.finishedOn as string) + 1)
  if (days.length === 0) return null
  return { averageDays: days.reduce((a, b) => a + b, 0) / days.length, fastestDays: Math.min(...days), counted: days.length }
}

/** How many books wear each cover color, most first (ties in the color picker's order), leaving out unused colors. */
export function coverColors(books: readonly Book[]): { color: CoverColor; count: number }[] {
  return COVER_COLORS.map((color) => ({ color, count: books.filter((b) => b.coverColor === color).length }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
}
