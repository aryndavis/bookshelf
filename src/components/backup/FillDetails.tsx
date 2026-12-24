import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toBookInput } from '../../lib/books'
import { findDetails } from '../../lib/lookup'
import { fillBlanks, hasBlanks } from '../../lib/openLibrary'
import { missingDetails } from '../../lib/stats'
import { plural } from '../../lib/words'
import { useLibrary } from '../../state/LibraryContext'
import FormError from '../FormError'
import Panel from '../Panel'

// Open Library and Google Books ask callers to go easy; one lookup at a time with a short pause is plenty.
const PAUSE_MS = 400

/** Looks up every book with a blank genre, year or pages and fills in what Open Library and Google Books know. */
export default function FillDetails() {
  const { books, updateBook } = useLibrary()
  const [progress, setProgress] = useState<{ done: number; total: number; filled: number; running: boolean; stopped?: boolean; error?: string } | null>(null)
  const stopped = useRef(false)
  // Each save starts from the book as it is now, so an edit made while this runs isn't undone.
  const latest = useRef(books)
  useEffect(() => {
    latest.current = books
  }, [books])
  // Leaving the page stops the run.
  useEffect(
    () => () => {
      stopped.current = true
    },
    [],
  )
  const missing = books.filter(hasBlanks)

  const run = async () => {
    stopped.current = false
    const queue = missing.map((b) => b.id)
    let filled = 0
    let failedInARow = 0
    setProgress({ done: 0, total: queue.length, filled, running: true })
    for (const [i, id] of queue.entries()) {
      if (stopped.current) {
        setProgress({ done: i, total: queue.length, filled, running: false, stopped: true })
        return
      }
      let found = null
      try {
        const book = latest.current.find((b) => b.id === id)
        found = book && hasBlanks(book) ? await findDetails(book, AbortSignal.timeout(15000)) : null
      } catch {
        // No answer for this one; keep going.
      }
      const book = latest.current.find((b) => b.id === id)
      const next = book && fillBlanks(book, found)
      if (book && next && (next.genre !== book.genre || next.year !== book.year || next.pages !== book.pages)) {
        try {
          await updateBook(id, toBookInput(next))
          filled++
          failedInARow = 0
        } catch (e) {
          // One book can fail (deleted on another device); a few in a row (signed out, database not updated)
          // will fail for the rest too, so stop and say why.
          if (++failedInARow === 3) {
            setProgress({ done: i + 1, total: queue.length, filled, running: false, error: (e as Error).message })
            return
          }
        }
      }
      if (stopped.current) {
        setProgress({ done: i + 1, total: queue.length, filled, running: false, stopped: true })
        return
      }
      setProgress({ done: i + 1, total: queue.length, filled, running: true })
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
    setProgress((p) => p && { ...p, running: false })
  }

  return (
    <Panel title="fill_in_details.exe" tone="sky">
      <h2 className="panel-heading">Fill in missing details</h2>
      <p>
        {missing.length === 0
          ? 'Every book has a genre, year, and page count. Nice!'
          : `${plural(missing.length, 'book')} ${missing.length === 1 ? 'is' : 'are'} missing a genre, year, or page count. Look ${missing.length === 1 ? 'it' : 'them'} up on Open Library and Google Books and fill in the blanks? Nothing you’ve typed is changed.`}
      </p>
      {progress && (
        <p className="hint" role="status">
          Looked up {progress.done} of {progress.total}
          {progress.running ? '…' : '.'} Filled in {plural(progress.filled, 'book')}.
          {progress.stopped && ' Stopped.'}
          {!progress.running && !progress.stopped && !progress.error && progress.filled < progress.done && ' Neither Open Library nor Google Books had the rest; fill them in by hand.'}
        </p>
      )}
      <FormError message={progress?.error ? `Couldn’t save: ${progress.error}` : null} />
      {missing.length > 0 && !progress?.running && (
        <ul className="missing-list">
          {missing.map((book) => (
            <li key={book.id}>
              <Link to={`/book/${book.id}/edit`}>{book.title}</Link> <span className="hint">needs a {missingDetails(book)}</span>
            </li>
          ))}
        </ul>
      )}
      {progress?.running ? (
        <button type="button" className="pixel-button secondary" onClick={() => (stopped.current = true)}>
          Stop
        </button>
      ) : (
        missing.length > 0 && (
          <button type="button" className="pixel-button" onClick={run}>
            ✦ Fill in the blanks
          </button>
        )
      )}
    </Panel>
  )
}
