import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { demoStore, STORAGE_KEY } from '../lib/demoStore'
import { publicViewMissing, supabase, supabaseStore } from '../lib/supabase'
import type { Book, BookInput, Borrowing, BorrowingInput, Loan, LoanInput } from '../lib/types'
import { activeLoansFor, emptyLibrary, libraryReducer } from './libraryData'
import { useAuthSession } from './useAuthSession'

// 'signed-out' only happens when the public view isn't set up (supabase/public-view.sql not run yet):
// then the app falls back to asking for a login before showing anything.
type Status = 'loading' | 'signed-out' | 'ready' | 'error'

interface LibraryValue {
  /** 'cloud' when Supabase is configured; 'demo' keeps data in this browser. */
  mode: 'cloud' | 'demo'
  status: Status
  /** True when the owner is signed in (or in demo mode). Visitors can only look. */
  canEdit: boolean
  error: string | null
  userEmail: string | null
  books: Book[]
  loans: Loan[]
  /** The open loan for each checked-out book, keyed by book id. */
  activeLoans: Map<string, Loan>
  /** Books you're borrowing from others (owner only). */
  borrowings: Borrowing[]
  reload: () => void
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  addBook: (input: BookInput) => Promise<Book>
  updateBook: (id: string, input: BookInput) => Promise<Book>
  deleteBook: (id: string) => Promise<void>
  checkOut: (bookId: string, input: LoanInput) => Promise<Loan>
  returnLoan: (loanId: string, returnedOn: string) => Promise<Loan>
  addBorrowing: (input: BorrowingInput) => Promise<Borrowing>
  giveBack: (borrowingId: string, returnedOn: string) => Promise<Borrowing>
  deleteBorrowing: (borrowingId: string) => Promise<void>
}

const LibraryContext = createContext<LibraryValue | null>(null)

export function LibraryProvider({ children }: { children: ReactNode }) {
  const mode = supabase ? 'cloud' : 'demo'
  const store = useMemo(() => (supabase ? supabaseStore(supabase) : demoStore()), [])
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string | null>(null)
  const [library, dispatch] = useReducer(libraryReducer, undefined, emptyLibrary)
  const { books, loans, borrowings } = library

  // Bumped on every load and whenever the signed-in person changes, so a slow response can't land afterwards.
  const loadRun = useRef(0)

  const session = useAuthSession(supabase, () => {
    // Signed in, out, or as someone else: show the loading screen, and clear right away so nothing from the
    // previous view stays on screen. Bumping loadRun drops anything still in flight.
    loadRun.current++
    dispatch({ type: 'cleared' })
    setError(null)
    setStatus('loading')
  })
  const userId = session?.user.id
  const checkingLogin = session === undefined
  const signedIn = mode === 'demo' || Boolean(userId)

  // Fetches the library. Whatever starts a load (signing in or out, or Try again) shows the loading screen;
  // this only fills in the result.
  const fetchLibrary = useCallback(
    (asVisitor: boolean) => {
      const run = ++loadRun.current
      const request = asVisitor ? (store.loadPublic?.() ?? Promise.reject(new Error('No public view'))) : store.load()
      request
        .then((data) => {
          if (run !== loadRun.current) return
          dispatch({ type: 'loaded', data })
          setStatus('ready')
        })
        .catch((e: Error) => {
          if (run !== loadRun.current) return
          if (asVisitor && publicViewMissing(e)) {
            // The public view isn't set up yet, so ask for a login like before.
            dispatch({ type: 'cleared' })
            return setStatus('signed-out')
          }
          setError(e.message)
          setStatus('error')
        })
    },
    [store],
  )

  // Demo mode: when another tab saves, quietly pick up its changes (no loading screen) so this tab
  // doesn't show stale books or loans.
  useEffect(() => {
    if (mode !== 'demo') return
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      const run = loadRun.current
      store
        .load()
        .then((data) => {
          if (run === loadRun.current) dispatch({ type: 'loaded', data })
        })
        .catch(() => {
          // Keep showing what we have; the next change or reload will pick up the latest copy.
        })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [mode, store])

  useEffect(() => {
    if (checkingLogin) return
    // Signed out: show the public, read-only library.
    fetchLibrary(!signedIn)
    // Keyed on the user id, so token refreshes don't trigger a reload.
  }, [checkingLogin, signedIn, userId, fetchLibrary])

  const activeLoans = useMemo(() => activeLoansFor({ books, loans }), [books, loans])

  // A change that finishes after sign-out (or a switch to another user) must not land in the next library.
  const commit = async <T,>(change: Promise<T>, apply: (result: T) => void) => {
    const run = loadRun.current
    const result = await change
    if (run === loadRun.current) apply(result)
    return result
  }

  const value: LibraryValue = {
    mode,
    status,
    canEdit: signedIn,
    error,
    userEmail: session?.user.email ?? null,
    books,
    loans,
    activeLoans,
    borrowings,
    reload: () => {
      setError(null)
      setStatus('loading')
      fetchLibrary(!signedIn)
    },
    async signIn(email, password) {
      if (!supabase) return
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
      if (authError) throw new Error(authError.message === 'Invalid login credentials' ? 'That email and password don’t match.' : authError.message)
    },
    async signOut() {
      // Signs out on every device. If Supabase can't be reached (e.g. offline), supabase-js still clears
      // the session on this device.
      await supabase?.auth.signOut()
    },
    addBook: (input) => commit(store.addBook(input), (book) => dispatch({ type: 'book-added', book })),
    updateBook: (id, input) => commit(store.updateBook(id, input), (book) => dispatch({ type: 'book-updated', book })),
    deleteBook: (id) => commit(store.deleteBook(id), () => dispatch({ type: 'book-deleted', id })),
    checkOut: (bookId, input) => commit(store.checkOut(bookId, input), (loan) => dispatch({ type: 'loan-added', loan })),
    returnLoan: (loanId, returnedOn) => commit(store.returnLoan(loanId, returnedOn), (loan) => dispatch({ type: 'loan-updated', loan })),
    addBorrowing: (input) => commit(store.addBorrowing(input), (borrowing) => dispatch({ type: 'borrowing-added', borrowing })),
    giveBack: (borrowingId, returnedOn) => commit(store.giveBack(borrowingId, returnedOn), (borrowing) => dispatch({ type: 'borrowing-updated', borrowing })),
    deleteBorrowing: (borrowingId) => commit(store.deleteBorrowing(borrowingId), () => dispatch({ type: 'borrowing-deleted', id: borrowingId })),
  }

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary() {
  const value = useContext(LibraryContext)
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider')
  return value
}
