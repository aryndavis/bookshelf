import { useState } from 'react'
import { useAction } from '../../hooks/useAction'
import { daysBetween, formatDate, today } from '../../lib/dates'
import { isOverdue } from '../../lib/loans'
import type { Borrowing } from '../../lib/types'
import { plural } from '../../lib/words'
import { useLibrary } from '../../state/LibraryContext'
import BookCover from '../BookCover'

/** One borrowed book on a lender's card, with buttons to give it back or remove it (for a mistake). */
export default function BorrowedBook({ borrowing }: { borrowing: Borrowing }) {
  const { giveBack, deleteBorrowing } = useLibrary()
  const t = today()
  const { busy, error, run } = useAction()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const overdue = isOverdue(borrowing)
  const days = daysBetween(borrowing.borrowedOn, t)

  return (
    <li className={overdue ? 'is-overdue' : ''}>
      <BookCover title={borrowing.title} color={borrowing.coverColor} pattern={borrowing.coverPattern} size={40} />
      <span>
        <strong className="borrowed-title">{borrowing.title}</strong>
        {borrowing.author && <small>{borrowing.author}</small>}
        <small>
          {overdue && borrowing.dueOn ? (
            <strong className="overdue-text">Overdue by {plural(daysBetween(borrowing.dueOn, t), 'day')}</strong>
          ) : (
            <>
              Had it {days === 0 ? 'since today' : plural(days, 'day')}
              {borrowing.dueOn && ` · due ${formatDate(borrowing.dueOn)}`}
            </>
          )}
        </small>
        {borrowing.notes && <small>{borrowing.notes}</small>}
        <span className="borrowed-actions">
          {confirmRemove ? (
            <>
              <button type="button" className="pixel-button danger small" disabled={busy} onClick={() => run(() => deleteBorrowing(borrowing.id), { keepBusy: true })}>
                Yes, remove
              </button>
              <button type="button" className="pixel-button secondary small" onClick={() => setConfirmRemove(false)}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button type="button" className="pixel-button return-button small" disabled={busy} onClick={() => run(() => giveBack(borrowing.id, today()), { keepBusy: true })}>
                ↩ Gave it back
              </button>
              <button type="button" className="pixel-button secondary small" onClick={() => setConfirmRemove(true)} aria-label={`Remove ${borrowing.title}`}>
                Remove
              </button>
            </>
          )}
        </span>
        {error && (
          <small className="form-error" role="alert">
            {error}
          </small>
        )}
      </span>
    </li>
  )
}
