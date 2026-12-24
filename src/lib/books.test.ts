import { describe, expect, it, vi } from 'vitest'
import { MemoryStorage } from '../test/memoryStorage'
import { findDuplicate, newArrivals, pick, toBookInput } from './books'
import { demoStore } from './demoStore'
import type { Book } from './types'

const book = (id: string, acquiredOn: string, createdAt = `${acquiredOn}T12:00:00Z`) => ({ id, acquiredOn, createdAt }) as Book

describe('toBookInput', () => {
  it('drops the id and created date, and keeps the rest', () => {
    expect(toBookInput({ ...book('m', '2026-10-01'), title: 'Matilda' })).toEqual({ title: 'Matilda', acquiredOn: '2026-10-01' })
  })
})

describe('pick', () => {
  it.each([
    [0, 'a'],
    [0.5, 'b'],
    [0.999, 'c'],
  ])('a random %f picks %s', (random, item) => {
    vi.spyOn(Math, 'random').mockReturnValue(random)
    expect(pick(['a', 'b', 'c'])).toBe(item)
    vi.restoreAllMocks()
  })
})

describe('newArrivals', () => {
  it('lists books acquired since the cutoff, newest first', () => {
    const books = [book('old', '2026-01-02'), book('a', '2026-10-01'), book('b', '2026-10-20'), book('c', '2026-10-20', '2026-10-21T09:00:00Z')]
    expect(newArrivals(books, '2026-09-20').map((b) => b.id)).toEqual(['c', 'b', 'a'])
  })

  it('counts a book acquired on the cutoff day', () => {
    expect(newArrivals([book('old', '2026-01-02'), book('edge', '2026-09-20')], '2026-09-20').map((b) => b.id)).toEqual(['edge'])
  })

  it('caps the shelf', () => {
    const books = [book('old', '2026-01-02'), ...Array.from({ length: 10 }, (_, i) => book(`n${i}`, '2026-10-20'))]
    expect(newArrivals(books, '2026-09-20', 8)).toHaveLength(8)
  })

  it('shows a new library’s newest books even when every book is new, up to the shelf’s size', () => {
    expect(newArrivals([book('a', '2026-10-27'), book('b', '2026-10-28')], '2026-09-20').map((b) => b.id)).toEqual(['b', 'a'])
    const imported = Array.from({ length: 10 }, (_, i) => book(`n${i}`, `2026-10-${10 + i}`))
    expect(newArrivals(imported, '2026-09-20', 8).map((b) => b.id)).toEqual(['n9', 'n8', 'n7', 'n6', 'n5', 'n4', 'n3', 'n2'])
    expect(newArrivals([], '2026-09-20')).toEqual([])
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
