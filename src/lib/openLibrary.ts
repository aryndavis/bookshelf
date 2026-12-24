// Looking books up on Open Library (openlibrary.org), and filling in a book's blanks from what it finds.
import { genreFrom } from './genres'

export interface LookupResult {
  title: string
  author: string
  /** One plain genre picked from Open Library's subjects, or '' if none fits. */
  genre: string
  year: number | null
  pages: number | null
}

// Letters and digits only, without accents: "Les Misérables!" → "les miserables".
export const simplify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // accents: "Misérables" → "miserables"
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** The title before any subtitle: "The Dark Net: Inside the Digital Underworld" → "The Dark Net". */
export const mainTitle = (title: string) => title.split(':')[0].trim()

// "The Hobbit" and "Hobbit" are the same book; so are "A Little Life" and "Little Life".
const withoutArticle = (title: string) => simplify(title).replace(/^(the|a|an) /, '')

/**
 * Whether two titles name the same book. A subtitle on just one side is ignored ("The Hobbit" matches "The Hobbit:
 * or, There and Back Again"), and so is a leading "The", "A" or "An", but two different subtitles don't match, and
 * "Survivor Song" isn't "Survivor".
 */
export function sameTitle(a: string, b: string) {
  const [mainA, ...restA] = a.split(':')
  const [mainB, ...restB] = b.split(':')
  if (!withoutArticle(mainA) || withoutArticle(mainA) !== withoutArticle(mainB)) return false
  return restA.length === 0 || restB.length === 0 || simplify(restA.join(':')) === simplify(restB.join(':'))
}

const NO_ANSWER = 'Open Library didn’t answer. Try again in a moment.'

/**
 * Look up a book on Open Library (openlibrary.org) by ISBN, or else by title (and author, if known).
 * A title search only counts if the title really matches, so a near miss doesn't fill in the wrong book.
 * Returns null if nothing is found.
 */
export async function lookupBook(query: { isbn: string } | { title: string; author: string }, signal?: AbortSignal): Promise<LookupResult | null> {
  const url = new URL('https://openlibrary.org/search.json')
  if ('isbn' in query) url.searchParams.set('isbn', query.isbn)
  else {
    // Searched by the main title (a subtitle Open Library doesn't list finds nothing); the result is checked whole.
    url.searchParams.set('title', mainTitle(query.title))
    if (query.author) url.searchParams.set('author', query.author)
  }
  url.searchParams.set('fields', 'title,author_name,first_publish_year,number_of_pages_median,subject')
  // A title search looks past the first result: "Star Wars" finds the whole series, and the book may be third.
  url.searchParams.set('limit', 'isbn' in query ? '1' : '5')
  const response = await fetch(url, { headers: { Accept: 'application/json' }, referrerPolicy: 'no-referrer', signal })
  if (!response.ok) throw new Error(NO_ANSWER)
  const json = (await response.json()) as {
    docs?: { title?: unknown; author_name?: unknown; first_publish_year?: unknown; number_of_pages_median?: unknown; subject?: unknown }[]
  }
  const docs = Array.isArray(json.docs) ? json.docs : []
  const doc = 'title' in query ? docs.find((d) => typeof d.title === 'string' && sameTitle(query.title, d.title)) : docs[0]
  if (!doc || typeof doc.title !== 'string') return null
  return {
    title: doc.title.slice(0, 300),
    author: Array.isArray(doc.author_name) ? doc.author_name.filter((a) => typeof a === 'string').join(' & ').slice(0, 300) : '',
    genre: genreFrom(Array.isArray(doc.subject) ? doc.subject.filter((s): s is string => typeof s === 'string') : []).slice(0, 80),
    // The same ranges a typed year or page count must fit (and the database checks), so a junk value is dropped, not saved.
    year: wholeNumberIn(doc.first_publish_year, 0, 3000),
    pages: wholeNumberIn(doc.number_of_pages_median, 1, 100000),
  }
}

export const wholeNumberIn = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null

/** How long Look up waits. Open Library can stall, and the button stays disabled until there's an answer. */
const LOOKUP_TIMEOUT_MS = 10_000

/** Look up a book on Open Library by ISBN. Returns null if nothing is found. */
export async function lookupIsbn(isbn: string): Promise<LookupResult | null> {
  try {
    return await lookupBook({ isbn }, AbortSignal.timeout(LOOKUP_TIMEOUT_MS))
  } catch (e) {
    throw (e as Error).name === 'TimeoutError' ? new Error(NO_ANSWER) : e
  }
}

/** Fills in a book's blank genre, year and pages from a lookup, keeping anything already there. */
export function fillBlanks<T extends { genre: string; year: number | null; pages: number | null }>(book: T, found: LookupResult | null): T {
  if (!found) return book
  return { ...book, genre: book.genre.trim() || found.genre, year: book.year ?? found.year, pages: book.pages ?? found.pages }
}

/** True when a lookup could add something: a blank genre, year or pages, and an ISBN or title to search with. */
export const hasBlanks = (book: { genre: string; year: number | null; pages: number | null }) => !book.genre.trim() || book.year === null || book.pages === null

/**
 * Looks a book up by its ISBN, and by title and author if there's no ISBN or Open Library doesn't know it.
 * An ISBN match must have the same title too, so a mistyped ISBN can't fill in some other book's details.
 */
export async function lookupDetails(book: { isbn: string | null; title: string; author: string }, signal?: AbortSignal) {
  const byIsbn = book.isbn ? await lookupBook({ isbn: book.isbn }, signal) : null
  return byIsbn && sameTitle(book.title, byIsbn.title) ? byIsbn : lookupBook({ title: book.title, author: book.author }, signal)
}

/**
 * A genre from the subjects of every edition of a book with the same title. Open Library often lists subjects on
 * one edition and none on another (yours), so this looks past the first result.
 */
export async function editionsGenre(book: { title: string; author: string }, signal?: AbortSignal) {
  const url = new URL('https://openlibrary.org/search.json')
  url.searchParams.set('title', mainTitle(book.title))
  if (book.author) url.searchParams.set('author', book.author.split(/&| and /)[0].trim())
  url.searchParams.set('fields', 'title,subject')
  url.searchParams.set('limit', '5')
  const response = await fetch(url, { headers: { Accept: 'application/json' }, referrerPolicy: 'no-referrer', signal })
  if (!response.ok) throw new Error(NO_ANSWER)
  const json = (await response.json()) as { docs?: { title?: unknown; subject?: unknown }[] }
  const subjects = (Array.isArray(json.docs) ? json.docs : [])
    .filter((doc) => typeof doc.title === 'string' && sameTitle(book.title, doc.title))
    .flatMap((doc) => (Array.isArray(doc.subject) ? doc.subject.filter((s): s is string => typeof s === 'string') : []))
  return genreFrom(subjects).slice(0, 80)
}
