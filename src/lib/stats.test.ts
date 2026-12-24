import { describe, expect, it } from 'vitest'
import { coverColors, decades, extremes, formatHeight, genreBreakdown, LANDMARKS, MINUTES_PER_PAGE, missingDetails, pageStack, readingPace, readingSplit, topAuthors, toReadPile } from './stats'
import type { Book } from './types'

const book = (id: string, fields: Partial<Book> = {}) =>
  ({ id, title: id, author: '', genre: '', year: null, pages: null, readingStatus: 'to-read', ...fields }) as Book

describe('pageStack', () => {
  it('adds up the pages of books that have a count, and says how many don’t', () => {
    const stack = pageStack([book('a', { pages: 300 }), book('b', { pages: 200 }), book('c'), book('d', { pages: 0 })])
    expect(stack).toMatchObject({ pages: 500, counted: 2, missing: 2 })
    expect(stack.meters).toBeCloseTo(0.05)
  })

  it('measures the stack against the tallest landmark it passes, exactly at the landmark’s height included', () => {
    // 0.1 mm a page: 20,300 pages is 2.03 m, exactly a doorway.
    expect(pageStack([book('a', { pages: 20_300 })]).comparison).toBe('taller than a doorway')
    expect(pageStack([book('a', { pages: 20_299 })]).comparison).toBe('taller than a kitchen counter')
    expect(pageStack([book('a', { pages: 5_241 })]).comparison).toBe('taller than a bowling pin')
    expect(pageStack([book('a', { pages: 4_000_000 })]).comparison).toBe('taller than the Eiffel Tower')
  })

  it('a stack under the shortest landmark is shorter than it, and an empty library is too', () => {
    expect(pageStack([book('a', { pages: 300 })]).comparison).toBe('shorter than a coffee mug')
    expect(pageStack([])).toEqual({ pages: 0, counted: 0, missing: 0, meters: 0, comparison: 'shorter than a coffee mug' })
  })

  it('lists landmarks shortest first, so the comparison finds the tallest one passed', () => {
    const heights = LANDMARKS.map((landmark) => landmark.meters)
    expect(heights).toEqual([...heights].sort((a, b) => a - b))
  })
})

describe('formatHeight', () => {
  it('writes heights in feet and inches, with whole feet past 100 feet', () => {
    expect(formatHeight(0.0254)).toBe('1 inch')
    expect(formatHeight(0.05)).toBe('2 inches')
    expect(formatHeight(0.3048)).toBe('1 foot')
    expect(formatHeight(0.33)).toBe('1 foot 1 inch')
    expect(formatHeight(0.524)).toBe('1 foot 9 inches')
    expect(formatHeight(0.9144)).toBe('3 feet')
    expect(formatHeight(2.03)).toBe('6 feet 8 inches')
    expect(formatHeight(30.4)).toBe('99 feet 9 inches')
    expect(formatHeight(330)).toBe('1,083 feet')
  })
})

describe('genreBreakdown', () => {
  it('groups genres the way the Genre key does, biggest first, then by name', () => {
    const books = [
      book('a', { genre: 'Fantasy' }),
      book('b', { genre: 'fantasy' }),
      book('c', { genre: 'Memoir' }),
      book('d', { genre: 'Autobiography' }),
      book('e', { genre: 'Cooking' }),
    ]
    expect(genreBreakdown(books)).toEqual([
      { genre: 'Fantasy', count: 2, other: false },
      { genre: 'Memoir', count: 2, other: false },
      { genre: 'Cooking', count: 1, other: false },
    ])
  })

  it('puts a genre that isn’t listed with Fiction as “anything else”, and books with no genre in their own row', () => {
    expect(genreBreakdown([book('a'), book('b', { genre: 'Knitting' }), book('c', { genre: '  ' })])).toEqual([
      { genre: 'No genre yet', count: 2, other: false },
      { genre: 'Fiction', count: 1, other: true },
    ])
  })
})

describe('extremes', () => {
  it('finds the longest, shortest, oldest and newest, skipping books without the detail', () => {
    const books = [
      book('mid', { pages: 300, year: 1990 }),
      book('long', { pages: 900, year: 2001 }),
      book('short', { pages: 80 }),
      book('old', { year: 1847 }),
      book('new', { year: 2024 }),
      book('blank'),
    ]
    const found = extremes(books)
    expect([found.longest?.id, found.shortest?.id, found.oldest?.id, found.newest?.id]).toEqual(['long', 'short', 'old', 'new'])
  })

  it('keeps the first of a tie, and finds nothing when no book has the detail', () => {
    const found = extremes([book('first', { pages: 200, year: 2000 }), book('second', { pages: 200, year: 2000 })])
    expect([found.longest?.id, found.shortest?.id, found.oldest?.id, found.newest?.id]).toEqual(['first', 'first', 'first', 'first'])
    expect(extremes([book('a')])).toEqual({ longest: null, shortest: null, oldest: null, newest: null })
  })
})

describe('readingSplit', () => {
  it('counts each reading status, and books added before statuses existed on their own', () => {
    const books = [book('a'), book('b', { readingStatus: 'reading' }), book('c', { readingStatus: 'read' }), book('d', { readingStatus: 'read' }), book('e', { readingStatus: null })]
    expect(readingSplit(books)).toEqual({ 'to-read': 1, reading: 1, read: 2, unset: 1 })
  })
})

describe('missingDetails', () => {
  it('names what a book is missing, as a list', () => {
    expect(missingDetails({ genre: '', year: 2001, pages: 300 })).toBe('genre')
    expect(missingDetails({ genre: '', year: 2001, pages: null })).toBe('genre and page count')
    expect(missingDetails({ genre: '', year: null, pages: null })).toBe('genre, year, and page count')
    expect(missingDetails({ genre: 'Fantasy', year: 2001, pages: 300 })).toBe('')
    expect(missingDetails({ genre: '  ', year: 2001, pages: 300 })).toBe('genre')
  })
})

