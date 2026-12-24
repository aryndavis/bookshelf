import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findDetails, mergeBlanks } from './lookup'

// One fake for both sites: Open Library's ISBN search, its title search, its editions search (which asks only for
// titles and subjects), and Google Books.
type Answers = { isbn?: unknown; title?: unknown; editions?: unknown; google?: unknown }
const sites = (answers: Answers) => {
  const fetch = vi.fn(async (url: URL) => {
    const which =
      url.hostname === 'www.googleapis.com' ? 'google' : url.searchParams.get('isbn') ? 'isbn' : url.searchParams.get('fields') === 'title,subject' ? 'editions' : 'title'
    const answer = answers[which as keyof Answers]
    if (answer instanceof Error) throw answer
    return { ok: true, json: async () => answer ?? {} }
  })
  vi.stubGlobal('fetch', fetch)
  return { fetch, asked: () => fetch.mock.calls.map(([url]) => (url.hostname === 'www.googleapis.com' ? 'google' : url.searchParams.get('isbn') ? 'isbn' : url.searchParams.get('fields') === 'title,subject' ? 'editions' : 'title')) }
}
const book = { isbn: '9781250862945', title: 'True Story', author: 'Danielle J. Lindemann' }

describe('findDetails', () => {
  beforeEach(() => vi.stubEnv('VITE_GOOGLE_BOOKS_KEY', 'key'))
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('with no genre on Open Library, asks the other editions, then Google Books by ISBN and by title', async () => {
    const { asked } = sites({ isbn: { docs: [{ title: 'True Story', subject: ['Sociology'], first_publish_year: 2022, number_of_pages_median: 352 }] } })
    // Sociology isn't one of the app's genres, and nobody else knows one either, so the genre stays blank.
    expect(await findDetails(book)).toMatchObject({ genre: '', year: 2022, pages: 352 })
    expect(asked()).toEqual(['isbn', 'editions', 'google', 'google'])
  })

  it('keeps looking when Open Library only says Fiction, and takes a more specific genre from Google Books', async () => {
    const { asked } = sites({
      isbn: { docs: [{ title: 'True Story', subject: ['Fiction, general'], first_publish_year: 2022, number_of_pages_median: 352 }] },
      editions: { docs: [{ title: 'True Story', subject: ['General fiction'] }] },
      google: { items: [{ volumeInfo: { title: 'True Story', categories: ['Fiction / Literary'] } }] },
    })
    expect(await findDetails(book)).toMatchObject({ genre: 'Literary Fiction', year: 2022, pages: 352 })
    expect(asked()).toEqual(['isbn', 'editions', 'google'])
  })

  it('keeps Fiction when nobody knows anything more specific', async () => {
    sites({ isbn: { docs: [{ title: 'True Story', subject: ['Fiction'], first_publish_year: 2022, number_of_pages_median: 352 }] }, google: { items: [{ volumeInfo: { title: 'True Story', categories: ['Fiction'] } }] } })
    expect(await findDetails(book)).toMatchObject({ genre: 'Fiction' })
  })

  it('never trades a specific genre for a vague one', () => {
    const base = { title: 'True Story', author: '', year: null, pages: null }
    expect(mergeBlanks({ ...base, genre: 'Mystery' }, { ...base, genre: 'Literary Fiction' })?.genre).toBe('Mystery')
    expect(mergeBlanks({ ...base, genre: 'Fiction' }, { ...base, genre: 'Literary Fiction' })?.genre).toBe('Literary Fiction')
    expect(mergeBlanks({ ...base, genre: 'Fiction' }, { ...base, genre: 'Nonfiction' })?.genre).toBe('Fiction')
    expect(mergeBlanks({ ...base, genre: '' }, { ...base, genre: 'Fiction' })?.genre).toBe('Fiction')
  })

  it('asks nobody else when Open Library has a genre, year, and page count', async () => {
    const { asked } = sites({ isbn: { docs: [{ title: 'True Story', subject: ['History'], first_publish_year: 2022, number_of_pages_median: 352 }] } })
    expect(await findDetails(book)).toMatchObject({ genre: 'History', year: 2022, pages: 352 })
    expect(asked()).toEqual(['isbn'])
  })

  it('takes a genre from another edition when this one has no subjects', async () => {
    sites({
      isbn: { docs: [{ title: 'The Dark Net', first_publish_year: 2014, number_of_pages_median: 320 }] },
      editions: { docs: [{ title: 'The Dark Net' }, { title: 'The dark net', subject: ['Internet', 'COMPUTERS / Internet / General'] }, { title: 'Dark Matter', subject: ['Physics'] }] },
    })
    expect(await findDetails({ isbn: '9789930678787', title: 'The Dark Net', author: 'Jamie Bartlett' })).toMatchObject({ genre: 'Technology', year: 2014, pages: 320 })
  })

  it('asks for the other editions by main title and first author', async () => {
    const { fetch } = sites({ isbn: { docs: [{ title: 'The Dark Net: Inside the Digital Underworld' }] }, editions: { docs: [{ title: 'The dark net', subject: ['Internet'] }] } })
    expect(await findDetails({ isbn: '9789930678787', title: 'The Dark Net: Inside the Digital Underworld', author: 'Jamie Bartlett & Someone' })).toMatchObject({ genre: 'Technology' })
    const editions = fetch.mock.calls.map(([url]) => url).find((url) => url.searchParams.get('fields') === 'title,subject')
    expect([editions?.searchParams.get('title'), editions?.searchParams.get('author')]).toEqual(['The Dark Net', 'Jamie Bartlett'])
  })

  it('fills only what’s still blank from Google Books, never replacing Open Library’s answer', async () => {
    sites({
      isbn: { docs: [{ title: 'Cue the Sun!', first_publish_year: 2024 }] },
      editions: { docs: [] },
      google: { items: [{ volumeInfo: { title: 'Cue the Sun!', categories: ['Performing Arts'], publishedDate: '2023', pageCount: 465 } }] },
    })
    expect(await findDetails({ isbn: '9780593595435', title: 'Cue the Sun!', author: 'Emily Nussbaum' })).toMatchObject({ title: 'Cue the Sun!', genre: '', year: 2024, pages: 465 })
  })

  it('uses Google Books alone when Open Library doesn’t know the book', async () => {
    sites({ google: { items: [{ volumeInfo: { title: 'Patchwork', categories: ['Biography & Autobiography'], pageCount: 208, publishedDate: '2024-03-05' } }] } })
    expect(await findDetails({ isbn: '9781963108484', title: 'Patchwork', author: 'Maddie Ballard' })).toMatchObject({ genre: 'Biography', year: 2024, pages: 208 })
  })

  it('keeps what Open Library found when a later source fails', async () => {
    sites({ isbn: { docs: [{ title: 'True Story', first_publish_year: 2022 }] }, editions: new TypeError('Failed to fetch'), google: new TypeError('Failed to fetch') })
    expect(await findDetails(book)).toMatchObject({ genre: '', year: 2022, pages: null })
  })

  it('still finds the book on Google Books when Open Library is down, and fails only if both do', async () => {
    sites({ isbn: new TypeError('Failed to fetch'), google: { items: [{ volumeInfo: { title: 'True Story', pageCount: 352 } }] } })
    expect(await findDetails(book)).toMatchObject({ pages: 352 })
    sites({ isbn: new TypeError('Failed to fetch'), google: {} })
    await expect(findDetails(book)).rejects.toThrow('Failed to fetch')
  })

  it('starts from an answer already in hand instead of asking Open Library again', async () => {
    const { asked } = sites({ editions: { docs: [{ title: 'True Story', subject: ['History'] }] } })
    expect(await findDetails(book, undefined, { title: 'True Story', author: '', genre: '', year: 2022, pages: 352 })).toMatchObject({ genre: 'History' })
    expect(asked()).toEqual(['editions'])
  })

  it('skips Google Books without a key', async () => {
    vi.stubEnv('VITE_GOOGLE_BOOKS_KEY', '')
    const { asked } = sites({})
    expect(await findDetails(book)).toBeNull()
    expect(asked()).toEqual(['isbn', 'title'])
  })
})

describe('mergeBlanks', () => {
  const a = { title: 'A', author: 'X', genre: '', year: 2000, pages: null }
  const b = { title: 'B', author: 'Y', genre: 'Fiction', year: 1999, pages: 100 }

  it('fills each blank in the first from the second, keeping the first’s title and author', () => {
    expect(mergeBlanks(a, b)).toEqual({ title: 'A', author: 'X', genre: 'Fiction', year: 2000, pages: 100 })
    expect(mergeBlanks(null, b)).toBe(b)
    expect(mergeBlanks(a, null)).toBe(a)
    expect(mergeBlanks(null, null)).toBeNull()
  })
})
