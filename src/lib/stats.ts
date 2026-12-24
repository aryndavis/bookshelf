// The numbers on the Stats page, worked out from the books alone, so any visitor can see them. A book missing a
// detail (no page count, no year) is left out of the stats that need it, and the page says how many were.
import { DEFAULT_ICON, iconFor } from './genreIcons'
import { READING_STATUSES, type Book, type ReadingStatus } from './types'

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
