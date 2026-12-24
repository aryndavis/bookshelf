// Looking books up on Google Books, for the details Open Library doesn't have. Newer books and small publishers
// often have no subjects on Open Library, while Google Books has the publisher's own category, page count and date.
import { genreFrom } from './genres'
import { mainTitle, sameTitle, wholeNumberIn, type LookupResult } from './openLibrary'

interface Volume {
  volumeInfo?: { title?: unknown; authors?: unknown; categories?: unknown; pageCount?: unknown; publishedDate?: unknown }
}

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [])

/** "2022-06-07", "2022-06" or "2022" → 2022. */
const yearOf = (date: unknown) => (typeof date === 'string' && /^\d{4}/.test(date) ? wholeNumberIn(Number(date.slice(0, 4)), 0, 3000) : null)

/**
 * Looks a book up on Google Books by its ISBN, and by title and author if that finds nothing. Only a volume with
 * the same title counts, so a mistyped ISBN or a near miss can't fill in some other book. Google answers a page
 * count of 0 when it doesn't know, so that's left blank. Returns null if nothing matches or there's no key.
 *
 * The key (VITE_GOOGLE_BOOKS_KEY) is restricted in Google Cloud to this site's address and to the Books API, so
 * it's safe in the app, like the Supabase publishable key. Without one, Google Books is skipped.
 */
export async function lookupGoogle(
  book: { isbn: string | null; title: string; author: string },
  signal?: AbortSignal,
  key: string | undefined = import.meta.env.VITE_GOOGLE_BOOKS_KEY,
): Promise<LookupResult | null> {
  if (!key) return null
  const title = mainTitle(book.title)
  const author = book.author.split(/&| and /)[0].trim()
  const queries = [book.isbn && `isbn:${book.isbn}`, title && `intitle:${title}${author ? ` inauthor:${author}` : ''}`].filter(Boolean) as string[]
  for (const q of queries) {
    const url = new URL('https://www.googleapis.com/books/v1/volumes')
    url.searchParams.set('q', q)
    url.searchParams.set('maxResults', '5')
    url.searchParams.set('fields', 'items(volumeInfo(title,authors,categories,pageCount,publishedDate))')
    url.searchParams.set('key', key)
    // The key only works from this site's address, which the browser sends as the referrer.
    const response = await fetch(url, { headers: { Accept: 'application/json' }, signal })
    if (!response.ok) throw new Error('Google Books didn’t answer. Try again in a moment.')
    const json = (await response.json()) as { items?: Volume[] }
    const match = (Array.isArray(json.items) ? json.items : []).map((item) => item.volumeInfo).find((info) => typeof info?.title === 'string' && sameTitle(book.title, info.title))
    if (match) {
      return {
        title: (match.title as string).slice(0, 300),
        author: strings(match.authors).join(' & ').slice(0, 300),
        genre: genreFrom(strings(match.categories)).slice(0, 80),
        year: yearOf(match.publishedDate),
        pages: wholeNumberIn(match.pageCount, 1, 100000),
      }
    }
  }
  return null
}
