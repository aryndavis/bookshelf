// The Stats page: fun numbers from the books themselves, public like the catalog. Nothing about loans or borrowing,
// which stay private. A signed-in librarian also gets Fill in missing details, since blanks leave books out of the stats.
import { Link } from 'react-router-dom'
import BookCover, { PALETTE } from '../components/BookCover'
import FillDetails from '../components/backup/FillDetails'
import Panel from '../components/Panel'
import { READING_LABELS } from '../lib/reading'
import { extremes, formatHeight, genreBreakdown, pageStack, readingSplit } from '../lib/stats'
import type { Book } from '../lib/types'
import { plural } from '../lib/words'
import { useLibrary } from '../state/LibraryContext'

/** How many spines the stack drawing shows at most; a big library is drawn as its first books, to scale with each other. */
const SPINES = 40

function Extreme({ label, book, detail }: { label: string; book: Book | null; detail: (book: Book) => string }) {
  return (
    <li>
      <span className="extreme-label">{label}</span>
      {book ? (
        <Link to={`/book/${book.id}`} className="extreme-book">
          <BookCover title={book.title} author={book.author} genre={book.genre} color={book.coverColor} pattern={book.coverPattern} size={110} />
          <span className="extreme-title">{book.title}</span>
          <span className="hint">{detail(book)}</span>
        </Link>
      ) : (
        <span className="hint">Not enough details yet.</span>
      )}
    </li>
  )
}

export default function Stats() {
  const { books, canEdit } = useLibrary()

  if (books.length === 0) {
    return (
      <>
        <section className="hero" aria-labelledby="stats-title">
          <h1 id="stats-title">Library stats</h1>
        </section>
        <Panel title="stats.txt" tone="yellow">
          <p>No books yet, so no stats yet. They’ll show up here as soon as the first book is on the shelf.</p>
        </Panel>
      </>
    )
  }

  const stack = pageStack(books)
  const genres = genreBreakdown(books)
  const most = extremes(books)
  const reading = readingSplit(books)
  const spines = books.filter((b) => b.pages).slice(0, SPINES)
  const thickest = Math.max(...spines.map((b) => b.pages ?? 0), 1)

  return (
    <>
      <section className="hero" aria-labelledby="stats-title">
        <h1 id="stats-title">Library stats</h1>
        <p className="hero-sub">Fun numbers from {plural(books.length, 'book')}.</p>
      </section>

      <div className="stats-page">
        <Panel title="the_stack.txt" tone="yellow" className="stack-panel">
          <h2 className="panel-heading">The stack</h2>
          {stack.counted === 0 ? (
            <p>No page counts yet, so there’s nothing to stack. Add them on each book’s page.</p>
          ) : (
            <>
              <p className="big-number">{stack.pages.toLocaleString()} pages</p>
              <p>
                Stacked up, that’s about {formatHeight(stack.meters)}: {stack.comparison}.
              </p>
            </>
          )}
          {stack.missing > 0 && stack.counted > 0 && (
            <p className="hint">
              From {stack.counted} of {plural(books.length, 'book')}. {plural(stack.missing, 'book')} {stack.missing === 1 ? 'has' : 'have'} no page count.
            </p>
          )}
          <div className="spine-stack" aria-hidden="true">
            {spines.map((book) => (
              <span
                key={book.id}
                className="spine"
                style={{ height: `${4 + Math.round((14 * (book.pages ?? 0)) / thickest)}px`, background: PALETTE[book.coverColor][0], width: `${70 + ((book.title.length * 7) % 30)}%` }}
              />
            ))}
          </div>
        </Panel>

        <Panel title="reading.txt" tone="mint">
          <h2 className="panel-heading">Reading</h2>
          <ul className="stats reading-split">
            {(['to-read', 'reading', 'read'] as const).map((status) => (
              <li key={status}>
                <strong>{reading[status]}</strong> {READING_LABELS[status].toLowerCase()}
              </li>
            ))}
          </ul>
          {reading.unset > 0 && <p className="hint">{plural(reading.unset, 'book')} without a reading status yet.</p>}
        </Panel>

        <Panel title="genres.txt" tone="lilac" className="genres-panel">
          <h2 className="panel-heading">Genres</h2>
          <ul className="genre-bars">
            {genres.map(({ genre, count, other }, i) => (
              <li key={genre}>
                <BookCover title="" genre={genre} color={(['pink', 'mint', 'sky', 'yellow', 'lilac', 'peach'] as const)[i % 6]} pattern="plain" size={32} />
                <span className="genre-name">
                  {genre}
                  {other && <small> and anything else</small>}
                </span>
                <span className="genre-track" aria-hidden="true">
                  <span className="genre-bar" style={{ width: `${Math.max(4, (100 * count) / genres[0].count)}%` }} />
                </span>
                <span className="genre-count">{count}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="extremes.txt" tone="pink" className="extremes-panel">
          <h2 className="panel-heading">The shelf of extremes</h2>
          <ul className="extremes">
            <Extreme label="Longest" book={most.longest} detail={(b) => `${b.pages?.toLocaleString()} pages`} />
            <Extreme label="Shortest" book={most.shortest} detail={(b) => `${b.pages?.toLocaleString()} pages`} />
            <Extreme label="Oldest" book={most.oldest} detail={(b) => `from ${b.year}`} />
            <Extreme label="Newest" book={most.newest} detail={(b) => `from ${b.year}`} />
          </ul>
        </Panel>

        {canEdit && (
          <div className="stats-fill">
            <FillDetails />
          </div>
        )}
      </div>
    </>
  )
}
