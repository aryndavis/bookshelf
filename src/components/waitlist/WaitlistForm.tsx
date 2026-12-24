// The waitlist for a library of your own: a name and an email, kept for the site owner to look over. Nothing is
// created when someone signs up.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { NAME_MAX, waitlistProblem } from '../../lib/waitlist'
import { useLibrary } from '../../state/LibraryContext'
import FormError from '../FormError'
import Panel from '../Panel'

export default function WaitlistForm() {
  const { requestLibrary, libraryPath } = useLibrary()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  // A field people never see. Bots that fill in every box fill this one too, and get a thank-you without being added.
  const [website, setWebsite] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [joined, setJoined] = useState<string | null>(null)
  // The form disappears once they've joined, so focus moves to the thank-you (and screen readers read it out).
  const thanks = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (joined) thanks.current?.focus()
  }, [joined])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = waitlistProblem(name, email)
    if (problem) return setError(problem)
    setError(null)
    setBusy(true)
    try {
      if (!website) await requestLibrary!(name.trim(), email.trim())
      setJoined(name.trim())
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // The form speaks for the site owner ("I set up every library"), so inside someone else's library it only points
  // the way, rather than reading as if that library's owner would answer.
  if (libraryPath !== '') {
    return (
      <Panel title="waitlist.txt" tone="yellow" className="waitlist">
        <p>
          Want a library of your own? <a href="/libraries">Join the waitlist</a>.
        </p>
      </Panel>
    )
  }

  return (
    <Panel title="waitlist.txt" tone="yellow" className="waitlist">
      <h2 className="panel-heading">Want a library of your own?</h2>
      {joined ? (
        <p ref={thanks} tabIndex={-1}>
          Thanks, {joined}! You’re on the waitlist. I’ll look over your request myself, and if I approve it, I’ll email you your library’s link and how to
          sign in. Nothing is set up until then.
        </p>
      ) : (
        <>
          <p>
            Join the waitlist with your name and email. I set up every library by hand, so I look over each request myself, and nothing is created until I
            approve it. If I do, I’ll email you your library’s link and how to sign in.
          </p>
          {requestLibrary ? (
            <form onSubmit={submit} noValidate>
              <div className="field-row">
                <label>
                  <span>Name</span>
                  <input autoComplete="name" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} required />
                </label>
                <label>
                  <span>Email</span>
                  <input type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required />
                </label>
              </div>
              <label className="waitlist-trap" aria-hidden="true">
                <span>Website</span>
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </label>
              <FormError message={error} />
              <button className="pixel-button" type="submit" disabled={busy}>
                {busy ? 'Adding you…' : 'Join the waitlist'}
              </button>
              <p className="hint">Your email is only used to reply about your library, and I delete it once I’ve replied. It never shows up on the site.</p>
            </form>
          ) : (
            <p className="hint">The waitlist isn’t open in demo mode.</p>
          )}
        </>
      )}
    </Panel>
  )
}
