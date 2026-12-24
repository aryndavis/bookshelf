import { describe, expect, it } from 'vitest'
import { extremes, formatHeight, genreBreakdown, LANDMARKS, missingDetails, pageStack, readingSplit } from './stats'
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
