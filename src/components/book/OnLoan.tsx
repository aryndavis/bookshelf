import { useState, type FormEvent } from 'react'
import { useAction } from '../../hooks/useAction'
import { daysBetween, formatDate, today } from '../../lib/dates'
import { isOverdue } from '../../lib/loans'
import type { Loan } from '../../lib/types'
import { plural } from '../../lib/words'
import { useLibrary } from '../../state/LibraryContext'
import FormError from '../FormError'

/** A book that's out: who has it, since when, and the form to check it back in. */
export default function OnLoan({ loan, onReturned }: { loan: Loan; onReturned: (loan: Loan) => void }) {
  const { returnLoan } = useLibrary()
  const t = today()
  const [returnedOn, setReturnedOn] = useState(t)
  const { busy, error, setError, run } = useAction()
  const days = daysBetween(loan.loanedOn, t)
  const overdue = isOverdue(loan)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!returnedOn) return setError('When did it come back?')
    if (returnedOn < loan.loanedOn) return setError('It can’t come back before it went out.')
    const returned = await run(() => returnLoan(loan.id, returnedOn), { keepBusy: true })
    if (returned) onReturned(returned)
  }

  return (
    <div className={`on-loan${overdue ? ' is-overdue' : ''}`}>
      <h2 className="form-title">Out with {loan.borrower}</h2>
      <p>
        Since {formatDate(loan.loanedOn)} ({days === 0 ? 'today' : plural(days, 'day')})
        {loan.dueOn && (
          <>
            {' · '}
            {overdue ? <strong>overdue by {plural(daysBetween(loan.dueOn, t), 'day')}</strong> : <>due {formatDate(loan.dueOn)}</>}
          </>
        )}
      </p>
      {loan.contact && <p>Reach them: {loan.contact}</p>}
      {loan.notes && <p>Note: {loan.notes}</p>}
      <form className="return-form" onSubmit={submit}>
        <label>
          <span>Returned on</span>
          <input type="date" value={returnedOn} min={loan.loanedOn} max={t} onChange={(e) => setReturnedOn(e.target.value)} />
        </label>
        <button className="pixel-button return-button" type="submit" disabled={busy}>
          {busy ? 'Stamping…' : '↩ Check it back in'}
        </button>
      </form>
      <FormError message={error} />
    </div>
  )
}
