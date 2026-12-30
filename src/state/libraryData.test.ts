import { describe, expect, it } from 'vitest'
import type { Book, Borrowing, LibraryData, Loan } from '../lib/types'
import { activeLoansFor, afterLookup, emptyLibrary, libraryBeforeLookup, libraryReducer } from './libraryData'

const book = (id: string) => ({ id, title: id }) as Book
const loan = (id: string, bookId: string, returnedOn: string | null = null) => ({ id, bookId, returnedOn }) as Loan
const borrowing = (id: string, returnedOn: string | null = null) => ({ id, title: id, returnedOn }) as Borrowing

const library = (): LibraryData => ({
  books: [book('b1'), book('b2')],
  loans: [loan('l1', 'b1'), loan('l2', 'b2', '2026-12-01')],
  borrowings: [borrowing('x1')],
})

describe('libraryReducer', () => {
  it('replaces everything on load and empties on clear', () => {
    const loaded = libraryReducer(emptyLibrary(), { type: 'loaded', data: library() })
    expect(loaded.books).toHaveLength(2)
    expect(libraryReducer(loaded, { type: 'cleared' })).toEqual({ books: [], loans: [], borrowings: [] })
  })

  it('adds new books, loans and borrowings first', () => {
    let state = libraryReducer(library(), { type: 'book-added', book: book('b3') })
    state = libraryReducer(state, { type: 'loan-added', loan: loan('l3', 'b3') })
    state = libraryReducer(state, { type: 'borrowing-added', borrowing: borrowing('x2') })
    expect(state.books[0].id).toBe('b3')
    expect(state.loans[0].id).toBe('l3')
    expect(state.borrowings.map((b) => b.id)).toEqual(['x2', 'x1'])
  })

  it('deleting a book takes its loans with it', () => {
    const state = libraryReducer(library(), { type: 'book-deleted', id: 'b1' })
    expect(state.books.map((b) => b.id)).toEqual(['b2'])
    expect(state.loans.map((l) => l.id)).toEqual(['l2'])
  })

  it('updates in place and removes borrowings', () => {
    let state = libraryReducer(library(), { type: 'book-updated', book: { ...book('b2'), title: 'Matilda' } })
    state = libraryReducer(state, { type: 'loan-updated', loan: loan('l1', 'b1', '2026-12-05') })
    state = libraryReducer(state, { type: 'borrowing-updated', borrowing: borrowing('x1', '2026-12-05') })
    expect(state.books.map((b) => b.title)).toEqual(['b1', 'Matilda'])
    expect(state.loans[0].returnedOn).toBe('2026-12-05')
    expect(state.borrowings[0].returnedOn).toBe('2026-12-05')
    state = libraryReducer(state, { type: 'borrowing-added', borrowing: borrowing('x2') })
    expect(libraryReducer(state, { type: 'borrowing-deleted', id: 'x1' }).borrowings).toEqual([borrowing('x2')])
  })
})

describe('activeLoansFor', () => {
  it('maps each checked-out book to its open loan, skipping returned loans and books not loaded', () => {
    const active = activeLoansFor({ books: [book('b1'), book('b2')], loans: [loan('l1', 'b1'), loan('l2', 'b2', '2026-12-01'), loan('l9', 'gone')] })
    expect([...active.entries()]).toEqual([['b1', loan('l1', 'b1')]])
  })
})

describe('which library to show before the lookup answers', () => {
  const root = { ownerId: 'owner-1', name: 'Aryn’s Library' }

  it('shows the root library right away, so its books load during the lookup', () => {
    expect(libraryBeforeLookup(null, true, root)).toBe(root)
  })

  it('waits for the lookup on anyone else’s library', () => {
    expect(libraryBeforeLookup('cynthia', true, root)).toBeUndefined()
  })

  it('has only the one library without a lookup (demo mode)', () => {
    expect(libraryBeforeLookup('cynthia', false, root)).toBe(root)
  })
})

describe('the lookup’s answer', () => {
  const shown = { ownerId: 'owner-1', name: 'Aryn’s Library' }

  it('keeps the library already shown when it’s the same one, so the books don’t load twice', () => {
    expect(afterLookup(shown, { ownerId: 'owner-1', name: 'Aryn’s Library' })).toBe(shown)
  })

  it('switches to the right library when the one shown was wrong, so its books load again', () => {
    const right = { ownerId: 'owner-2', name: 'Aryn’s Library' }
    expect(afterLookup(shown, right)).toBe(right)
  })

  it('picks up a renamed library', () => {
    const renamed = { ownerId: 'owner-1', name: 'Aryn’s Books' }
    expect(afterLookup(shown, renamed)).toBe(renamed)
  })

  it('says there’s no library when the lookup finds none', () => {
    expect(afterLookup(shown, null)).toBeNull()
    expect(afterLookup(undefined, null)).toBeNull()
  })
})
