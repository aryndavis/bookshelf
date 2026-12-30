import type { Book, Borrowing, LibraryData, LibraryInfo, Loan } from '../lib/types'

export type LibraryAction =
  | { type: 'loaded'; data: LibraryData }
  | { type: 'cleared' }
  | { type: 'book-added'; book: Book }
  | { type: 'book-updated'; book: Book }
  | { type: 'book-deleted'; id: string }
  | { type: 'loan-added'; loan: Loan }
  | { type: 'loan-updated'; loan: Loan }
  | { type: 'borrowing-added'; borrowing: Borrowing }
  | { type: 'borrowing-updated'; borrowing: Borrowing }
  | { type: 'borrowing-deleted'; id: string }

export const emptyLibrary = (): LibraryData => ({ books: [], loans: [], borrowings: [] })

const replace = <T extends { id: string }>(list: T[], next: T) => list.map((x) => (x.id === next.id ? next : x))

/** How each change to the library updates what's on screen. Pure, so it's tested on its own. */
export function libraryReducer(state: LibraryData, action: LibraryAction): LibraryData {
  switch (action.type) {
    case 'loaded':
      return action.data
    case 'cleared':
      return emptyLibrary()
    case 'book-added':
      return { ...state, books: [action.book, ...state.books] }
    case 'book-updated':
      return { ...state, books: replace(state.books, action.book) }
    case 'book-deleted':
      // A book's loans go with it.
      return { ...state, books: state.books.filter((b) => b.id !== action.id), loans: state.loans.filter((l) => l.bookId !== action.id) }
    case 'loan-added':
      return { ...state, loans: [action.loan, ...state.loans] }
    case 'loan-updated':
      return { ...state, loans: replace(state.loans, action.loan) }
    case 'borrowing-added':
      return { ...state, borrowings: [action.borrowing, ...state.borrowings] }
    case 'borrowing-updated':
      return { ...state, borrowings: replace(state.borrowings, action.borrowing) }
    case 'borrowing-deleted':
      return { ...state, borrowings: state.borrowings.filter((b) => b.id !== action.id) }
  }
}

/** The open loan for each checked-out book, keyed by book id. Loans for books that aren't loaded are skipped. */
export function activeLoansFor({ books, loans }: Pick<LibraryData, 'books' | 'loans'>) {
  const bookIds = new Set(books.map((b) => b.id))
  return new Map(loans.filter((l) => !l.returnedOn && bookIds.has(l.bookId)).map((l) => [l.bookId, l]))
}

/**
 * Which library to show before the lookup answers: undefined means wait for it. The root library is known up front
 * (`root`), so its books can load at once. Without a lookup (demo mode), there's only the one library.
 */
export function libraryBeforeLookup(handle: string | null, hasLookup: boolean, root: LibraryInfo): LibraryInfo | undefined {
  if (!hasLookup || handle === null) return root
  return undefined
}

/** The lookup's answer, keeping the library already shown when it's the same one, so its books don't load twice. */
export function afterLookup(shown: LibraryInfo | null | undefined, found: LibraryInfo | null): LibraryInfo | null {
  if (shown && found && shown.ownerId === found.ownerId && shown.name === found.name) return shown
  return found
}
