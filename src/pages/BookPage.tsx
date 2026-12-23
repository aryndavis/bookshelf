import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import BookCover from '../components/BookCover'
import CheckOutForm from '../components/book/CheckOutForm'
import LibraryCard from '../components/book/LibraryCard'
import OnLoan from '../components/book/OnLoan'
import ReadingStatusPicker from '../components/book/ReadingStatusPicker'
import FormError from '../components/FormError'
import NotInCatalog from '../components/NotInCatalog'
import Stamp, { type StampKind } from '../components/Stamp'
import { useAction } from '../hooks/useAction'
import { formatDate, today } from '../lib/dates'
import { isOverdue } from '../lib/loans'
import { READING_LABELS } from '../lib/reading'
import { useLibrary } from '../state/LibraryContext'

export default function BookPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { books, loans, activeLoans, deleteBook, canEdit } = useLibrary()
  const book = books.find((b) => b.id === id)
  const loan = book ? activeLoans.get(book.id) : undefined
  const bookLoans = loans.filter((l) => l.bookId === id)

  // The stamp slams down right after a checkout or return; "returned" fades away afterwards.
  const [stamp, setStamp] = useState<{ kind: StampKind; key: number; date: string } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { busy: deleting, error: deleteError, run: runDelete } = useAction()
  const titleRef = useRef<HTMLHeadingElement>(null)
  // Read once, then cleared from history so the note doesn't come back on reload.
  const [justAdded, setJustAdded] = useState(() => (location.state as { added?: boolean } | null)?.added === true)

  useEffect(() => {
    if (justAdded) navigate(location.pathname, { replace: true })
    // Only on arrival: later renders must not clear the history entry again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stamp?.kind !== 'returned') return
    const timer = setTimeout(() => setStamp(null), 2600)
    return () => clearTimeout(timer)
  }, [stamp])

  useEffect(() => {
    titleRef.current?.focus()
  }, [id])

  if (!book) return <NotInCatalog />

  const shownStamp: StampKind | null = stamp?.kind ?? (loan ? (isOverdue(loan) ? 'overdue' : 'out') : null)
  const details: [string, string | number | null][] = [
    ['Genre', book.genre || null],
    ['Published', book.year],
    ['Pages', book.pages],
    ['ISBN', book.isbn],
    ['In the library since', formatDate(book.acquiredOn)],
    ['Started reading', book.startedOn && formatDate(book.startedOn)],
    ['Finished', book.finishedOn && formatDate(book.finishedOn)],
  ]

  return (
    <article className="book-page" aria-labelledby="book-title">
      <p className="breadcrumb">
        <Link to="/">← Catalog</Link>
      </p>
      <div className="book-layout">
        <div className={`book-hero${stamp ? ' thunk' : ''}${justAdded ? ' just-added' : ''}`} key={stamp?.key}>
          <BookCover title={book.title} author={book.author} genre={book.genre} color={book.coverColor} pattern={book.coverPattern} size={220} />
          {shownStamp && <Stamp kind={shownStamp} date={stamp ? stamp.date : loan?.loanedOn} animate={Boolean(stamp)} />}
          {stamp && (
            <span className="ink-sparks" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
          )}
        </div>

        <div className="book-info">
          <h1 id="book-title" ref={titleRef} tabIndex={-1}>
            {book.title}
          </h1>
          {book.author && <p className="byline">by {book.author}</p>}
          {canEdit ? (
            <ReadingStatusPicker book={book} />
          ) : (
            book.readingStatus && <p className={`reading-tag is-${book.readingStatus}`}>{READING_LABELS[book.readingStatus]}</p>
          )}
          {justAdded && <p className="added-note">✦ Added to the library!</p>}
          <dl className="details">
            {details.map(
              ([label, value]) =>
                value !== null &&
                value !== '' && (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ),
            )}
          </dl>
          {book.notes && <p className="book-notes">{book.notes}</p>}

          {!canEdit ? (
            // Visitors see whether the book is in, never who has it.
            <p className={`public-status${loan ? ' is-out' : ''}`}>
              {loan ? <>Checked out{loan.dueOn && <> · due back {formatDate(loan.dueOn)}</>}</> : 'On the shelf'}
            </p>
          ) : (
            <div className="loan-box">
              {loan ? (
                <OnLoan
                  key={loan.id}
                  loan={loan}
                  onReturned={(returned) => {
                    setJustAdded(false)
                    setStamp({ kind: 'returned', key: Date.now(), date: returned.returnedOn ?? today() })
                    setAnnouncement(`Checked back in from ${returned.borrower}.`)
                  }}
                />
              ) : (
                <CheckOutForm
                  book={book}
                  onDone={(created) => {
                    setJustAdded(false)
                    setStamp({ kind: 'out', key: Date.now(), date: created.loanedOn })
                    setAnnouncement(`Checked out to ${created.borrower}.`)
                  }}
                />
              )}
            </div>
          )}
          <p className="sr-only" role="status">
            {announcement}
          </p>

          {canEdit && (
            <div className="book-actions">
              <Link to={`/book/${book.id}/edit`} className="pixel-button secondary">
                ✎ Edit details
              </Link>
              {confirmDelete ? (
                <span className="confirm">
                  Remove this book and its loan history?
                  <button
                    type="button"
                    className="pixel-button danger"
                    disabled={deleting}
                    onClick={() =>
                      runDelete(
                        async () => {
                          await deleteBook(book.id)
                          navigate('/', { replace: true })
                        },
                        { keepBusy: true },
                      )
                    }
                  >
                    Yes, remove
                  </button>
                  <button type="button" className="pixel-button secondary" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </button>
                </span>
              ) : (
                <button type="button" className="pixel-button secondary" onClick={() => setConfirmDelete(true)}>
                  Remove book
                </button>
              )}
            </div>
          )}
          <FormError message={deleteError && `Couldn’t remove it: ${deleteError}`} />
        </div>
      </div>

      {/* The card lists borrowers, so only the owner sees it. */}
      {canEdit && <LibraryCard book={book} loans={bookLoans} />}
    </article>
  )
}
