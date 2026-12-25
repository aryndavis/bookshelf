// Conformance: the demo store (this browser's localStorage) and the Supabase store must behave the same,
// so the app can swap them freely. The Supabase store runs against an in-memory fake client (src/test)
// that mirrors supabase/schema.sql: one open loan per book, loans must point at a book, and deleting a
// book deletes its loans. Borrowings (supabase/update-2026-10.sql) are books lent to the owner.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeSupabase } from '../test/fakeSupabase'
import { MemoryStorage } from '../test/memoryStorage'
import { DUPLICATE_BOOK, matchKey } from './books'
import { STORAGE_KEY, demoStore, resetDemo } from './demoStore'
import { isbn13 } from './isbn'
import { publicViewMissing, supabaseStore } from './supabase'
import type { BookInput, BorrowingInput, LibraryStore } from './types'

const bookInput = (patch: Partial<BookInput> = {}): BookInput => ({
  title: 'Matilda',
  author: 'Roald Dahl',
  isbn: '9780142410370',
  genre: 'Children’s',
  year: 1988,
  pages: null,
  coverColor: 'pink',
  coverPattern: 'hearts',
  readingStatus: 'read',
  startedOn: '2026-10-16',
  finishedOn: '2026-10-20',
  notes: '',
  acquiredOn: '2026-10-15',
  ...patch,
})
const loanInput = { borrower: 'Sam', contact: '555-0100', loanedOn: '2026-10-18', dueOn: '2026-11-08', notes: '' }
const borrowingInput = (patch: Partial<BorrowingInput> = {}): BorrowingInput => ({
  title: 'Piranesi',
  author: 'Susanna Clarke',
  lender: 'Brooklyn Public Library',
  borrowedOn: '2026-10-20',
  dueOn: '2026-11-10',
  coverColor: 'navy',
  coverPattern: 'stars',
  notes: 'renewed once',
  ...patch,
})

// The unique indexes in supabase/update-2026-12.sql: one book per ISBN, and per title and author.
const repeatsABook = (row: Record<string, unknown>, others: Record<string, unknown>[]) => {
  const isbn = row.isbn ? isbn13(String(row.isbn)) : null
  if (isbn && others.some((b) => b.isbn && isbn13(String(b.isbn)) === isbn)) return 'duplicate key value violates unique constraint "books_one_per_isbn"'
  const same = (a: unknown, b: unknown) => matchKey(String(a)) === matchKey(String(b))
  if (others.some((b) => same(b.title, row.title) && same(b.author, row.author))) return 'duplicate key value violates unique constraint "books_one_per_title_author"'
  return null
}

function libraryDatabase({ maxRows }: { maxRows?: number } = {}) {
  return fakeSupabase({
    maxRows,
    userId: '11111111-1111-1111-1111-111111111111',
    cascades: { books: [{ table: 'loans', column: 'book_id' }] },
    beforeUpdate: (table, row, others) => (table === 'books' ? repeatsABook(row, others) : null),
    beforeInsert: (table, row, existing) => {
      if (table === 'books') return repeatsABook(row, existing)
      if (table !== 'loans') return null
      if (existing.some((loan) => loan.book_id === row.book_id && !loan.returned_on)) return 'duplicate key value violates unique constraint "loans_one_open_loan_per_book"'
      return null
    },
  })
}

let storage: MemoryStorage
beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
})
afterEach(() => vi.unstubAllGlobals())

const implementations: [string, () => LibraryStore][] = [
  [
    'demo store',
    () => {
      storage.setItem(STORAGE_KEY, JSON.stringify({ books: [], loans: [], borrowings: [] })) // start from an empty library
      return demoStore()
    },
  ],
  ['Supabase store', () => supabaseStore(libraryDatabase().client)],
]

