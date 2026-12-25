// Changing your password, for any librarian signed in to their own library. Someone approved from the waitlist
// starts with a one-time password and can pick their own here.
import { useState, type FormEvent } from 'react'
import { useLibrary } from '../../state/LibraryContext'
import FormError from '../FormError'

export const PASSWORD_MIN = 8

export function passwordProblem(password: string, again: string): string | null {
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`
  if (password !== again) return 'The two passwords don’t match.'
  return null
}

export default function ChangePassword() {
  const { changePassword } = useLibrary()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  if (!changePassword) return null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = passwordProblem(password, again)
    if (problem) return setError(problem)
    setError(null)
    setBusy(true)
    try {
      await changePassword(password)
      setDone(true)
      setOpen(false)
      setPassword('')
      setAgain('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <>
        {done && <p role="status">Your password is changed. Use the new one next time you sign in.</p>}
        <button type="button" className="pixel-button secondary" onClick={() => (setOpen(true), setDone(false))}>
          Change password
        </button>
      </>
    )
  }

  return (
    <form className="change-password" onSubmit={submit} noValidate>
      <div className="field-row">
        <label>
          <span>New password</span>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <label>
          <span>Type it again</span>
          <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required />
        </label>
      </div>
      <FormError message={error} />
      <div className="approve-actions">
        <button className="pixel-button" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
        <button className="pixel-button secondary" type="button" onClick={() => (setOpen(false), setError(null))} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  )
}
