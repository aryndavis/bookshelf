import { lazy, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import BookCover from './components/BookCover'
import Layout from './components/Layout'
import NotInCatalog from './components/NotInCatalog'
import OwnerOnly from './components/OwnerOnly'
import Panel from './components/Panel'
import BookPage from './pages/BookPage'
import Catalog from './pages/Catalog'
import Changelog from './pages/Changelog'
import Libraries from './pages/Libraries'
import Login from './pages/Login'
import SignIn from './pages/SignIn'
import Notes from './pages/Notes'
import Stats from './pages/Stats'
import { libraryHandle } from './lib/libraryPath'
import { LibraryProvider, useLibrary } from './state/LibraryContext'

// Owner-only pages load on first use, so visitors don't download them.
const AddBook = lazy(() => import('./pages/AddBook'))
const EditBook = lazy(() => import('./pages/EditBook'))
const Loans = lazy(() => import('./pages/Loans'))
const Borrowing = lazy(() => import('./pages/Borrowing'))
const Backup = lazy(() => import('./pages/Backup'))

/** Shows the login, loading, or error screen until the library is ready. */
function Gate() {
  const { status, error, reload, signOut, mode, canEdit, libraryPath } = useLibrary()
  // A visitor's load can fail before the site's pages (and its sign-in link) are drawn, so the error screen
  // offers the sign-in card too: the owner can still get in when the public view is broken.
  const [signingIn, setSigningIn] = useState(false)
  if (status === 'signed-out') return <Login />
  if (status === 'missing') {
    return (
      <main className="loading-page" id="main">
        <Panel title="not_found.txt" tone="pink" className="narrow">
          <p>There’s no library at this address. Check the link for a typo.</p>
          <div className="button-row">
            <a className="pixel-button" href="/">
              Go to the main library
            </a>
          </div>
        </Panel>
      </main>
    )
  }
  // The main library shows its header and the page's title while the books load, so there's something to read
  // right away. Someone else's library waits for its name, so the header doesn't show the wrong one first.
  if (status === 'loading' && libraryPath === '') return <Layout loading />
  if (status === 'loading') {
    return (
      <main className="loading-page" id="main" aria-busy="true">
        <BookCover title="…" color="lilac" pattern="stars" size={80} className="bounce" />
        <p>Opening the library…</p>
      </main>
    )
  }
  if (status === 'error' && signingIn && !canEdit) return <Login />
  if (status === 'error') {
    return (
      <main className="loading-page" id="main">
        <Panel title="error.txt" tone="pink" className="narrow">
          <p>Couldn’t load the library: {error}</p>
          <div className="button-row">
            <button type="button" className="pixel-button" onClick={reload}>
              Try again
            </button>
            {mode === 'cloud' && canEdit && (
              <button type="button" className="pixel-button secondary" onClick={() => signOut()}>
                Sign out
              </button>
            )}
            {mode === 'cloud' && !canEdit && (
              <button type="button" className="pixel-button secondary" onClick={() => setSigningIn(true)}>
                Librarian sign in
              </button>
            )}
          </div>
        </Panel>
      </main>
    )
  }
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Catalog />} />
        <Route
          path="add"
          element={
            <OwnerOnly reason="Only the librarian can add books. Sign in to continue.">
              <AddBook />
            </OwnerOnly>
          }
        />
        <Route path="book/:id" element={<BookPage />} />
        <Route
          path="book/:id/edit"
          element={
            <OwnerOnly>
              <EditBook />
            </OwnerOnly>
          }
        />
        <Route
          path="loans"
          element={
            <OwnerOnly reason="Who has what is private. Sign in to see it.">
              <Loans />
            </OwnerOnly>
          }
        />
        <Route
          path="borrowing"
          element={
            <OwnerOnly reason="What I’m borrowing is private. Sign in to see it.">
              <Borrowing />
            </OwnerOnly>
          }
        />
        <Route
          path="backup"
          element={
            <OwnerOnly>
              <Backup />
            </OwnerOnly>
          }
        />
        <Route path="stats" element={<Stats />} />
        <Route path="changelog" element={<Changelog />} />
        <Route path="notes" element={<Notes />} />
        <Route path="notes/:slug" element={<Notes />} />
        <Route path="libraries" element={<Libraries />} />
        <Route path="signin" element={<SignIn />} />
        <Route path="*" element={<NotInCatalog message="This page wandered off the shelf." />} />
      </Route>
    </Routes>
  )
}

// Each library lives under its own handle (/cynthia/…), and the site owner's at the root, so every link in the
// app stays relative to whichever library this is.
const handle = libraryHandle(window.location.pathname)

export default function App() {
  return (
    <BrowserRouter basename={handle ? `/${handle}` : undefined}>
      <LibraryProvider handle={handle}>
        <Gate />
      </LibraryProvider>
    </BrowserRouter>
  )
}
