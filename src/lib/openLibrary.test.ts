import { afterEach, describe, expect, it, vi } from 'vitest'
import { fillBlanks, hasBlanks, lookupBook, lookupDetails, lookupIsbn, sameTitle } from './openLibrary'

describe('lookupIsbn', () => {
  afterEach(() => vi.unstubAllGlobals())

  const respond = (body: unknown, ok = true) =>
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => body })))

  it('maps the first result', async () => {
    respond({ docs: [{ title: 'Matilda', author_name: ['Roald Dahl', 'Quentin Blake'], first_publish_year: 1988, number_of_pages_median: 240 }] })
    expect(await lookupIsbn('9780142410370')).toEqual({ title: 'Matilda', author: 'Roald Dahl & Quentin Blake', genre: '', year: 1988, pages: 240 })
  })

  it('returns null when nothing matches and ignores fields of the wrong type', async () => {
    respond({ docs: [] })
    expect(await lookupIsbn('9780142410370')).toBeNull()
    respond({ docs: [{ title: 'X', author_name: 'not a list', first_publish_year: '1988' }] })
    expect(await lookupIsbn('9780142410370')).toEqual({ title: 'X', author: '', genre: '', year: null, pages: null })
  })

  it('picks a genre from the subjects', async () => {
    respond({ docs: [{ title: 'Matilda', subject: ['juvenile fiction', 'Schools', 42, 'Fiction'] }] })
    expect((await lookupIsbn('9780142410370'))?.genre).toBe('Children’s')
  })

  it('reports a failed request', async () => {
    respond({}, false)
    await expect(lookupIsbn('9780142410370')).rejects.toThrow(/didn’t answer/)
  })
})

describe('lookupIsbn: network failures', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('passes a dropped connection on so the form can show it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(lookupIsbn('9780142410370')).rejects.toThrow('Failed to fetch')
  })

  it('gives up after 10 seconds without an answer, in plain words', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new DOMException('The operation timed out.', 'TimeoutError')))
    vi.stubGlobal('fetch', vi.fn(async (_url: URL, { signal }: { signal: AbortSignal }) => signal.throwIfAborted()))
    await expect(lookupIsbn('9780142410370')).rejects.toThrow('Open Library didn’t answer. Try again in a moment.')
    expect(timeout).toHaveBeenCalledWith(10_000)
    timeout.mockRestore()
  })

  it('treats a response that is not the expected shape as "not found"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ unexpected: true }) })))
    expect(await lookupIsbn('9780142410370')).toBeNull()
  })
})

