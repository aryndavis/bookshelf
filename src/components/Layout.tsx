import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { today } from '../lib/dates'
import { isOverdue } from '../lib/loans'
import { markStatsSeen, showStatsTag, statsSeen } from '../lib/newTag'
import { WAITLIST_CHANGED } from '../lib/waitlist'
import { plural } from '../lib/words'
import { useLibrary } from '../state/LibraryContext'
import BookCover from './BookCover'
import LoadingPage from './LoadingPage'

/** `loading`: the books haven't arrived yet, so show the page's title and a loading line instead of the page. */
export default function Layout({ loading = false }: { loading?: boolean }) {
  const { mode, libraryName, books, activeLoans, borrowings, canEdit, libraryPath, listRequests } = useLibrary()
  const overdue = [...activeLoans.values()].filter(isOverdue).length
  const borrowed = borrowings.filter((b) => !b.returnedOn)
  const borrowedOverdue = borrowed.filter(isOverdue).length
  // The Stats page is new: its link wears a "new!" tag until it's opened in this browser.
  const { pathname } = useLocation()
  const [seenStats, setSeenStats] = useState(statsSeen)
  const onStats = pathname === '/stats'
  useEffect(() => {
    if (onStats) markStatsSeen()
  }, [onStats])
  if (onStats && !seenStats) setSeenStats(true)

  // The site owner sees how many people are on the waitlist beside the Backup link, where the list is. It's checked
  // again on every page change and whenever someone is taken off the list.
  const [waiting, setWaiting] = useState(0)
  const ownerOfSite = mode === 'cloud' && canEdit && libraryPath === ''
  useEffect(() => {
    if (!ownerOfSite || !listRequests) return
    let current = true
    const check = () =>
      listRequests().then(
        (list) => current && setWaiting(list.length),
        () => current && setWaiting(0),
      )
    check()
    window.addEventListener(WAITLIST_CHANGED, check)
    return () => {
      current = false
      window.removeEventListener(WAITLIST_CHANGED, check)
    }
  }, [ownerOfSite, listRequests, pathname])
  const showWaiting = ownerOfSite && waiting > 0

  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      {mode === 'demo' && (
        <p className="demo-banner">
          <strong>Demo mode:</strong> books are saved only in this browser. Add your Supabase settings to sync them (see the README).
        </p>
      )}
      <header className="site-header">
        <div className="brand">
          <Link to="/" className="logo">
            <BookCover title="" color="pink" pattern="hearts" size={34} />
            <span>{libraryName}</span>
          </Link>
          {mode === 'cloud' && (
            <Link to="/libraries" className="other-libraries-link">
              Browse other libraries →
            </Link>
          )}
        </div>
        <nav className="main-nav" aria-label="Main">
          <NavLink to="/" end>
            Catalog <span className={loading ? 'count pending' : 'count'}>{loading ? '…' : books.length}</span>
          </NavLink>
          {canEdit && (
            <>
              <NavLink to="/loans">
                Who has what <span className={`count${overdue ? ' alert' : ''}`}>{activeLoans.size}</span>
              </NavLink>
              <NavLink to="/borrowing">
                Borrowing <span className={`count${borrowedOverdue ? ' alert' : ''}`}>{borrowed.length}</span>
              </NavLink>
              <NavLink to="/backup">
                Backup
                {showWaiting && (
                  <span className="count waiting" title={`${plural(waiting, 'person', 'people')} on the waitlist`}>
                    <span aria-hidden="true">{waiting}</span>
                    <span className="sr-only">, {plural(waiting, 'person', 'people')} on the waitlist</span>
                  </span>
                )}
              </NavLink>
            </>
          )}
          <NavLink to="/stats">
            Stats
            {showStatsTag(seenStats, today()) && <span className="nav-new">new!</span>}
          </NavLink>
          <NavLink to="/changelog">Changelog</NavLink>
          {/* Engineering notes are only on the site owner's library. */}
          {libraryPath === '' && <NavLink to="/notes">Notes</NavLink>}
        </nav>
        {canEdit ? (
          <Link to="/add" className="pixel-button add-button">
            + Add a book
          </Link>
        ) : (
          <Link to="/signin" className="sign-in-link">
            Librarian sign in
          </Link>
        )}
      </header>
      <main id="main" tabIndex={-1}>
        {loading ? <LoadingPage /> : <Outlet />}
      </main>
      <footer className="site-footer">
        <span>✦ {libraryName} ✦ please return books in the condition you found them ✦</span>
      </footer>
    </>
  )
}
