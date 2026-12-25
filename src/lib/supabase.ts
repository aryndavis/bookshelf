import { createClient, FunctionsFetchError, FunctionsHttpError, FunctionsRelayError, type SupabaseClient } from '@supabase/supabase-js'
import { config } from '../config'
import { DUPLICATE_BOOK } from './books'
import type { ApprovedLibrary, Book, BookInput, Borrowing, BorrowingInput, LibraryInfo, LibraryStore, Loan, LoanInput } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

/** Supabase is used only when both settings are present and the URL is HTTPS. */
export const supabase: SupabaseClient | null =
  url && key && url.startsWith('https://')
    ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
    : null

type BookRow = {
  id: string
  title: string
  author: string
  isbn: string | null
  genre: string
  year: number | null
  pages: number | null
  cover_color: Book['coverColor']
  cover_pattern: Book['coverPattern']
  reading_status: Book['readingStatus']
  started_on: string | null
  finished_on: string | null
  notes: string
  acquired_on: string
  created_at: string
}

type LoanRow = {
  id: string
  book_id: string
  borrower: string
  contact: string
  loaned_on: string
  due_on: string | null
  returned_on: string | null
  notes: string
  created_at: string
}

type BorrowingRow = {
  id: string
  title: string
  author: string
  lender: string
  borrowed_on: string
  due_on: string | null
  returned_on: string | null
  cover_color: Borrowing['coverColor']
  cover_pattern: Borrowing['coverPattern']
  notes: string
  created_at: string
}

const bookColumns = 'id,title,author,isbn,genre,year,pages,cover_color,cover_pattern,reading_status,started_on,finished_on,notes,acquired_on,created_at'
const loanColumns = 'id,book_id,borrower,contact,loaned_on,due_on,returned_on,notes,created_at'
const borrowingColumns = 'id,title,author,lender,borrowed_on,due_on,returned_on,cover_color,cover_pattern,notes,created_at'

const fromBookRow = (r: BookRow): Book => ({
  id: r.id,
  title: r.title,
  author: r.author,
  isbn: r.isbn,
  genre: r.genre,
  year: r.year,
  pages: r.pages,
  coverColor: r.cover_color,
  coverPattern: r.cover_pattern,
  readingStatus: r.reading_status,
  startedOn: r.started_on,
  finishedOn: r.finished_on,
  notes: r.notes,
  acquiredOn: r.acquired_on,
  createdAt: r.created_at,
})

const toBookRow = (b: BookInput) => ({
  title: b.title,
  author: b.author,
  isbn: b.isbn,
  genre: b.genre,
  year: b.year,
  pages: b.pages,
  cover_color: b.coverColor,
  cover_pattern: b.coverPattern,
  reading_status: b.readingStatus,
  started_on: b.startedOn,
  finished_on: b.finishedOn,
  notes: b.notes,
  acquired_on: b.acquiredOn,
})

const fromLoanRow = (r: LoanRow): Loan => ({
  id: r.id,
  bookId: r.book_id,
  borrower: r.borrower,
  contact: r.contact,
  loanedOn: r.loaned_on,
  dueOn: r.due_on,
  returnedOn: r.returned_on,
  notes: r.notes,
  createdAt: r.created_at,
})

const fromBorrowingRow = (r: BorrowingRow): Borrowing => ({
  id: r.id,
  title: r.title,
  author: r.author,
  lender: r.lender,
  borrowedOn: r.borrowed_on,
  dueOn: r.due_on,
  returnedOn: r.returned_on,
  coverColor: r.cover_color,
  coverPattern: r.cover_pattern,
  notes: r.notes,
  createdAt: r.created_at,
})

const toBorrowingRow = (b: BorrowingInput) => ({
  title: b.title,
  author: b.author,
  lender: b.lender,
  borrowed_on: b.borrowedOn,
  due_on: b.dueOn,
  cover_color: b.coverColor,
  cover_pattern: b.coverPattern,
  notes: b.notes,
})

const messageFor = (error: { message: string; code?: string }) => {
  // Unique rules: one open loan per book (schema.sql) and one copy of each book (update-2026-12.sql).
  if (error.code === '23505') return error.message.includes('books_one_') ? DUPLICATE_BOOK : 'That book is already checked out.'
  // supabase-js reports a request that never reached the server with an empty code and the browser's own wording.
  if (error.code === '') return 'The server didn’t answer. Check your connection and try again.'
  return error.message
}