describe.each(implementations)('%s', (_name, makeStore) => {
  let store: LibraryStore
  beforeEach(() => {
    store = makeStore()
  })

  it('starts empty', async () => {
    expect(await store.load()).toEqual({ books: [], loans: [], borrowings: [] })
  })

  it('adds a book and loads it back with every field intact', async () => {
    // Act
    const added = await store.addBook(bookInput())
    const { books } = await store.load()

    // Assert
    expect(added).toMatchObject(bookInput())
    expect(added.id).toBeTruthy()
    expect(added.createdAt).toBeTruthy()
    expect(books).toEqual([added])
  })

  it('edits a book', async () => {
    const added = await store.addBook(bookInput())
    const updated = await store.updateBook(added.id, bookInput({ title: 'Matilda (anniversary edition)', pages: 240 }))
    expect(updated).toMatchObject({ id: added.id, title: 'Matilda (anniversary edition)', pages: 240 })
    expect((await store.load()).books[0].title).toBe('Matilda (anniversary edition)')
  })

  it('changes only the book, loan or borrowed book it was asked to', async () => {
    const [matilda, bfg] = [await store.addBook(bookInput()), await store.addBook(bookInput({ isbn: null, title: 'The BFG' }))]
    const [first, second] = [await store.checkOut(matilda.id, loanInput), await store.checkOut(bfg.id, loanInput)]
    const [piranesi, kindred] = [await store.addBorrowing(borrowingInput()), await store.addBorrowing(borrowingInput({ title: 'Kindred' }))]

    const edited = await store.updateBook(matilda.id, bookInput({ notes: 'signed' }))
    const returned = await store.returnLoan(first.id, '2026-10-25')
    const givenBack = await store.giveBack(piranesi.id, '2026-11-01')

    const data = await store.load()
    const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]))
    expect(byId(data.books)).toEqual(byId([edited, bfg]))
    expect(byId(data.loans)).toEqual(byId([returned, second]))
    expect(byId(data.borrowings)).toEqual(byId([givenBack, kindred]))
  })

  it('refuses the same book twice: the same ISBN in either form, or the same title and author', async () => {
    await store.addBook(bookInput())
    await expect(store.addBook(bookInput({ isbn: '0142410373', title: 'Matilda (paperback)' }))).rejects.toThrow(DUPLICATE_BOOK)
    await expect(store.addBook(bookInput({ isbn: '9780140327595', title: 'MATILDA!', author: 'roald dahl' }))).rejects.toThrow(DUPLICATE_BOOK)
    expect((await store.load()).books).toHaveLength(1)
  })

  it('allows a different book with the same title, or one with no ISBN', async () => {
    await store.addBook(bookInput())
    await store.addBook(bookInput({ isbn: null, title: 'Matilda', author: 'Someone Else' }))
    await store.addBook(bookInput({ isbn: null, title: 'The BFG' }))
    expect((await store.load()).books).toHaveLength(3)
  })

  it('refuses an edit that would make a book repeat another, but saves a book unchanged', async () => {
    const matilda = await store.addBook(bookInput())
    const bfg = await store.addBook(bookInput({ isbn: null, title: 'The BFG' }))
    await expect(store.updateBook(bfg.id, bookInput({ isbn: null }))).rejects.toThrow(DUPLICATE_BOOK)
    await expect(store.updateBook(matilda.id, bookInput({ notes: 'signed' }))).resolves.toMatchObject({ notes: 'signed' })
  })

  it('checks a book out and back in, then lets it go out again', async () => {
    // Arrange
    const book = await store.addBook(bookInput())

    // Act
    const loan = await store.checkOut(book.id, loanInput)
    const returned = await store.returnLoan(loan.id, '2026-10-25')
    const again = await store.checkOut(book.id, { ...loanInput, borrower: 'Priya' })
    const { loans } = await store.load()

    // Assert
    expect(loan).toMatchObject({ ...loanInput, bookId: book.id, returnedOn: null })
    expect(returned).toMatchObject({ id: loan.id, returnedOn: '2026-10-25' })
    expect(again.borrower).toBe('Priya')
    expect(loans).toHaveLength(2)
  })

  it('refuses a second checkout of a book that is already out', async () => {
    const book = await store.addBook(bookInput())
    await store.checkOut(book.id, loanInput)
    await expect(store.checkOut(book.id, { ...loanInput, borrower: 'Priya' })).rejects.toThrow('That book is already checked out.')
  })

  it('refuses to check in a loan twice (a stale screen cannot overwrite the real return date)', async () => {
    const book = await store.addBook(bookInput())
    const loan = await store.checkOut(book.id, loanInput)
    await store.returnLoan(loan.id, '2026-10-25')
    await expect(store.returnLoan(loan.id, '2026-10-30')).rejects.toThrow('That book was already checked back in.')
    expect((await store.load()).loans[0].returnedOn).toBe('2026-10-25')
  })

  it('deleting a book deletes its loan history', async () => {
    const keep = await store.addBook(bookInput({ title: 'Survivor', isbn: null }))
    const book = await store.addBook(bookInput())
    await store.checkOut(book.id, loanInput)
    await store.checkOut(keep.id, loanInput)

    await store.deleteBook(book.id)
    const data = await store.load()

    expect(data.books.map((b) => b.title)).toEqual(['Survivor'])
    expect(data.loans.map((l) => l.bookId)).toEqual([keep.id])
  })

  it('refuses to edit a book that does not exist', async () => {
    await expect(store.updateBook('no-such-book', bookInput())).rejects.toThrow()
  })

  it('adds a borrowed book and loads it back with every field intact, apart from the catalog', async () => {
    const added = await store.addBorrowing(borrowingInput())
    const data = await store.load()
    expect(added).toMatchObject({ ...borrowingInput(), returnedOn: null })
    expect(added.id).toBeTruthy()
    expect(data.borrowings).toEqual([added])
    expect(data.books).toEqual([])
  })

  it('gives a borrowed book back once, and refuses a second time', async () => {
    const borrowing = await store.addBorrowing(borrowingInput())
    expect(await store.giveBack(borrowing.id, '2026-11-01')).toMatchObject({ id: borrowing.id, returnedOn: '2026-11-01' })
    await expect(store.giveBack(borrowing.id, '2026-11-05')).rejects.toThrow('That book was already given back.')
    expect((await store.load()).borrowings[0].returnedOn).toBe('2026-11-01')
  })

  it('removes a borrowed book added by mistake, and only that one', async () => {
    const keep = await store.addBorrowing(borrowingInput({ title: 'Kindred', lender: 'Maya' }))
    const mistake = await store.addBorrowing(borrowingInput())
    await store.deleteBorrowing(mistake.id)
    expect((await store.load()).borrowings.map((b) => b.id)).toEqual([keep.id])
  })
})

