import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blank, mergeLookup, parseDraft, toDraft, withDetails, type Draft } from './bookDraft'
import { today } from './dates'

const draft = (patch: Partial<Draft> = {}): Draft => ({ ...toDraft(blank()), title: 'Matilda', ...patch })

describe('parseDraft', () => {
  it('trims text and turns numbers and the ISBN into values', () => {
    const parsed = parseDraft(draft({ title: '  Matilda ', author: ' Roald Dahl ', isbn: '978-0-14-241037-1', year: '1988', pages: '240', genre: ' Classic ', notes: ' Signed ' }))
    expect(parsed).toMatchObject({ title: 'Matilda', author: 'Roald Dahl', genre: 'Classic', notes: 'Signed', isbn: '9780142410371', year: 1988, pages: 240 })
  })

  it('leaves blank optional fields empty', () => {
    expect(parseDraft(draft())).toMatchObject({ isbn: null, year: null, pages: null })
    expect(parseDraft(draft({ isbn: ' ', year: ' ', pages: ' ' }))).toMatchObject({ isbn: null, year: null, pages: null })
  })

  it.each([
    [{ title: '  ' }, 'Every book needs a title.'],
    [{ isbn: '12345' }, 'That ISBN doesn’t look right. It should be 10 or 13 digits.'],
    [{ year: '19.5' }, 'Year should be a number like 1998.'],
    [{ year: '-1' }, 'Year should be a number like 1998.'],
    [{ year: '3001' }, 'Year should be a number like 1998.'],
    [{ pages: '0' }, 'Pages should be a whole number.'],
    [{ pages: '100001' }, 'Pages should be a whole number.'],
    [{ acquiredOn: '' }, 'When did it join the library?'],
    [{ acquiredOn: '2999-01-01' }, 'The date it joined the library can’t be in the future.'],
    [{ startedOn: '2999-01-01' }, 'Reading dates can’t be in the future.'],
    [{ finishedOn: '2999-01-01' }, 'Reading dates can’t be in the future.'],
    [{ startedOn: '2026-11-10', finishedOn: '2026-11-09' }, 'The finish date can’t be before the start date.'],
  ])('explains what to fix: %o', (patch, message) => {
    expect(parseDraft(draft(patch))).toBe(message)
  })

  it('keeps reading dates optional: blank is none, and a book can be finished the day it’s started', () => {
    expect(parseDraft(draft({ startedOn: '', finishedOn: '' }))).toMatchObject({ startedOn: null, finishedOn: null })
    expect(parseDraft(draft({ startedOn: '', finishedOn: '2026-11-09' }))).toMatchObject({ startedOn: null, finishedOn: '2026-11-09' })
    expect(parseDraft(draft({ startedOn: '2026-11-09', finishedOn: '2026-11-09' }))).toMatchObject({ startedOn: '2026-11-09', finishedOn: '2026-11-09' })
  })

  it('takes the first and last year and page count the database allows', () => {
    expect(parseDraft(draft({ year: '0', pages: '1' }))).toMatchObject({ year: 0, pages: 1 })
    expect(parseDraft(draft({ year: '3000', pages: '100000' }))).toMatchObject({ year: 3000, pages: 100000 })
  })

  it('starts a new book today, to be read', () => {
    expect(blank()).toMatchObject({ acquiredOn: today(), readingStatus: 'to-read', title: '' })
  })
})

describe('mergeLookup', () => {
  const found = { title: 'Matilda', author: 'Roald Dahl', genre: 'Children', year: 1988, pages: 240 }

  it('fills an untouched draft from the match', () => {
    const start = draft({ title: '', author: '' })
    expect(mergeLookup(start, start, '9780142410371', found)).toMatchObject({ isbn: '9780142410371', title: 'Matilda', author: 'Roald Dahl', genre: 'Children', year: '1988', pages: '240' })
  })

  it('keeps a title typed while the lookup ran, and details already filled in', () => {
    const start = draft({ title: '', author: '' })
    const typed = { ...start, title: 'My copy', pages: '99', genre: ' ' }
    expect(mergeLookup(typed, start, '9780142410371', found)).toMatchObject({ title: 'My copy', author: 'Roald Dahl', pages: '99', year: '1988', genre: 'Children' })
  })

  it('keeps an author typed while the lookup ran, and leaves blank what the match doesn’t know', () => {
    const start = draft({ title: '', author: '' })
    const merged = mergeLookup({ ...start, author: 'Me' }, start, '9780142410371', { ...found, genre: '', year: null, pages: null })
    expect(merged).toMatchObject({ author: 'Me', genre: '', year: '', pages: '' })
  })
})

describe('withDetails (filling in a new book’s blanks as it’s saved)', () => {
  // Google Books is tested in googleBooks.test.ts and lookup.test.ts; here it's off, whatever .env.local says.
  beforeEach(() => vi.stubEnv('VITE_GOOGLE_BOOKS_KEY', ''))
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  const input = { ...blank(), title: 'Matilda', author: 'Roald Dahl', isbn: '9780142410370' }
  const found = { title: 'Matilda', author: 'Roald Dahl', genre: 'Children’s', year: 1988, pages: 240 }
  const openLibrary = (answer: () => Promise<unknown>) => {
    const fetch = vi.fn(answer)
    vi.stubGlobal('fetch', fetch)
    return fetch
  }

  it('asks nobody when there’s nothing to fill in', async () => {
    const fetch = openLibrary(async () => Promise.reject(new Error('not expected')))
    const complete = { ...input, genre: 'Classic', year: 1988, pages: 240 }
    expect(await withDetails(complete, { isbn: input.isbn, found: { ...found, pages: 1 } })).toEqual(complete)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('reuses the Look up just done for the same ISBN', async () => {
    const fetch = openLibrary(async () => Promise.reject(new Error('not expected')))
    expect(await withDetails(input, { isbn: input.isbn, found })).toEqual({ ...input, genre: 'Children’s', year: 1988, pages: 240 })
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['no Look up was done', null],
    ['the ISBN changed since the Look up', { isbn: '9780140327595', found }],
  ])('asks Open Library when %s', async (_case, lookedUp) => {
    const fetch = openLibrary(async () => ({ ok: true, json: async () => ({ docs: [{ title: 'Matilda', first_publish_year: 1989, number_of_pages_median: 250 }] }) }))
    expect(await withDetails(input, lookedUp)).toEqual({ ...input, year: 1989, pages: 250 })
    // The ISBN search, then the other editions for the genre it didn't have.
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('looks up only what the Look up left blank', async () => {
    const fetch = openLibrary(async () => ({ ok: true, json: async () => ({ docs: [{ title: 'Matilda', subject: ['Juvenile fiction'] }] }) }))
    expect(await withDetails(input, { isbn: input.isbn, found: { ...found, genre: '' } })).toEqual({ ...input, genre: 'Children’s', year: 1988, pages: 240 })
    // Not the ISBN again (the Look up just did that), only the other editions.
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toContain('fields=title%2Csubject')
  })

  it('saves the book as typed when Open Library can’t be reached', async () => {
    openLibrary(async () => Promise.reject(new TypeError('Failed to fetch')))
    expect(await withDetails(input, null)).toEqual(input)
  })
})