/** A Supabase error in plain words, keeping its code (from Postgres or PostgREST). */
const friendly = (error: { message: string; code?: string }) => Object.assign(new Error(messageFor(error)), { code: error.code })

// What a visitor's load fails with until supabase/public-view.sql has been run: no permission to read the books, or
// no checked_out_books function.
const NO_PUBLIC_VIEW = ['42501', 'PGRST202']

/** Whether loading failed because the public view isn't set up, rather than a dropped connection or an outage. */
export const publicViewMissing = (error: unknown) => NO_PUBLIC_VIEW.includes((error as { code?: string } | null)?.code ?? '')

// Supabase returns at most 1000 rows per request by default, so read whole tables page by page.
const PAGE_SIZE = 1000

async function selectAll<Row>(client: SupabaseClient, table: string, columns: string, newestFirst: string, ownerId?: string | null): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    const all = client.from(table).select(columns, { count: 'exact' })
    // Every library's books are public, so a load for one library names whose books it wants.
    const { data, error, count } = await (ownerId ? all.eq('owner_id', ownerId) : all)
      .order(newestFirst, { ascending: false })
      .order('id') // tie-breaker so pages don't overlap or skip rows
      .range(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw friendly(error)
    rows.push(...(data as unknown as Row[]))
    // Stop on the total, not on a short page: the project's "Max rows" setting can make every page shorter than PAGE_SIZE.
    if (data.length === 0 || rows.length >= (count ?? 0)) return rows
  }
}

const loadBooks = (client: SupabaseClient, ownerId?: string | null) => selectAll<BookRow>(client, 'books', bookColumns, 'created_at', ownerId)
const loadBorrowings = async (client: SupabaseClient) =>
  (await selectAll<BorrowingRow>(client, 'borrowings', borrowingColumns, 'borrowed_on')).map(fromBorrowingRow)

/**
 * An Edge Function's error in words: its own { error } message when it sent one, or `missing` when the function
 * isn't deployed.
 */
async function edgeError(error: unknown, missing: string): Promise<Error> {
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response
    if (response.status === 404) return new Error(missing)
    const body = (await response.json().catch(() => null)) as { error?: unknown } | null
    if (typeof body?.error === 'string') return new Error(body.error)
  }
  if (error instanceof FunctionsFetchError || error instanceof FunctionsRelayError) return new Error('Couldn’t reach Supabase. Check your connection and try again.')
  return new Error('Something went wrong. Try again in a minute.')
}