describe('topAuthors', () => {
  it('finds the author with the most books, matching names ignoring case and spacing', () => {
    const top = topAuthors([book('a', { author: 'Tony Kushner' }), book('b', { author: 'tony  kushner' }), book('c', { author: 'Roald Dahl' }), book('d')])
    expect(top).toMatchObject({ names: ['Tony Kushner'], count: 2, counted: 3 })
    expect(top.books.map((b) => b.id)).toEqual(['a', 'b'])
  })

  it('gives co-authors each the book, and counts a name written twice on one book once', () => {
    const top = topAuthors([
      book('a', { author: 'Neil Gaiman & Terry Pratchett' }),
      book('b', { author: 'Terry Pratchett' }),
      book('c', { author: 'Tony Kushner & Tony Kushner' }),
    ])
    expect(top).toMatchObject({ names: ['Terry Pratchett'], count: 2, counted: 3 })
  })

  it('lists everyone tied for most, alphabetically', () => {
    const top = topAuthors([book('a', { author: 'Zadie Smith' }), book('b', { author: 'Zadie Smith' }), book('c', { author: 'Ann Patchett' }), book('d', { author: 'Ann Patchett' })])
    expect(top.names).toEqual(['Ann Patchett', 'Zadie Smith'])
    expect(top.books.map((b) => b.id)).toEqual(['c', 'd'])
  })

  it('has no top author until someone has two books', () => {
    expect(topAuthors([book('a', { author: 'Roald Dahl' }), book('b', { author: 'Tony Kushner' })])).toEqual({ names: [], count: 1, books: [], counted: 2 })
    expect(topAuthors([])).toEqual({ names: [], count: 0, books: [], counted: 0 })
  })
})

describe('decades', () => {
  it('counts books per decade, oldest first, with everything before 1900 in one row', () => {
    const result = decades([book('a', { year: 1848 }), book('b', { year: 1813 }), book('c', { year: 1900 }), book('d', { year: 2019 }), book('e', { year: 2010 }), book('f')])
    expect(result.rows).toEqual([
      { label: 'Before 1900', count: 2 },
      { label: '1900s', count: 1 },
      { label: '2010s', count: 2 },
    ])
    expect(result.counted).toBe(5)
  })

  it('names the busiest decade, the newest one on a tie', () => {
    expect(decades([book('a', { year: 1999 }), book('b', { year: 2001 }), book('c', { year: 2002 })]).busiest).toBe('2000s')
    expect(decades([book('a', { year: 1999 }), book('b', { year: 2001 })]).busiest).toBe('2000s')
    expect(decades([book('a', { year: 1999 }), book('b', { year: 1995 }), book('c', { year: 2001 })]).busiest).toBe('1990s')
  })

  it('has nothing to show without years', () => {
    expect(decades([book('a')])).toEqual({ rows: [], busiest: null, counted: 0 })
  })
})

describe('toReadPile', () => {
  it('adds up the to-read books’ pages, reading time, and height, and counts the ones with pages', () => {
    const pile = toReadPile([
      book('a', { readingStatus: 'to-read', pages: 300 }),
      book('b', { readingStatus: 'to-read', pages: 100 }),
      book('c', { readingStatus: 'to-read' }),
      book('d', { readingStatus: 'read', pages: 900 }),
      book('e', { readingStatus: null, pages: 500 }),
    ])
    expect(pile).toMatchObject({ books: 3, pages: 400, counted: 2 })
    expect(pile.hours).toBeCloseTo((400 * MINUTES_PER_PAGE) / 60)
    expect(pile.meters).toBeCloseTo(0.04)
  })

  it('is empty when nothing is waiting', () => {
    expect(toReadPile([book('a', { readingStatus: 'read', pages: 200 })])).toEqual({ books: 0, pages: 0, counted: 0, hours: 0, meters: 0 })
  })
})

describe('readingPace', () => {
  it('averages the days from start to finish, counting both days, and finds the quickest', () => {
    const pace = readingPace([
      book('a', { startedOn: '2026-01-01', finishedOn: '2026-01-10' }),
      book('b', { startedOn: '2026-03-05', finishedOn: '2026-03-05' }),
      book('c', { startedOn: '2026-02-27', finishedOn: '2026-03-02' }),
    ])
    expect(pace).toEqual({ averageDays: 5, fastestDays: 1, counted: 3 })
  })

  it('leaves out books missing a date, or finished before they were started', () => {
    const pace = readingPace([
      book('a', { startedOn: '2026-01-01', finishedOn: '2026-01-04' }),
      book('b', { startedOn: '2026-01-01', finishedOn: null }),
      book('c', { startedOn: null, finishedOn: '2026-01-01' }),
      book('d', { startedOn: '2026-05-01', finishedOn: '2026-04-01' }),
    ])
    expect(pace).toEqual({ averageDays: 4, fastestDays: 4, counted: 1 })
  })

  it('is null when no book has both dates, so the page can leave it out', () => {
    expect(readingPace([book('a', { startedOn: '2026-01-01' }), book('b')])).toBeNull()
  })
})

describe('coverColors', () => {
  it('counts each cover color, most first, ties in picker order, skipping unused colors', () => {
    expect(coverColors([book('a', { coverColor: 'mint' }), book('b', { coverColor: 'pink' }), book('c', { coverColor: 'mint' }), book('d', { coverColor: 'wine' })])).toEqual([
      { color: 'mint', count: 2 },
      { color: 'pink', count: 1 },
      { color: 'wine', count: 1 },
    ])
    expect(coverColors([])).toEqual([])
  })
})
