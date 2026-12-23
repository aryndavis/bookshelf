import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import BookCover from '../components/BookCover'
import FormError from '../components/FormError'
import Panel from '../components/Panel'
import { useAction } from '../hooks/useAction'
import { useLibrary } from '../state/LibraryContext'

/** The sign-in card. `embedded` puts it inside the site layout (for owner-only pages) instead of a full screen. */
export default function Login({ embedded = false, reason }: { embedded?: boolean; reason?: string }) {
  const Wrapper = embedded ? 'div' : 'main'
  const { signIn, signOut, libraryName, signedInElsewhere, ownLibraryPath } = useLibrary()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useAction()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    run(() => signIn(email.trim(), password), { keepBusy: true })
  }

  return (
    <Wrapper className={`login-page${embedded ? ' embedded' : ''}`} id={embedded ? undefined : 'main'}>
      <div className="login-books" aria-hidden="true">
        <BookCover title="" genre="Children’s" color="pink" pattern="hearts" size={70} />
        <BookCover title="" genre="Fantasy" color="mint" pattern="dots" size={70} />
        <BookCover title="" genre="Mystery" color="lilac" pattern="stars" size={70} />
      </div>
      <Panel title="library_card.exe" tone="yellow" className="login-panel" labelledBy="login-title">
        <h1 id="login-title">{libraryName}</h1>
        {signedInElsewhere ? (
          <>
            <p>You’re signed in to a different library, so you can look around here but not make changes.</p>
            <div className="button-row">
              {ownLibraryPath !== null && (
                <a className="pixel-button" href={`/${ownLibraryPath}`}>
                  Go to my library
                </a>
              )}
              <button type="button" className="pixel-button secondary" onClick={() => signOut()}>
                Sign out
              </button>
            </div>
          </>
        ) : (
          <>
            <p>{reason ?? 'Library card, please!'}</p>
            <form onSubmit={submit}>
              <label>
                <span>Email</span>
                <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>
              <label>
                <span>Password</span>
                <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </label>
              <FormError message={error} />
              <button className="pixel-button" type="submit" disabled={busy}>
                {busy ? 'Checking…' : 'Open the library'}
              </button>
            </form>
          </>
        )}
      </Panel>
      {embedded && <Link to="/">← Back to the catalog</Link>}
    </Wrapper>
  )
}
