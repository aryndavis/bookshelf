// Saying yes to someone on the waitlist: pick their handle and library name, and Approve creates the account and the
// library. The one-time password is shown here once, inside an email ready to send.
import { useState, type FormEvent } from 'react'
import { approvalEmail, approvalMailto, suggestHandle, suggestLibraryName } from '../../lib/approve'
import type { ApprovedLibrary, LibraryRequest } from '../../lib/types'
import FormError from '../FormError'

export function ApproveForm({
  request,
  approve,
  onApproved,
  onCancel,
}: {
  request: LibraryRequest
  approve: (id: string, handle: string, name: string) => Promise<ApprovedLibrary>
  onApproved: (approved: ApprovedLibrary) => void
  onCancel: () => void
}) {
  const [handle, setHandle] = useState(() => suggestHandle(request.name))
  const [name, setName] = useState(() => suggestLibraryName(request.name))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      onApproved(await approve(request.id, handle.trim().toLowerCase(), name.trim()))
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form className="approve-form" onSubmit={submit} aria-label={`Approve ${request.name}`}>
      <div className="field-row">
        <label>
          <span>Handle</span>
          <input value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={30} required autoCapitalize="none" spellCheck={false} />
        </label>
        <label>
          <span>Library name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
        </label>
      </div>
      <p className="hint">
        Their library will be at {window.location.host}/{handle.trim().toLowerCase() || 'handle'}. This creates their account with a one-time password
        and takes them off the waitlist.
      </p>
      <FormError message={error} />
      <div className="approve-actions">
        <button className="pixel-button" type="submit" disabled={busy}>
          {busy ? 'Setting it up…' : 'Create their library'}
        </button>
        <button className="pixel-button secondary" type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export function Approved({ approved, onClose }: { approved: ApprovedLibrary; onClose: () => void }) {
  const origin = window.location.origin
  const { body } = approvalEmail(approved, origin)
  const [copied, setCopied] = useState(false)
  const copy = () =>
    navigator.clipboard.writeText(body).then(
      () => setCopied(true),
      () => setCopied(false),
    )

  return (
    <div className="approved" role="status">
      <p>
        <strong>{approved.name}</strong> is ready at{' '}
        <a href={`${origin}/${approved.handle}`}>
          {window.location.host}/{approved.handle}
        </a>
        . Their one-time password is <code className="approved-password">{approved.password}</code>. It isn’t saved anywhere, so send it now. If it gets
        lost, reset it in Supabase under Authentication → Users.
      </p>
      <pre className="approved-email">{body}</pre>
      <div className="approve-actions">
        <a className="pixel-button" href={approvalMailto(approved, origin)}>
          Email {approved.requesterName.split(/\s+/)[0] || 'them'}
        </a>
        <button type="button" className="pixel-button secondary" onClick={copy}>
          {copied ? 'Copied' : 'Copy the email'}
        </button>
        <button type="button" className="pixel-button secondary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}