describe('Supabase store: beyond the shared contract', () => {
  it('loads the newest books, loans and borrowed books first', async () => {
    const db = libraryDatabase()
    db.tables.set('books', [{ id: 'old', created_at: '2026-01-01' }, { id: 'new', created_at: '2026-03-01' }, { id: 'mid', created_at: '2026-02-01' }])
    db.tables.set('loans', [{ id: 'old', loaned_on: '2026-01-01' }, { id: 'new', loaned_on: '2026-03-01' }])
    db.tables.set('borrowings', [{ id: 'old', borrowed_on: '2026-01-01' }, { id: 'new', borrowed_on: '2026-03-01' }])
    const { books, loans, borrowings } = await supabaseStore(db.client).load()
    expect(books.map((b) => b.id)).toEqual(['new', 'mid', 'old'])
    expect(loans.map((l) => l.id)).toEqual(['new', 'old'])
    expect(borrowings.map((b) => b.id)).toEqual(['new', 'old'])
  })

  it('reports a failed change instead of pretending it worked', async () => {
    const db = libraryDatabase()
    const store = supabaseStore(db.client)
    const failure = { message: 'permission denied' }
    db.failNext('books', 'delete', failure)
    await expect(store.deleteBook('b1')).rejects.toThrow('permission denied')
    db.failNext('loans', 'update', failure)
    await expect(store.returnLoan('l1', '2026-10-25')).rejects.toThrow('permission denied')
    db.failNext('borrowings', 'insert', failure)
    await expect(store.addBorrowing(borrowingInput())).rejects.toThrow('permission denied')
    db.failNext('borrowings', 'update', failure)
    await expect(store.giveBack('x1', '2026-10-25')).rejects.toThrow('permission denied')
    db.failNext('borrowings', 'delete', failure)
    await expect(store.deleteBorrowing('x1')).rejects.toThrow('permission denied')
  })

  // The fake caps every answer at `maxRows` (1,000 by default, like Supabase), so these fail if the store stops paging.
  it.each([
    ['the default 1,000-row limit', undefined],
    ['a lower "Max rows" setting (every page comes back short)', 300],
  ])('loads all 2,500 books past %s, each exactly once', async (_limit, maxRows) => {
    // Arrange: 2,500 books, many sharing a created_at so the id tie-breaker matters
    const db = libraryDatabase({ maxRows })
    const books: Record<string, unknown>[] = []
    db.tables.set('books', books)
    for (let i = 0; i < 2500; i++) {
      books.push({ id: `b${String(i).padStart(4, '0')}`, title: `Book ${i}`, author: '', isbn: null, genre: '', year: null, pages: null, cover_color: 'pink', cover_pattern: 'plain', notes: '', acquired_on: '2026-01-01', created_at: `2026-01-01T00:00:${String(i % 60).padStart(2, '0')}Z` })
    }

    // Act
    const { books: loaded } = await supabaseStore(db.client).load()

    // Assert: every book, exactly once
    expect(loaded).toHaveLength(2500)
    expect(new Set(loaded.map((b) => b.id)).size).toBe(2500)
  })

  it('the public view gets which books are out and when, never who has them', async () => {
    const db = libraryDatabase()
    db.tables.set('rpc:checked_out_books', [{ book_id: 'b1', loaned_on: '2026-10-18', due_on: '2026-11-08' }])
    const { loans } = await supabaseStore(db.client).loadPublic!()
    expect(loans).toEqual([expect.objectContaining({ bookId: 'b1', borrower: '', contact: '', notes: '', loanedOn: '2026-10-18', dueOn: '2026-11-08', returnedOn: null })])
  })

  it('the public view never asks for what the owner is borrowing', async () => {
    const db = libraryDatabase()
    // Reading borrowings would fail here; the public view must not try.
    db.failNext('borrowings', 'select', { message: 'permission denied for table borrowings', code: '42501' })
    expect((await supabaseStore(db.client).loadPublic!()).borrowings).toEqual([])
  })

  it('other borrowing errors still fail the load', async () => {
    const db = libraryDatabase()
    db.failNext('borrowings', 'select', { message: 'JWT expired', code: 'PGRST301' })
    await expect(supabaseStore(db.client).load()).rejects.toThrow('JWT expired')
  })

  it('passes database errors on instead of pretending it worked', async () => {
    const db = libraryDatabase()
    const store = supabaseStore(db.client)
    db.failNext('books', 'select', { message: 'JWT expired' })
    await expect(store.load()).rejects.toThrow('JWT expired')
    db.failNext('books', 'insert', { message: 'permission denied for table books' })
    await expect(store.addBook(bookInput())).rejects.toThrow('permission denied')
    db.failNext('checked_out_books', 'select', { message: 'function not found' })
    await expect(store.loadPublic!()).rejects.toThrow('function not found')
  })
})

