import { useState, type FormEvent } from 'react'
import { useAction } from '../../hooks/useAction'
import { pick } from '../../lib/books'
import { today } from '../../lib/dates'
import { COVER_COLORS, COVER_PATTERNS } from '../../lib/types'
import { useLibrary } from '../../state/LibraryContext'
import FormError from '../FormError'

/** Adding a book someone lent you: what it is, who it's from, and when it's due back. */
export default function BorrowForm({ lenders }: { lenders: string[] }) {
  const { addBorrowing } = useLibrary()
  const t = today()
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [lender, setLender] = useState('')
  const [borrowedOn, setBorrowedOn] = useState(t)
  const [dueOn, setDueOn] = useState('')
  const [notes, setNotes] = useState('')
  const { busy, error, setError, run } = useAction()
  const [added, setAdded] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return setError('What’s the book called?')
    if (!lender.trim()) return setError('Who or where is it from?')
    // The form is noValidate, so the date inputs' required/max aren't enforced by the browser.
    if (!borrowedOn) return setError('When did you borrow it?')
    if (borrowedOn > today()) return setError('The borrowed date can’t be in the future.')
    if (dueOn && dueOn < borrowedOn) return setError('The due date can’t be before the borrowed date.')
    const borrowing = await run(() =>
      addBorrowing({
        title: title.trim(),
        author: author.trim(),
        lender: lender.trim(),
        borrowedOn,
        dueOn: dueOn || null,
        coverColor: pick(COVER_COLORS),
        coverPattern: pick(COVER_PATTERNS),
        notes: notes.trim(),
      }),
    )
    if (!borrowing) return
    setAdded(borrowing.title)
    setTitle('')
    setAuthor('')
    setDueOn('')
    setNotes('')
  }

  return (
    <form className="borrow-form" onSubmit={submit} noValidate>
      <h2 className="form-title">I borrowed a book</h2>
      <div className="field-row">
        <label>
          <span>Title</span>
          <input value={title} maxLength={300} required onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          <span>
            Author <small>(optional)</small>
          </span>
          <input value={author} maxLength={300} onChange={(e) => setAuthor(e.target.value)} />
        </label>
      </div>
      <label>
        <span>From</span>
        <input
          list="past-lenders"
          value={lender}
          maxLength={120}
          autoComplete="off"
          required
          placeholder="a friend, “Brooklyn Public Library”…"
          onChange={(e) => setLender(e.target.value)}
        />
        <datalist id="past-lenders">
          {lenders.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>
      <div className="field-row">
        <label>
          <span>Borrowed on</span>
          <input type="date" value={borrowedOn} max={t} onChange={(e) => setBorrowedOn(e.target.value)} required />
        </label>
        <label>
          <span>
            Due back <small>(optional)</small>
          </span>
          <input type="date" value={dueOn} min={borrowedOn} onChange={(e) => setDueOn(e.target.value)} />
        </label>
      </div>
      <label>
        <span>
          Note <small>(optional)</small>
        </span>
        <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} placeholder="“she wants it back by Christmas”" />
      </label>
      <FormError message={error} />
      <button className="pixel-button stamp-button" type="submit" disabled={busy}>
        {busy ? 'Adding…' : '✦ Add to my borrowed pile'}
      </button>
      {added && (
        <p className="added-note" role="status">
          ✦ “{added}” is on your borrowed pile.
        </p>
      )}
    </form>
  )
}
