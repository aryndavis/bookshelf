export const COVER_COLORS = ['pink', 'peach', 'yellow', 'mint', 'sky', 'lilac', 'wine', 'navy', 'forest', 'cream'] as const
export const COVER_PATTERNS = ['plain', 'stripes', 'dots', 'stars', 'hearts', 'checks', 'waves'] as const

export const READING_STATUSES = ['to-read', 'reading', 'read'] as const
export type ReadingStatus = (typeof READING_STATUSES)[number]

export type CoverColor = (typeof COVER_COLORS)[number]
export type CoverPattern = (typeof COVER_PATTERNS)[number]

export interface Book {
  id: string
  title: string
  author: string
  isbn: string | null
  genre: string
  year: number | null
  pages: number | null
  coverColor: CoverColor
  coverPattern: CoverPattern
  /** Null for books added before reading status existed, until it's set. */
  readingStatus: ReadingStatus | null
  /** ISO dates (YYYY-MM-DD) I started and finished reading it, if I want to track them. */
  startedOn: string | null
  finishedOn: string | null
  notes: string
  /** ISO date (YYYY-MM-DD) the book joined the library. */
  acquiredOn: string
  createdAt: string
}

export type BookInput = Omit<Book, 'id' | 'createdAt'>

export interface Loan {
  id: string
  bookId: string
  borrower: string
  contact: string
  loanedOn: string
  dueOn: string | null
  returnedOn: string | null
  notes: string
  createdAt: string
}

export type LoanInput = Pick<Loan, 'borrower' | 'contact' | 'loanedOn' | 'dueOn' | 'notes'>

/** A book you're borrowing from someone else. It isn't in the catalog, so it carries its own title and cover. */
export interface Borrowing {
  id: string
  title: string
  author: string
  /** Who or where it's from: a friend, the public library. */
  lender: string
  borrowedOn: string
  dueOn: string | null
  returnedOn: string | null
  coverColor: CoverColor
  coverPattern: CoverPattern
  notes: string
  createdAt: string
}

export type BorrowingInput = Omit<Borrowing, 'id' | 'returnedOn' | 'createdAt'>

export interface LibraryData {
  books: Book[]
  loans: Loan[]
  /** Books lent to the owner (always empty for visitors). */
  borrowings: Borrowing[]
}

/** One person's library, as found from its address. */
export interface LibraryInfo {
  /** Whose library it is. Null when the database has no libraries table yet (supabase/update-2026-12-libraries.sql). */
  ownerId: string | null
  /** "Aryn’s Library" */
  name: string
}

/** Someone on the waitlist for a library of their own. */
export interface LibraryRequest {
  id: string
  name: string
  email: string
  /** When they signed up (ISO timestamp). */
  createdAt: string
}

/** A library Approve just created, with the one-time password to send its new owner. */
export interface ApprovedLibrary {
  handle: string
  name: string
  email: string
  /** The name they gave on the waitlist. */
  requesterName: string
  password: string
}

/** Where the library's data lives: Supabase in real use, or this browser in demo mode. */
export interface LibraryStore {
  /** The signed-in owner's library. With `ownerId`, only that person's books (others' public books are left out). */
  load(ownerId?: string | null): Promise<LibraryData>
  /**
   * What visitors can see of a library (the site owner's when `ownerId` is left out): its books, and which are
   * checked out. Those loans have no borrower, contact or notes, and borrowings stay private. Not available in demo mode.
   */
  loadPublic?(ownerId?: string | null): Promise<LibraryData>
  /** The library at an address (null `handle`: the site owner's), or null when there isn't one. Not in demo mode. */
  findLibrary?(handle: string | null): Promise<LibraryInfo | null>
  /** Every library, the site owner's first: its path ('' for the root, otherwise its handle) and name. Not in demo mode. */
  listLibraries?(): Promise<{ path: string; name: string }[]>
  /**
   * Puts someone on the waitlist for a library. Only adds their name and email to a list for the site owner; nothing is
   * created. Signing up twice with the same email is quietly ignored. Not in demo mode.
   */
  requestLibrary?(name: string, email: string, turnstileToken?: string): Promise<void>
  /** The waitlist, oldest first. Empty for anyone but the site owner. Not in demo mode. */
  listRequests?(): Promise<LibraryRequest[]>
  /** Takes someone off the waitlist. Only works for the site owner. Not in demo mode. */
  dismissRequest?(id: string): Promise<void>
  /**
   * Says yes to someone on the waitlist: creates their account (with a one-time password), their library at
   * `handle`, and takes them off the list. Site owner only. Needs the approve-library Edge Function. Not in demo mode.
   */
  approveRequest?(id: string, handle: string, name: string): Promise<ApprovedLibrary>
  /** Changes the signed-in librarian's password. Not in demo mode. */
  changePassword?(password: string): Promise<void>
  /** The signed-in person's own library: '' for the site owner's, its handle for anyone else's, null if they have none. */
  myLibrary?(): Promise<string | null>
  addBook(input: BookInput): Promise<Book>
  updateBook(id: string, input: BookInput): Promise<Book>
  deleteBook(id: string): Promise<void>
  checkOut(bookId: string, input: LoanInput): Promise<Loan>
  returnLoan(loanId: string, returnedOn: string): Promise<Loan>
  addBorrowing(input: BorrowingInput): Promise<Borrowing>
  /** Marks it given back. Like returnLoan, refuses one that's already back. */
  giveBack(borrowingId: string, returnedOn: string): Promise<Borrowing>
  deleteBorrowing(borrowingId: string): Promise<void>
}