describe('publicViewMissing (a visitor is asked to sign in only when there is no public library to show)', () => {
  const visitorLoadError = async (table: string, error: { message: string; code?: string }) => {
    const db = libraryDatabase()
    db.failNext(table, 'select', error)
    return supabaseStore(db.client).loadPublic!().then(
      () => null,
      (e: Error) => e,
    )
  }

  it.each([
    ['visitors can’t read the books', 'books', '42501'],
    ['there’s no list of checked-out books', 'checked_out_books', 'PGRST202'],
  ])('yes when %s', async (_case, table, code) => {
    expect(publicViewMissing(await visitorLoadError(table, { message: 'nope', code }))).toBe(true)
  })

  it.each(['books', 'checked_out_books'])('no when the connection drops while reading %s, with a plain message', async (table) => {
    const error = await visitorLoadError(table, { message: 'TypeError: Failed to fetch', code: '' })
    expect(error?.message).toBe('The server didn’t answer. Check your connection and try again.')
    expect(publicViewMissing(error)).toBe(false)
  })

  it('no for any other error', () => {
    expect(publicViewMissing(new Error('JWT expired'))).toBe(false)
    expect(publicViewMissing(undefined)).toBe(false)
  })
})

describe('demo store: beyond the shared contract', () => {
  it('refuses changes to a book, loan or borrowed book that isn’t there', async () => {
    const store = demoStore()
    await expect(store.updateBook('gone', bookInput({ title: 'New' }))).rejects.toThrow('Book not found.')
    await expect(store.checkOut('gone', loanInput)).rejects.toThrow('Book not found.')
    await expect(store.returnLoan('gone', '2026-10-25')).rejects.toThrow('Loan not found.')
    await expect(store.giveBack('gone', '2026-10-25')).rejects.toThrow('Borrowed book not found.')
  })

  it('keeps the same sample books on the next visit, until it’s reset', async () => {
    const first = await demoStore().load()
    expect(await demoStore().load()).toEqual(first)
    await demoStore().deleteBook(first.books[0].id)
    expect((await demoStore().load()).books).toHaveLength(5)
    resetDemo()
    expect((await demoStore().load()).books).toHaveLength(6)
  })

  it('makes ids without crypto.randomUUID, which browsers leave out over plain HTTP', async () => {
    const { getRandomValues } = crypto
    vi.stubGlobal('crypto', { getRandomValues: getRandomValues.bind(crypto) })
    const store = demoStore()
    const ids = [await store.addBorrowing(borrowingInput()), await store.addBorrowing(borrowingInput())].map((b) => b.id)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(ids[0]).not.toBe(ids[1])
  })
})

