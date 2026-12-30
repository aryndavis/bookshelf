import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { config } from '../config'
import { demoStore, STORAGE_KEY } from '../lib/demoStore'
import { publicViewMissing, supabase, supabaseStore } from '../lib/supabase'
import type { ApprovedLibrary, Book, BookInput, Borrowing, BorrowingInput, LibraryInfo, LibraryRequest, Loan, LoanInput } from '../lib/types'
import { activeLoansFor, afterLookup, emptyLibrary, libraryBeforeLookup, libraryReducer } from './libraryData'
import { useAuthSession } from './useAuthSession'

// 'signed-out' only happens when the public view isn't set up (supabase/public-view.sql not run yet):
// then the app falls back to asking for a login before showing anything. 'missing': no library at this address.
type Status = 'loading' | 'signed-out' | 'ready' | 'error' | 'missing'

interface LibraryValue {
  /** 'cloud' when Supabase is configured; 'demo' keeps data in this browser. */
  mode: 'cloud' | 'demo'
  status: Status
  /** "Aryn’s Library" */
  libraryName: string
  /** True when this library's owner is signed in (or in demo mode). Visitors can only look. */
  canEdit: boolean
  /** Signed in, but as the owner of a different library: they see this one as a visitor. */
  signedInElsewhere: boolean
  /** Where that person's own library is ('' for the site owner's), once known. */
  ownLibraryPath: string | null
  /** This library's path: '' at the root, otherwise its handle. */
  libraryPath: string
  /** Every library on the site (undefined in demo mode, where there's only this one). */
  listLibraries?: () => Promise<{ path: string; name: string }[]>
  /** The waitlist for new libraries (undefined in demo mode). See LibraryStore. */
  requestLibrary?: (name: string, email: string) => Promise<void>
  listRequests?: () => Promise<LibraryRequest[]>
  dismissRequest?: (id: string) => Promise<void>
  approveRequest?: (id: string, handle: string, name: string) => Promise<ApprovedLibrary>
  changePassword?: (password: string) => Promise<void>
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

/** `handle` picks the library from the address (null: the site owner's, at the root). */
export function LibraryProvider({ handle, children }: { handle: string | null; children: ReactNode }) {
  const mode = supabase ? 'cloud' : 'demo'
  const store = useMemo(() => (supabase ? supabaseStore(supabase) : demoStore()), [])
  // Which library this is: undefined while looking it up, null when there's none at this address.
  // Demo mode has just the one library, in this browser.
  // The root library is known up front, so its books start loading while the lookup checks it.
  const [found, setFound] = useState<LibraryInfo | null | undefined>(() =>
    libraryBeforeLookup(handle, Boolean(store.findLibrary), { ownerId: store.findLibrary ? config.siteOwnerId : null, name: config.libraryName }),
  )
  // Bumped by Try again when the lookup itself failed.
  const [lookups, setLookups] = useState(0)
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
    // If finding the library failed, nothing would load after this: look it up again.
    if (found === undefined) setLookups((n) => n + 1)
  })
  const userId = session?.user.id
  const checkingLogin = session === undefined
  // Without a libraries table (ownerId null), whoever can sign in is the owner, as before.
  const canEdit = mode === 'demo' || (Boolean(userId) && (found?.ownerId == null || found.ownerId === userId))
  const signedInElsewhere = mode === 'cloud' && Boolean(userId) && !canEdit && Boolean(found)
  const [ownLibrary, setOwnLibrary] = useState<{ userId: string; path: string | null }>()

  useEffect(() => {
    if (!store.findLibrary) return
    let current = true
    store.findLibrary(handle).then(
      (library) => current && setFound((shown) => afterLookup(shown, library)),
      (e: Error) => {
        if (!current) return
        setError(e.message)
        setStatus('error')
      },
    )
    return () => {
      current = false
    }
  }, [store, handle, lookups])

  useEffect(() => {
    if (found) document.title = found.name
  }, [found])

  // Someone signed in to another library: find theirs, so the sign-in card can send them there.
  useEffect(() => {
    if (!signedInElsewhere || !userId || !store.myLibrary) return
    let current = true
    store.myLibrary().then((path) => current && setOwnLibrary({ userId, path }))
    return () => {
      current = false
    }
  }, [signedInElsewhere, userId, store])

  // Fetches the library. Whatever starts a load (signing in or out, or Try again) shows the loading screen;
  // this only fills in the result.
  const fetchLibrary = useCallback(
    (asVisitor: boolean) => {
      const run = ++loadRun.current
      const ownerId = found?.ownerId
      const request = asVisitor ? (store.loadPublic?.(ownerId) ?? Promise.reject(new Error('No public view'))) : store.load(ownerId)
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
    [store, found],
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
    if (checkingLogin || !found) return
    // Signed out, or signed in to another library: show the public, read-only library.
    fetchLibrary(!canEdit)
    // Keyed on the user id, so token refreshes don't trigger a reload.
  }, [checkingLogin, canEdit, userId, found, fetchLibrary])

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
    status: found === null ? 'missing' : status,
    libraryName: found?.name ?? config.libraryName,
    canEdit,
    signedInElsewhere,
    ownLibraryPath: ownLibrary && ownLibrary.userId === userId ? ownLibrary.path : null,
    libraryPath: handle ?? '',
    listLibraries: store.listLibraries,
    requestLibrary: store.requestLibrary,
    listRequests: store.listRequests,
    dismissRequest: store.dismissRequest,
    approveRequest: store.approveRequest,
    changePassword: store.changePassword,
    error,
    userEmail: session?.user.email ?? null,
    books,
    loans,
    activeLoans,
    borrowings,
    reload: () => {
      setError(null)
      setStatus('loading')
      if (found === undefined) setLookups((n) => n + 1)
      else fetchLibrary(!canEdit)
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
