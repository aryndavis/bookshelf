import { useAction } from '../../hooks/useAction'
import { toBookInput } from '../../lib/books'
import { READING_LABELS } from '../../lib/reading'
import { READING_STATUSES, type Book, type ReadingStatus } from '../../lib/types'
import { useLibrary } from '../../state/LibraryContext'
import FormError from '../FormError'

/** Read, reading or to be read: one tap to change it. */
export default function ReadingStatusPicker({ book }: { book: Book }) {
  const { updateBook } = useLibrary()
  const { busy, error, run } = useAction()

  const choose = (readingStatus: ReadingStatus) => {
    if (readingStatus !== book.readingStatus) run(() => updateBook(book.id, { ...toBookInput(book), readingStatus }))
  }

  return (
    <div className="reading-picker">
      <div className="filters" role="group" aria-label="Reading status">
        {READING_STATUSES.map((status) => (
          <button key={status} type="button" className="chip" aria-pressed={book.readingStatus === status} disabled={busy} onClick={() => choose(status)}>
            {READING_LABELS[status]}
          </button>
        ))}
      </div>
      <FormError message={error} />
    </div>
  )
}
