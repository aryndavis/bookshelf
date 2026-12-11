import { describe, expect, it, vi } from 'vitest'
import { MemoryStorage } from '../test/memoryStorage'
import { findDuplicate, isbn13, newArrivals } from './books'
import { demoStore } from './demoStore'
import type { Book } from './types'

const book = (id: string, acquiredOn: string, createdAt = `${acquiredOn}T12:00:00Z`) => ({ id, acquiredOn, createdAt }) as Book

describe('newArrivals', () => {
  it('lists books acquired since the cutoff, newest first', () => {
    const books = [book('old', '2026-01-02'), book('a', '2026-10-01'), book('b', '2026-10-20'), book('c', '2026-10-20', '2026-10-21T09:00:00Z')]
    expect(newArrivals(books, '2026-09-20').map((b) => b.id)).toEqual(['c', 'b', 'a'])
  })

  it('caps the shelf', () => {
    const books = [book('old', '2026-01-02'), ...Array.from({ length: 10 }, (_, i) => book(`n${i}`, '2026-10-20'))]
    expect(newArrivals(books, '2026-09-20', 8)).toHaveLength(8)
  })

  it('stays empty when every book is new, so the shelf doesn’t repeat the catalog', () => {
    expect(newArrivals([book('a', '2026-10-27'), book('b', '2026-10-27')], '2026-09-20')).toEqual([])
    expect(newArrivals([], '2026-09-20')).toEqual([])
  })
})

describe('isbn13', () => {
  it('turns an ISBN-10 into its ISBN-13, check digit included', () => {
    expect(isbn13('0142410373')).toBe('9780142410370')
    expect(isbn13('080442957X')).toBe('9780804429573')
    expect(isbn13('9780142410370')).toBe('9780142410370')
  })
})

describe('findDuplicate', () => {
  const shelf = [
    { id: 'm', title: 'Matilda', author: 'Roald Dahl', isbn: '9780142410370' },
    { id: 's', title: 'Sula', author: 'Toni Morrison', isbn: null },
  ] as Book[]

  it('finds the same ISBN, even written as an ISBN-10', () => {
    expect(findDuplicate(shelf, { title: 'Something else', author: '', isbn: '0142410373' })?.id).toBe('m')
  })

  it('finds the same title and author, ignoring case, spaces and punctuation', () => {
    expect(findDuplicate(shelf, { title: 'SULA.', author: 'toni  morrison', isbn: '9781400033430' })?.id).toBe('s')
  })

  it('lets through a different author or a different book, and the book being edited', () => {
    expect(findDuplicate(shelf, { title: 'Sula', author: 'Someone Else', isbn: null })).toBeUndefined()
    expect(findDuplicate(shelf, { title: 'Beloved', author: 'Toni Morrison', isbn: null })).toBeUndefined()
    expect(findDuplicate(shelf, { title: 'Matilda', author: 'Roald Dahl', isbn: '9780142410370' }, 'm')).toBeUndefined()
  })
})

describe('the demo library', () => {
  it('has no book twice', async () => {
    vi.stubGlobal('localStorage', new MemoryStorage())
    const { books } = await demoStore().load()
    vi.unstubAllGlobals()
    expect(books.length).toBeGreaterThan(0)
    books.forEach((b, i) => expect(findDuplicate(books.slice(0, i), b)).toBeUndefined())
  })
})