describe('demo store: when browser storage misbehaves', () => {
  it('starts with sample books when nothing is saved yet', async () => {
    const { books, loans, borrowings } = await demoStore().load()
    expect(books).toHaveLength(6)
    expect(loans.length).toBeGreaterThan(0)
    expect(borrowings.length).toBeGreaterThan(0)
  })

  it('keeps a library saved before borrowing existed, with no borrowings yet', async () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ books: [], loans: [] }))
    const store = demoStore()
    expect((await store.load()).borrowings).toEqual([])
    const added = await store.addBorrowing(borrowingInput())
    expect((await store.load()).borrowings).toEqual([added])
  })

  it('keeps books saved before reading status existed, with no status yet', async () => {
    const { readingStatus: _, ...old } = { ...bookInput(), id: 'b1', createdAt: '2026-01-01' }
    storage.setItem(STORAGE_KEY, JSON.stringify({ books: [old], loans: [] }))
    expect((await demoStore().load()).books).toEqual([{ ...old, readingStatus: null }])
  })

  it('keeps books saved before reading dates existed, with no dates yet', async () => {
    const { startedOn: _s, finishedOn: _f, ...old } = { ...bookInput(), id: 'b1', createdAt: '2026-01-01' }
    storage.setItem(STORAGE_KEY, JSON.stringify({ books: [old], loans: [] }))
    expect((await demoStore().load()).books).toEqual([{ ...old, startedOn: null, finishedOn: null }])
  })

  it('recovers with sample books instead of crashing when the saved data is corrupt', async () => {
    storage.setItem(STORAGE_KEY, '{not json')
    expect((await demoStore().load()).books).toHaveLength(6)
    storage.setItem(STORAGE_KEY, JSON.stringify({ books: 'oops' }))
    expect((await demoStore().load()).books).toHaveLength(6)
  })

  it('keeps working for this visit when storage is full', async () => {
    // Arrange
    storage.setItem(STORAGE_KEY, JSON.stringify({ books: [], loans: [] }))
    const store = demoStore()
    storage.failWrites = true

    // Act
    const added = await store.addBook(bookInput())
    const second = await store.addBook(bookInput({ title: 'Survivor', isbn: null }))

    // Assert: both books are kept in memory, and nothing older overwrote them
    expect((await store.load()).books.map((b) => b.id)).toEqual([second.id, added.id])
  })

  it('works when storage is blocked entirely (for example, strict privacy settings)', async () => {
    storage.failReads = true
    storage.failWrites = true
    const store = demoStore()
    // The sample library loads (it already has Matilda), so add a book it doesn't have.
    const added = await store.addBook(bookInput({ title: 'Survivor', isbn: null }))
    expect((await store.load()).books).toContainEqual(added)
  })

  it('picks up a book another tab saved, instead of overwriting it', async () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ books: [], loans: [] }))
    const thisTab = demoStore()
    const otherTab = demoStore()

    await otherTab.addBook(bookInput({ title: 'From the other tab', isbn: null }))
    await thisTab.addBook(bookInput({ title: 'From this tab', isbn: '9780140327595' }))

    expect((await thisTab.load()).books.map((b) => b.title).sort()).toEqual(['From the other tab', 'From this tab'])
  })
})