export function supabaseStore(client: SupabaseClient): LibraryStore {
  return {
    async load(ownerId) {
      const [books, loans, borrowings] = await Promise.all([
        loadBooks(client, ownerId),
        selectAll<LoanRow>(client, 'loans', loanColumns, 'loaned_on'),
        loadBorrowings(client),
      ])
      return { books: books.map(fromBookRow), loans: loans.map(fromLoanRow), borrowings }
    },
    async loadPublic(ownerId) {
      const [books, out] = await Promise.all([
        loadBooks(client, ownerId),
        ownerId ? client.rpc('checked_out_books', { library_owner: ownerId }) : client.rpc('checked_out_books'),
      ])
      if (out.error) throw friendly(out.error)
      const loans = (out.data as { book_id: string; loaned_on: string; due_on: string | null }[]).map((row): Loan => ({
        id: `public-${row.book_id}`,
        bookId: row.book_id,
        borrower: '',
        contact: '',
        loanedOn: row.loaned_on,
        dueOn: row.due_on,
        returnedOn: null,
        notes: '',
        createdAt: row.loaned_on,
      }))
      return { books: books.map(fromBookRow), loans, borrowings: [] }
    },
    async findLibrary(handle) {
      const { data, error } = await client.rpc('library_for', { library_handle: handle })
      if (error) {
        // No libraries table yet: the site owner's library is the only one, named in config.ts.
        if (error.code === 'PGRST202') return handle === null ? { ownerId: null, name: config.libraryName } : null
        throw friendly(error)
      }
      const row = (data as { owner_id: string; name: string }[])[0]
      return row ? ({ ownerId: row.owner_id, name: row.name } satisfies LibraryInfo) : null
    },
    async listLibraries() {
      const { data, error } = await client.rpc('library_list')
      if (error) {
        // Before update-2026-12-library-list.sql is run, there's no list to show.
        if (error.code === 'PGRST202') return []
        throw friendly(error)
      }
      return data as { path: string; name: string }[]
    },
    async requestLibrary(name, email, turnstileToken) {
      // With the spam check on, sign-ups go through the join-waitlist Edge Function, which checks the token first.
      if (turnstileToken !== undefined) {
        const { error } = await client.functions.invoke('join-waitlist', { body: { name, email, token: turnstileToken } })
        if (error) throw await edgeError(error, 'The waitlist isn’t open yet. Check back soon.')
        return
      }
      const { error } = await client.rpc('request_library', { requester_name: name, requester_email: email })
      if (!error) return
      // Before update-2026-12-waitlist.sql is run (or without its grant) there's no waitlist; a check constraint means the name or email didn't pass.
      if (error.code === 'PGRST202' || error.code === '42501') throw new Error('The waitlist isn’t open yet. Check back soon.')
      if (error.code === '23514') throw new Error('Check your name and email and try again.')
      throw friendly(error)
    },
    async listRequests() {
      const { data, error } = await client.rpc('library_requests_list')
      if (error) {
        if (error.code === 'PGRST202') return []
        throw friendly(error)
      }
      return (data as { id: string; name: string; email: string; created_at: string }[]).map((row) => ({ id: row.id, name: row.name, email: row.email, createdAt: row.created_at }))
    },
    async approveRequest(id, handle, name) {
      const { data, error } = await client.functions.invoke('approve-library', { body: { requestId: id, handle, name } })
      if (error) throw await edgeError(error, 'Approve isn’t set up yet: deploy the approve-library function (see the README).')
      return data as ApprovedLibrary
    },
    async changePassword(password) {
      const { error } = await client.auth.updateUser({ password })
      if (!error) return
      const code = (error as { code?: string }).code
      if (code === 'same_password') throw new Error('That’s already your password. Pick a new one.')
      if (code === 'weak_password') throw new Error('Pick a longer password, with a mix of letters and numbers.')
      if (code === 'reauthentication_needed') throw new Error('For safety, sign out and sign back in, then change your password.')
      throw friendly(error)
    },
    async dismissRequest(id) {
      const { error } = await client.rpc('dismiss_library_request', { request_id: id })
      if (error) throw friendly(error)
    },
    async myLibrary() {
      const { data, error } = await client.rpc('my_library')
      return error ? null : ((data as string | null) ?? null)
    },
    async addBook(input) {
      const { data, error } = await client.from('books').insert(toBookRow(input)).select(bookColumns).single()
      if (error) throw friendly(error)
      return fromBookRow(data as BookRow)
    },
    async updateBook(id, input) {
      const { data, error } = await client.from('books').update(toBookRow(input)).eq('id', id).select(bookColumns).single()
      if (error) throw friendly(error)
      return fromBookRow(data as BookRow)
    },
    async deleteBook(id) {
      const { error } = await client.from('books').delete().eq('id', id)
      if (error) throw friendly(error)
    },
    async checkOut(bookId, input: LoanInput) {
      const row = { book_id: bookId, borrower: input.borrower, contact: input.contact, loaned_on: input.loanedOn, due_on: input.dueOn, notes: input.notes }
      const { data, error } = await client.from('loans').insert(row).select(loanColumns).single()
      if (error) throw friendly(error)
      return fromLoanRow(data as LoanRow)
    },
    async returnLoan(loanId, returnedOn) {
      // Only an open loan can be checked in, so a stale screen can't overwrite an earlier return date.
      const { data, error } = await client
        .from('loans')
        .update({ returned_on: returnedOn })
        .eq('id', loanId)
        .is('returned_on', null)
        .select(loanColumns)
        .maybeSingle()
      if (error) throw friendly(error)
      if (!data) throw new Error('That book was already checked back in.')
      return fromLoanRow(data as LoanRow)
    },
    async addBorrowing(input) {
      const { data, error } = await client.from('borrowings').insert(toBorrowingRow(input)).select(borrowingColumns).single()
      if (error) throw friendly(error)
      return fromBorrowingRow(data as BorrowingRow)
    },
    async giveBack(borrowingId, returnedOn) {
      const { data, error } = await client
        .from('borrowings')
        .update({ returned_on: returnedOn })
        .eq('id', borrowingId)
        .is('returned_on', null)
        .select(borrowingColumns)
        .maybeSingle()
      if (error) throw friendly(error)
      if (!data) throw new Error('That book was already given back.')
      return fromBorrowingRow(data as BorrowingRow)
    },
    async deleteBorrowing(borrowingId) {
      const { error } = await client.from('borrowings').delete().eq('id', borrowingId)
      if (error) throw friendly(error)
    },
  }
}