describe('lookupBook by title', () => {
  afterEach(() => vi.unstubAllGlobals())

  const respond = (body: unknown) => {
    const fetch = vi.fn(async (_url: URL) => ({ ok: true, json: async () => body }))
    vi.stubGlobal('fetch', fetch)
    return fetch
  }

  it('searches by title and author when there is no ISBN', async () => {
    const fetch = respond({ docs: [{ title: 'Empire of AI', author_name: ['Karen Hao'], first_publish_year: 2025, number_of_pages_median: 496, subject: ['Artificial intelligence'] }] })
    expect(await lookupBook({ title: 'Empire of AI', author: 'Karen Hao' })).toMatchObject({ genre: 'Technology', year: 2025, pages: 496 })
    const url = fetch.mock.calls[0][0]
    expect([url.searchParams.get('title'), url.searchParams.get('author'), url.searchParams.get('isbn')]).toEqual(['Empire of AI', 'Karen Hao', null])
  })

  it('searches by the main title, then checks the subtitle on what it finds', async () => {
    const fetch = respond({ docs: [{ title: 'The Dark Net: Inside the Digital Underworld', number_of_pages_median: 320 }] })
    expect(await lookupBook({ title: 'The Dark Net: Inside the Digital Underworld', author: '' })).toMatchObject({ pages: 320 })
    expect(fetch.mock.calls[0][0].searchParams.get('title')).toBe('The Dark Net')
    respond({ docs: [{ title: 'The Dark Net: A Thriller' }] })
    expect(await lookupBook({ title: 'The Dark Net: Inside the Digital Underworld', author: '' })).toBeNull()
  })

  it('finds a book in a series when the main title matches other books first', async () => {
    respond({ docs: [{ title: 'Star Wars: Dark Force Rising', number_of_pages_median: 400 }, { title: 'Star Wars: Heir to the Empire', number_of_pages_median: 416 }] })
    expect(await lookupBook({ title: 'Star Wars: Heir to the Empire', author: 'Timothy Zahn' })).toMatchObject({ title: 'Star Wars: Heir to the Empire', pages: 416 })
  })

  it('matches titles with or without accents, and titles in any alphabet', async () => {
    respond({ docs: [{ title: 'Les Misérables' }] })
    expect(await lookupBook({ title: 'Les Miserables', author: '' })).not.toBeNull()
    respond({ docs: [{ title: 'Война и мир' }] })
    expect(await lookupBook({ title: 'Война и мир', author: 'Лев Толстой' })).not.toBeNull()
  })

  it('asks for a few matches by title (one by ISBN) and only the details it uses, without saying which page asked', async () => {
    const fetch = respond({ docs: [] })
    await lookupBook({ title: 'Emma', author: '' })
    const [url, options] = fetch.mock.calls[0] as unknown as [URL, RequestInit]
    expect(url.href).toBe('https://openlibrary.org/search.json?title=Emma&fields=title%2Cauthor_name%2Cfirst_publish_year%2Cnumber_of_pages_median%2Csubject&limit=5')
    expect(options).toMatchObject({ headers: { Accept: 'application/json' }, referrerPolicy: 'no-referrer' })
    await lookupBook({ isbn: '9780141439587' })
    expect((fetch.mock.calls[1] as unknown as [URL])[0].searchParams.get('limit')).toBe('1')
  })

  it('skips a match with no title and authors that aren’t text, and keeps within the database’s lengths', async () => {
    respond({ docs: [{ author_name: ['Someone'] }] })
    expect(await lookupIsbn('9780142410370')).toBeNull()
    respond({ docs: [{ title: 't'.repeat(301), author_name: [7, 'a'.repeat(301)] }] })
    expect(await lookupIsbn('9780142410370')).toMatchObject({ title: 't'.repeat(300), author: 'a'.repeat(300) })
  })

  it('keeps the smallest and largest year and page count the database allows', async () => {
    respond({ docs: [{ title: 'Odd', first_publish_year: 0, number_of_pages_median: 1 }] })
    expect(await lookupIsbn('9780142410370')).toMatchObject({ year: 0, pages: 1 })
    respond({ docs: [{ title: 'Odd', first_publish_year: 3000, number_of_pages_median: 100000 }] })
    expect(await lookupIsbn('9780142410370')).toMatchObject({ year: 3000, pages: 100000 })
    respond({ docs: [{ title: 'Odd', first_publish_year: 1990.5, number_of_pages_median: 100001 }] })
    expect(await lookupIsbn('9780142410370')).toMatchObject({ year: null, pages: null })
  })

  it('uses an ISBN match with the same title, without a second search', async () => {
    const fetch = respond({ docs: [{ title: 'Kindred', number_of_pages_median: 287 }] })
    expect(await lookupDetails({ isbn: '9780807083697', title: 'Kindred', author: '' })).toMatchObject({ pages: 287 })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('drops a year or page count no typed value could have', async () => {
    respond({ docs: [{ title: 'Odd', first_publish_year: 30000, number_of_pages_median: 0 }] })
    expect(await lookupBook({ title: 'Odd', author: '' })).toMatchObject({ year: null, pages: null })
  })

  it('ignores an ISBN match for a different book (a mistyped ISBN) and searches by title instead', async () => {
    const fetch = vi.fn(async (url: URL) => ({ ok: true, json: async () => ({ docs: [url.searchParams.get('isbn') ? { title: 'Cookbook', pages: 90 } : { title: 'Kindred', number_of_pages_median: 287 }] }) }))
    vi.stubGlobal('fetch', fetch)
    expect(await lookupDetails({ isbn: '9780807083697', title: 'Kindred', author: '' })).toMatchObject({ title: 'Kindred', pages: 287 })
  })

  it('falls back to the title when Open Library does not know the ISBN', async () => {
    const fetch = vi.fn(async (url: URL) => ({ ok: true, json: async () => ({ docs: url.searchParams.get('isbn') ? [] : [{ title: 'Kindred', first_publish_year: 1979 }] }) }))
    vi.stubGlobal('fetch', fetch)
    expect(await lookupDetails({ isbn: '9780807083697', title: 'Kindred', author: 'Octavia E. Butler' })).toMatchObject({ year: 1979 })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('accepts a subtitle and different punctuation, but not a different book', async () => {
    respond({ docs: [{ title: 'The Hobbit: or, There and Back Again' }] })
    expect(await lookupBook({ title: 'the hobbit', author: '' })).not.toBeNull()
    respond({ docs: [{ title: 'Survivor Song' }] })
    expect(await lookupBook({ title: 'Survivor', author: 'Octavia E. Butler' })).toBeNull()
  })
})

describe('fillBlanks', () => {
  const found = { title: 'Matilda', author: 'Roald Dahl', genre: 'Children’s', year: 1988, pages: 240 }

  it('fills only what is blank, and never changes what was typed', () => {
    expect(fillBlanks({ genre: '', year: null, pages: null }, found)).toEqual({ genre: 'Children’s', year: 1988, pages: 240 })
    expect(fillBlanks({ genre: 'Classic', year: 1990, pages: null }, found)).toEqual({ genre: 'Classic', year: 1990, pages: 240 })
    expect(fillBlanks({ genre: '  ', year: 1990, pages: 200 }, found)).toEqual({ genre: 'Children’s', year: 1990, pages: 200 })
    expect(fillBlanks({ genre: '', year: null, pages: null }, null)).toEqual({ genre: '', year: null, pages: null })
  })

  it('knows when there is anything left to fill in', () => {
    expect(hasBlanks({ genre: 'Classic', year: 1990, pages: 200 })).toBe(false)
    expect(hasBlanks({ genre: 'Classic', year: 1990, pages: null })).toBe(true)
    expect(hasBlanks({ genre: 'Classic', year: null, pages: 200 })).toBe(true)
    expect(hasBlanks({ genre: '', year: 1990, pages: 200 })).toBe(true)
    // A genre of only spaces (from an import) is blank too, the same as on the Stats page.
    expect(hasBlanks({ genre: '  ', year: 1990, pages: 200 })).toBe(true)
  })
})

describe('sameTitle', () => {
  it.each([
    ['The Hobbit', 'The Hobbit: or, There and Back Again', true],
    ['Les Miserables', 'Les Misérables', true],
    ['Survivor', 'Survivor Song', false],
    ['Sapiens: A Graphic History', 'Sapiens: A Brief History of Humankind', false],
    ['Sapiens: a brief history of humankind', 'Sapiens: A Brief History of Humankind', true],
    ['The Hobbit: or, There and Back Again', 'The Hobbit', true],
    ['', '', false],
    // A leading article on one side only (Google Books lists "The Healing Season of Pottery").
    ['Healing Season of Pottery', 'The Healing Season of Pottery', true],
    ['A Little Life', 'Little Life', true],
    ['The Others', 'Others', true],
    ['Theory', 'The Ory', false],
    ['The', 'A', false],
    ['Anthem', 'Them', false],
  ])('%s / %s', (a, b, same) => {
    expect(sameTitle(a, b)).toBe(same)
  })
})