describe('Supabase store: more than one library (supabase/update-2026-12-libraries.sql)', () => {
  const aryn = '11111111-1111-1111-1111-111111111111'
  const cynthia = '22222222-2222-2222-2222-222222222222'
  const libraries = [
    { owner_id: aryn, handle: 'aryn', name: 'Aryn’s Library', home: true },
    { owner_id: cynthia, handle: 'cynthia', name: 'Cynthia’s Library', home: false },
  ]
  const book = (id: string, owner: string, title: string) => ({
    id,
    owner_id: owner,
    title,
    author: '',
    isbn: null,
    genre: '',
    year: null,
    pages: null,
    cover_color: 'pink',
    cover_pattern: 'plain',
    reading_status: null,
    notes: '',
    acquired_on: '2026-12-01',
    created_at: `2026-12-01T00:00:0${id.length}Z`,
  })

  function twoLibraries() {
    const outFor: Record<string, unknown>[] = []
    const db = fakeSupabase({
      userId: aryn,
      functions: {
        library_for: ({ library_handle }) =>
          libraries.filter((l) => (library_handle === null ? l.home : l.handle === String(library_handle).toLowerCase())).map(({ owner_id, name }) => ({ owner_id, name })),
        checked_out_books: (args) => {
          outFor.push(args)
          return args.library_owner === cynthia ? [{ book_id: 'c1', loaned_on: '2026-12-02', due_on: null }] : []
        },
      },
    })
    // Every library's books are public, so a signed-in owner can read other people's books too.
    db.tables.set('books', [book('a1', aryn, 'Matilda'), book('c1', cynthia, 'Beloved'), book('c2', cynthia, 'Kindred')])
    return { db, outFor }
  }

  it('finds the library at an address, and the site owner’s at the root', async () => {
    const store = supabaseStore(twoLibraries().db.client)
    expect(await store.findLibrary!(null)).toEqual({ ownerId: aryn, name: 'Aryn’s Library' })
    expect(await store.findLibrary!('cynthia')).toEqual({ ownerId: cynthia, name: 'Cynthia’s Library' })
    expect(await store.findLibrary!('nobody')).toBeNull()
  })

  it('an owner’s library has only their own books', async () => {
    const { books } = await supabaseStore(twoLibraries().db.client).load(aryn)
    expect(books.map((b) => b.title)).toEqual(['Matilda'])
  })

  it('visitors see only the library at the address, and which of its books are out', async () => {
    const { db, outFor } = twoLibraries()
    const { books, loans } = await supabaseStore(db.client).loadPublic!(cynthia)
    expect(books.map((b) => b.title).sort()).toEqual(['Beloved', 'Kindred'])
    expect(outFor).toEqual([{ library_owner: cynthia }])
    expect(loans).toEqual([expect.objectContaining({ bookId: 'c1', borrower: '' })])
  })

  it('before the update is run, the root is the one library, named in config.ts', async () => {
    const db = fakeSupabase()
    db.failNext('library_for', 'select', { message: 'Could not find the function public.library_for', code: 'PGRST202' })
    expect(await supabaseStore(db.client).findLibrary!(null)).toEqual({ ownerId: null, name: 'Aryn’s Library' })
    db.failNext('library_for', 'select', { message: 'Could not find the function public.library_for', code: 'PGRST202' })
    expect(await supabaseStore(db.client).findLibrary!('cynthia')).toBeNull()
  })

  it('lists every library, the site owner’s first', async () => {
    const db = fakeSupabase({
      functions: {
        library_list: () => [
          { path: '', name: 'Aryn’s Library' },
          { path: 'cynthia', name: 'Cynthia’s Library' },
        ],
      },
    })
    expect(await supabaseStore(db.client).listLibraries!()).toEqual([
      { path: '', name: 'Aryn’s Library' },
      { path: 'cynthia', name: 'Cynthia’s Library' },
    ])
  })

  it('lists no libraries before the list update is run, and passes other errors on', async () => {
    const db = fakeSupabase()
    db.failNext('library_list', 'select', { message: 'Could not find the function public.library_list', code: 'PGRST202' })
    expect(await supabaseStore(db.client).listLibraries!()).toEqual([])
    db.failNext('library_list', 'select', { message: 'JWT expired', code: 'PGRST301' })
    await expect(supabaseStore(db.client).listLibraries!()).rejects.toThrow('JWT expired')
  })

  it('puts someone on the waitlist by name and email, and nothing else', async () => {
    const calls: Record<string, unknown>[] = []
    const db = fakeSupabase({ functions: { request_library: (args) => void calls.push(args) } })
    await supabaseStore(db.client).requestLibrary!('Dana Reed', 'dana@example.com')
    expect(calls).toEqual([{ requester_name: 'Dana Reed', requester_email: 'dana@example.com' }])
  })

  it('explains a waitlist that isn’t set up, a refused sign-up, and a busy hour', async () => {
    const db = fakeSupabase()
    const store = supabaseStore(db.client)
    db.failNext('request_library', 'select', { message: 'Could not find the function public.request_library', code: 'PGRST202' })
    await expect(store.requestLibrary!('Dana', 'dana@example.com')).rejects.toThrow('The waitlist isn’t open yet. Check back soon.')
    db.failNext('request_library', 'select', { message: 'permission denied for function request_library', code: '42501' })
    await expect(store.requestLibrary!('Dana', 'dana@example.com')).rejects.toThrow('The waitlist isn’t open yet. Check back soon.')
    db.failNext('request_library', 'select', { message: 'new row violates check constraint "library_requests_email_check"', code: '23514' })
    await expect(store.requestLibrary!('Dana', 'dana@example')).rejects.toThrow('Check your name and email and try again.')
    db.failNext('request_library', 'select', { message: 'The waitlist is busy right now. Try again in an hour.', code: 'P0001' })
    await expect(store.requestLibrary!('Dana', 'dana@example.com')).rejects.toThrow('The waitlist is busy right now. Try again in an hour.')
  })

  it('lists the waitlist for the site owner, and takes someone off it', async () => {
    const dismissed: unknown[] = []
    const db = fakeSupabase({
      functions: {
        library_requests_list: () => [{ id: 'r1', name: 'Dana Reed', email: 'dana@example.com', created_at: '2026-12-24T18:00:00+00:00' }],
        dismiss_library_request: (args) => void dismissed.push(args),
      },
    })
    const store = supabaseStore(db.client)
    expect(await store.listRequests!()).toEqual([{ id: 'r1', name: 'Dana Reed', email: 'dana@example.com', createdAt: '2026-12-24T18:00:00+00:00' }])
    await store.dismissRequest!('r1')
    expect(dismissed).toEqual([{ request_id: 'r1' }])
  })

  it('shows an empty waitlist before the update is run, and passes other errors on', async () => {
    const db = fakeSupabase()
    const store = supabaseStore(db.client)
    db.failNext('library_requests_list', 'select', { message: 'Could not find the function', code: 'PGRST202' })
    expect(await store.listRequests!()).toEqual([])
    db.failNext('library_requests_list', 'select', { message: 'JWT expired', code: 'PGRST301' })
    await expect(store.listRequests!()).rejects.toThrow('JWT expired')
    db.failNext('dismiss_library_request', 'select', { message: 'JWT expired', code: 'PGRST301' })
    await expect(store.dismissRequest!('r1')).rejects.toThrow('JWT expired')
  })

  it('with the spam check on, a sign-up goes through join-waitlist with its token, and its errors read plainly', async () => {
    const bodies: unknown[] = []
    let answer = { status: 200, body: { ok: true } as Record<string, unknown> }
    const db = fakeSupabase({ edge: { 'join-waitlist': (body) => (bodies.push(body), answer) } })
    const store = supabaseStore(db.client)
    await store.requestLibrary!('Dana', 'dana@example.com', 'token-1')
    expect(bodies).toEqual([{ name: 'Dana', email: 'dana@example.com', token: 'token-1' }])
    answer = { status: 400, body: { error: 'The check didn’t go through. Try it again, then join.' } }
    await expect(store.requestLibrary!('Dana', 'dana@example.com', 'token-2')).rejects.toThrow('The check didn’t go through. Try it again, then join.')
    await expect(supabaseStore(fakeSupabase().client).requestLibrary!('Dana', 'dana@example.com', 'token-3')).rejects.toThrow('The waitlist isn’t open yet. Check back soon.')
  })

  it('Approve sends the person, handle, and name, and returns the new library with its password', async () => {
    const bodies: unknown[] = []
    const made = { handle: 'dana', name: 'Dana’s Library', email: 'dana@example.com', requesterName: 'Dana Reed', password: 'k7pd-x3mq-2hra' }
    const db = fakeSupabase({ edge: { 'approve-library': (body) => (bodies.push(body), { status: 200, body: made }) } })
    expect(await supabaseStore(db.client).approveRequest!('r1', 'dana', 'Dana’s Library')).toEqual(made)
    expect(bodies).toEqual([{ requestId: 'r1', handle: 'dana', name: 'Dana’s Library' }])
  })

  it('Approve passes on the function’s own message, and says how to set it up when it isn’t deployed', async () => {
    const db = fakeSupabase({ edge: { 'approve-library': () => ({ status: 409, body: { error: 'Another library already uses “dana”. Pick a different handle.' } }) } })
    await expect(supabaseStore(db.client).approveRequest!('r1', 'dana', 'Dana’s Library')).rejects.toThrow('Another library already uses “dana”. Pick a different handle.')
    await expect(supabaseStore(fakeSupabase().client).approveRequest!('r1', 'dana', 'D')).rejects.toThrow(/deploy the approve-library function/)
  })

  it('changes the password, and explains the ways Supabase can refuse', async () => {
    const asked: unknown[] = []
    let refuse: { message: string; code?: string } | null = null
    const store = supabaseStore(fakeSupabase({ updateUser: (attributes) => (asked.push(attributes), refuse) }).client)
    await store.changePassword!('a new password')
    expect(asked).toEqual([{ password: 'a new password' }])
    for (const [code, message] of [
      ['same_password', 'That’s already your password. Pick a new one.'],
      ['weak_password', 'Pick a longer password, with a mix of letters and numbers.'],
      ['reauthentication_needed', 'For safety, sign out and sign back in, then change your password.'],
    ]) {
      refuse = { message: 'raw', code }
      await expect(store.changePassword!('a new password')).rejects.toThrow(message)
    }
  })

  it('other lookup errors aren’t mistaken for a missing library', async () => {
    const db = fakeSupabase()
    db.failNext('library_for', 'select', { message: 'JWT expired', code: 'PGRST301' })
    await expect(supabaseStore(db.client).findLibrary!(null)).rejects.toThrow('JWT expired')
  })
})
