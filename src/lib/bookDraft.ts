// A book while it's being typed into the add/edit form, and turning it into a book to save.
import { pick } from './books'
import { today } from './dates'
import { normalizeIsbn } from './isbn'
import { findDetails } from './lookup'
import { fillBlanks, hasBlanks, type LookupResult } from './openLibrary'
import { COVER_COLORS, COVER_PATTERNS, type BookInput } from './types'

/** A new book's starting values: a random cover, "to read", added today. */
export const blank = (): BookInput => ({
  title: '',
  author: '',
  isbn: null,
  genre: '',
  year: null,
  pages: null,
  coverColor: pick(COVER_COLORS),
  coverPattern: pick(COVER_PATTERNS),
  readingStatus: 'to-read',
  startedOn: null,
  finishedOn: null,
  notes: '',
  acquiredOn: today(),
})

// Form fields are strings while editing; they become numbers/nulls on save.
export type Draft = Omit<BookInput, 'isbn' | 'year' | 'pages' | 'startedOn' | 'finishedOn'> & {
  isbn: string
  year: string
  pages: string
  /** '' when not set. */
  startedOn: string
  finishedOn: string
}

export const toDraft = (b: BookInput): Draft => ({
  title: b.title,
  author: b.author,
  genre: b.genre,
  coverColor: b.coverColor,
  coverPattern: b.coverPattern,
  readingStatus: b.readingStatus,
  notes: b.notes,
  acquiredOn: b.acquiredOn,
  isbn: b.isbn ?? '',
  year: b.year?.toString() ?? '',
  pages: b.pages?.toString() ?? '',
  startedOn: b.startedOn ?? '',
  finishedOn: b.finishedOn ?? '',
})

/** Checks a draft and turns it into a book to save, or returns what to fix. */
export function parseDraft(d: Draft): BookInput | string {
  if (!d.title.trim()) return 'Every book needs a title.'
  const isbn = d.isbn.trim() ? normalizeIsbn(d.isbn) : null
  if (d.isbn.trim() && !isbn) return 'That ISBN doesn’t look right. It should be 10 or 13 digits.'
  const year = d.year.trim() ? Number(d.year) : null
  if (year !== null && !(Number.isInteger(year) && year >= 0 && year <= 3000)) return 'Year should be a number like 1998.'
  const pages = d.pages.trim() ? Number(d.pages) : null
  if (pages !== null && !(Number.isInteger(pages) && pages > 0 && pages <= 100000)) return 'Pages should be a whole number.'
  // The form is noValidate, so the date input's max isn't enforced by the browser.
  if (!d.acquiredOn) return 'When did it join the library?'
  if (d.acquiredOn > today()) return 'The date it joined the library can’t be in the future.'
  const startedOn = d.startedOn || null
  const finishedOn = d.finishedOn || null
  if ((startedOn && startedOn > today()) || (finishedOn && finishedOn > today())) return 'Reading dates can’t be in the future.'
  if (startedOn && finishedOn && finishedOn < startedOn) return 'The finish date can’t be before the start date.'
  return { ...d, title: d.title.trim(), author: d.author.trim(), genre: d.genre.trim(), notes: d.notes.trim(), isbn, year, pages, startedOn, finishedOn }
}

/**
 * Fills in a new book's blank genre, year or pages from Open Library and Google Books, starting from the Look up
 * just done for this ISBN if there was one. Saving never waits long or fails because of it.
 */
export async function withDetails(input: BookInput, lookedUp: { isbn: string; found: LookupResult } | null): Promise<BookInput> {
  const known = lookedUp && lookedUp.isbn === input.isbn ? lookedUp.found : undefined
  const start = fillBlanks(input, known ?? null)
  if (!hasBlanks(start)) return start
  try {
    return fillBlanks(start, await findDetails(start, AbortSignal.timeout(6000), known))
  } catch {
    return start
  }
}

/**
 * Puts an Open Library match into the draft. The title and author are replaced unless they were changed while the
 * lookup ran (`started` is the draft when it began); the other details only fill blanks, so nothing typed is lost.
 */
export function mergeLookup(current: Draft, started: Draft, isbn: string, found: LookupResult): Draft {
  const replace = (key: 'title' | 'author', value: string) => (value && current[key] === started[key] ? value : current[key])
  const fillBlank = (key: 'genre' | 'year' | 'pages', value: string | undefined) => (current[key].trim() ? current[key] : (value ?? ''))
  return {
    ...current,
    isbn,
    title: replace('title', found.title),
    author: replace('author', found.author),
    genre: fillBlank('genre', found.genre),
    year: fillBlank('year', found.year?.toString()),
    pages: fillBlank('pages', found.pages?.toString()),
  }
}
