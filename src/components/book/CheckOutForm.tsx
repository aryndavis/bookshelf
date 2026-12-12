import { useMemo, useState, type FormEvent } from 'react'
import { config } from '../../config'
import { useAction } from '../../hooks/useAction'
import { addDays, today } from '../../lib/dates'
import type { Book, Loan } from '../../lib/types'
import { useLibrary } from '../../state/LibraryContext'
import FormError from '../FormError'

/** Lending a book out: who has it, how to reach them, and when it's due back. */
export default function CheckOutForm({ book, onDone }: { book: Book; onDone: (loan: Loan) => void }) {
  const { loans, checkOut } = useLibrary()
  const t = today()
  const [borrower, setBorrower] = useState('')
  const [contact, setContact] = useState('')
  const [loanedOn, setLoanedOn] = useState(t)
  const [dueOn, setDueOn] = useState(addDays(t, config.loanDays))
  const [notes, setNotes] = useState('')
  const { busy, error, setError, run } = useAction()

  // Suggest people you've lent to before, and remember how to reach them.
  const pastBorrowers = useMemo(() => {
    const seen = new Map<string, string>()
    for (const loan of loans) if (!seen.has(loan.borrower)) seen.set(loan.borrower, loan.contact)
    return seen
  }, [loans])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!borrower.trim()) return setError('Who’s borrowing it?')
    // The form is noValidate, so the date input's required/max aren't enforced by the browser.
    if (!loanedOn) return setError('When did it go out?')
    if (loanedOn > today()) return setError('The checkout date can’t be in the future.')
    if (dueOn && dueOn < loanedOn) return setError('The due date can’t be before the checkout date.')
    const loan = await run(() => checkOut(book.id, { borrower: borrower.trim(), contact: contact.trim(), loanedOn, dueOn: dueOn || null, notes: notes.trim() }), { keepBusy: true })
    if (loan) onDone(loan)
  }

  return (
    <form className="checkout-form" onSubmit={submit} noValidate>
      <h2 className="form-title">Check this book out</h2>
      <label>
        <span>Borrower</span>
        <input
          list="past-borrowers"
          value={borrower}
          maxLength={120}
          autoComplete="off"
          required
          onChange={(e) => {
            setBorrower(e.target.value)
            const known = pastBorrowers.get(e.target.value)
            if (known && !contact) setContact(known)
          }}
        />
        <datalist id="past-borrowers">
          {[...pastBorrowers.keys()].map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>
      <label>
        <span>
          How to reach them <small>(optional)</small>
        </span>
        <input value={contact} maxLength={200} onChange={(e) => setContact(e.target.value)} placeholder="phone, email, “my sister”…" />
      </label>
      <div className="field-row">
        <label>
          <span>Checked out</span>
          <input type="date" value={loanedOn} max={t} onChange={(e) => setLoanedOn(e.target.value)} required />
        </label>
        <label>
          <span>
            Due back <small>(optional)</small>
          </span>
          <input type="date" value={dueOn} min={loanedOn} onChange={(e) => setDueOn(e.target.value)} />
        </label>
      </div>
      <label>
        <span>
          Note <small>(optional)</small>
        </span>
        <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} placeholder="“for book club”" />
      </label>
      <FormError message={error} />
      <button className="pixel-button stamp-button" type="submit" disabled={busy}>
        {busy ? 'Stamping…' : '✦ Stamp & check out'}
      </button>
    </form>
  )
}
