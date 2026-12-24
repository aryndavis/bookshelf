import { Link, NavLink, Outlet } from 'react-router-dom'
import { isOverdue } from '../lib/loans'
import { useLibrary } from '../state/LibraryContext'
import BookCover from './BookCover'

export default function Layout() {
  const { mode, libraryName, books, activeLoans, borrowings, canEdit } = useLibrary()
  const overdue = [...activeLoans.values()].filter(isOverdue).length
  const borrowed = borrowings.filter((b) => !b.returnedOn)
  const borrowedOverdue = borrowed.filter(isOverdue).length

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
            Catalog <span className="count">{books.length}</span>
          </NavLink>
          {canEdit && (
            <>
              <NavLink to="/loans">
                Who has what <span className={`count${overdue ? ' alert' : ''}`}>{activeLoans.size}</span>
              </NavLink>
              <NavLink to="/borrowing">
                Borrowing <span className={`count${borrowedOverdue ? ' alert' : ''}`}>{borrowed.length}</span>
              </NavLink>
              <NavLink to="/backup">Backup</NavLink>
            </>
          )}
          <NavLink to="/stats">Stats</NavLink>
          <NavLink to="/changelog">Changelog</NavLink>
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
        <Outlet />
      </main>
      <footer className="site-footer">
        <span>✦ {libraryName} ✦ please return books in the condition you found them ✦</span>
      </footer>
    </>
  )
}
