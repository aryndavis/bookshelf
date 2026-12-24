import { afterEach, describe, expect, it, vi } from 'vitest'
import { lookupGoogle } from './googleBooks'

// Answers shaped like the Books API's, for each query the lookup sends.
const google = (answer: (q: string) => unknown, ok = true) => {
  const fetch = vi.fn(async (url: URL) => ({ ok, json: async () => answer(url.searchParams.get('q') ?? '') }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const volume = (info: Record<string, unknown>) => ({ items: [{ volumeInfo: info }] })
const book = { isbn: '9780374603397', title: 'Cult Classic', author: 'Sloane Crosley' }

describe('lookupGoogle', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('skips Google Books without a key', async () => {
    const fetch = google(() => volume({ title: 'Cult Classic' }))
    expect(await lookupGoogle(book, undefined, '')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('maps a volume found by ISBN: category to genre, date to year, page count', async () => {
    const fetch = google(() => volume({ title: 'Cult Classic', authors: ['Sloane Crosley'], categories: ['Fiction'], publishedDate: '2022-06-07', pageCount: 288 }))
    expect(await lookupGoogle(book, undefined, 'key')).toEqual({ title: 'Cult Classic', author: 'Sloane Crosley', genre: 'Fiction', year: 2022, pages: 288 })
    const url = fetch.mock.calls[0][0]
    expect(url.origin + url.pathname).toBe('https://www.googleapis.com/books/v1/volumes')
    expect(url.searchParams.get('q')).toBe('isbn:9780374603397')
    expect(url.searchParams.get('key')).toBe('key')
  })

  it('leaves a page count of 0 (Google’s “don’t know”) and a junk date blank', async () => {
    google(() => volume({ title: 'Cult Classic', pageCount: 0, publishedDate: 'June 2022' }))
    expect(await lookupGoogle(book, undefined, 'key')).toMatchObject({ year: null, pages: null })
    google(() => volume({ title: 'Cult Classic', pageCount: '288', publishedDate: '2022' }))
    expect(await lookupGoogle(book, undefined, 'key')).toMatchObject({ year: 2022, pages: null })
  })

  it('searches by title and first author when the ISBN finds nothing', async () => {
    const fetch = google((q) => (q.startsWith('isbn:') ? {} : volume({ title: 'Cult Classic: A Novel', pageCount: 288 })))
    expect(await lookupGoogle({ ...book, title: 'Cult Classic: A Novel', author: 'Sloane Crosley & Someone Else' }, undefined, 'key')).toMatchObject({ pages: 288 })
    expect(fetch.mock.calls.map(([url]) => url.searchParams.get('q'))).toEqual(['isbn:9780374603397', 'intitle:Cult Classic inauthor:Sloane Crosley'])
  })

  it('never fills in a different book: a mistyped ISBN or a near-miss title', async () => {
    google(() => ({ items: [{ volumeInfo: { title: 'A Cookbook', pageCount: 90 } }, { volumeInfo: { title: 'Cult Classics of the 80s' } }] }))
    expect(await lookupGoogle(book, undefined, 'key')).toBeNull()
  })

  it('picks the matching volume when it isn’t the first result', async () => {
    google(() => ({ items: [{ volumeInfo: { title: 'Something Else' } }, { volumeInfo: { title: 'Cult Classic', pageCount: 288 } }] }))
    expect(await lookupGoogle(book, undefined, 'key')).toMatchObject({ pages: 288 })
  })

  it('without an ISBN, searches by title only', async () => {
    const fetch = google(() => ({}))
    expect(await lookupGoogle({ isbn: null, title: 'Cult Classic', author: '' }, undefined, 'key')).toBeNull()
    expect(fetch.mock.calls.map(([url]) => url.searchParams.get('q'))).toEqual(['intitle:Cult Classic'])
  })

  it('reports a refused or failed request', async () => {
    google(() => ({ error: { code: 403 } }), false)
    await expect(lookupGoogle(book, undefined, 'key')).rejects.toThrow('Google Books didn’t answer. Try again in a moment.')
  })

  it('ignores fields of the wrong type', async () => {
    google(() => volume({ title: 'Cult Classic', authors: 'Sloane Crosley', categories: [42, 'Fiction'] }))
    expect(await lookupGoogle(book, undefined, 'key')).toEqual({ title: 'Cult Classic', author: '', genre: 'Fiction', year: null, pages: null })
  })
})
