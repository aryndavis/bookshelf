// The Stats page: fun numbers from the books themselves, public like the catalog. Nothing about loans or borrowing,
// which stay private. A signed-in librarian also gets Fill in missing details, since blanks leave books out of the stats.
import { Link, useSearchParams } from 'react-router-dom'
import BookCover, { PALETTE } from '../components/BookCover'
import FillDetails from '../components/backup/FillDetails'
import Panel from '../components/Panel'
import { READING_LABELS } from '../lib/reading'
import { coverColors, decades, extremes, formatHeight, genreBreakdown, pageStack, readingPace, readingSplit, topAuthors, toReadPile } from '../lib/stats'
import type { Book } from '../lib/types'
import { plural } from '../lib/words'
import { useLibrary } from '../state/LibraryContext'

/** How many spines the stack drawing shows at most; a big library is drawn as its first books, to scale with each other. */
const SPINES = 40

/** The page's sections, which the chips at the top filter to. */
const VIEWS = { books: 'The books', reading: 'Reading', taste: 'Taste', all: 'All' } as const
type View = keyof typeof VIEWS
/** What the page shows with no ?view= in the address. */
const DEFAULT_VIEW: View = 'books'
const isView = (value: string | null): value is View => value !== null && Object.hasOwn(VIEWS, value)

/** How many authors the top-author line names before "and 2 more". */
const NAMED_AUTHORS = 3
/** How many of the top author's covers to show. */
const AUTHOR_COVERS = 6

/** "pink", "pink and mint", "pink, mint, and wine". */
const listOf = (items: string[]) => (items.length > 2 ? `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}` : items.join(' and '))

/** "Ann Patchett", "Ann Patchett and Zadie Smith", "A, B, C, and 2 more". */
const nameList = (names: string[]) =>
  names.length > NAMED_AUTHORS ? `${names.slice(0, NAMED_AUTHORS).join(', ')}, and ${names.length - NAMED_AUTHORS} more` : listOf(names)

/** "From 70 of 77 books." with the rest explained, or nothing when every book counted. */
function FromCount({ counted, total, noun = 'book', missing }: { counted: number; total: number; noun?: string; missing: string }) {
  if (total === 0) return null
  return (
    <p className="hint">
      From {counted} of {plural(total, noun)}
      {counted < total ? `. ${plural(total - counted, noun)} ${total - counted === 1 ? 'has' : 'have'} no ${missing}.` : '.'}
    </p>
  )
}

/** A row of labeled bars, longest bar for the biggest count. */
function Bars({ rows, label }: { rows: { label: string; count: number }[]; label: string }) {
  const most = Math.max(1, ...rows.map((row) => row.count))
  return (
    <ul className="mini-bars" aria-label={label}>
      {rows.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span>
          <span className="mini-track" aria-hidden="true">
            <span className="mini-bar" style={{ width: `${Math.max(4, (100 * row.count) / most)}%` }} />
          </span>
          <span className="mini-count">{row.count}</span>
        </li>
      ))}
    </ul>
  )
}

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
  const [params, setParams] = useSearchParams()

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

  const requested = params.get('view')
  const view: View = isView(requested) ? requested : DEFAULT_VIEW
  const show = (section: View) => view === 'all' || view === section
  const choose = (next: View) => setParams(next === DEFAULT_VIEW ? {} : { view: next }, { replace: true })

  const stack = pageStack(books)
  const genres = genreBreakdown(books)
  const most = extremes(books)
  const reading = readingSplit(books)
  const authors = topAuthors(books)
  const byDecade = decades(books)
  const pile = toReadPile(books)
  const pace = readingPace(books)
  const colors = coverColors(books)
  const topColors = colors.filter((row) => row.count === colors[0]?.count).map((row) => row.color)
  const spines = books.filter((b) => b.pages).slice(0, SPINES)
  const thickest = Math.max(...spines.map((b) => b.pages ?? 0), 1)

  return (
    <>
      <section className="hero" aria-labelledby="stats-title">
        <h1 id="stats-title">Library stats</h1>
        <p className="hero-sub">Fun numbers from {plural(books.length, 'book')}.</p>
        <div className="filters stats-views" role="group" aria-label="Show stats about">
          {(Object.keys(VIEWS) as View[]).map((key) => (
            <button key={key} type="button" className="chip" aria-pressed={view === key} onClick={() => choose(key)}>
              {VIEWS[key]}
            </button>
          ))}
        </div>
      </section>

      {show('books') && (
        <section className="stats-section stats-books" aria-labelledby="stats-books-title">
          <h2 id="stats-books-title" className="stats-section-title">The books</h2>
          <Panel title="the_stack.txt" tone="yellow" className="stack-panel">
            <h3 className="panel-heading">The stack</h3>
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
            {stack.counted > 0 && <FromCount counted={stack.counted} total={books.length} missing="page count" />}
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

          <Panel title="decades.txt" tone="sky" className="decades-panel">
            <h3 className="panel-heading">By decade</h3>
            {byDecade.busiest === null ? (
              <p>No publication years yet. Add them on each book’s page.</p>
            ) : (
              <>
                <p>
                  The <strong>{byDecade.busiest}</strong> have the most.
                </p>
                <Bars rows={byDecade.rows} label="Books published in each decade" />
                <FromCount counted={byDecade.counted} total={books.length} missing="year" />
              </>
            )}
          </Panel>

          <Panel title="extremes.txt" tone="pink" className="extremes-panel">
            <h3 className="panel-heading">The shelf of extremes</h3>
            <ul className="extremes">
              <Extreme label="Longest" book={most.longest} detail={(b) => `${b.pages?.toLocaleString()} pages`} />
              <Extreme label="Shortest" book={most.shortest} detail={(b) => `${b.pages?.toLocaleString()} pages`} />
              <Extreme label="Oldest" book={most.oldest} detail={(b) => `from ${b.year}`} />
              <Extreme label="Newest" book={most.newest} detail={(b) => `from ${b.year}`} />
            </ul>
          </Panel>
        </section>
      )}

      {show('reading') && (
        <section className="stats-section stats-reading" aria-labelledby="stats-reading-title">
          <h2 id="stats-reading-title" className="stats-section-title">Reading</h2>
          <Panel title="reading.txt" tone="mint">
            <h3 className="panel-heading">Reading</h3>
            <ul className="stats reading-split">
              {(['to-read', 'reading', 'read'] as const).map((status) => (
                <li key={status}>
                  <strong>{reading[status]}</strong> {READING_LABELS[status].toLowerCase()}
                </li>
              ))}
            </ul>
            {reading.unset > 0 && <p className="hint">{plural(reading.unset, 'book')} without a reading status yet.</p>}
          </Panel>

          <Panel title="to_read_pile.txt" tone="yellow">
            <h3 className="panel-heading">The to-read pile</h3>
            {pile.books === 0 ? (
              <p>Nothing waiting: every book is read or being read.</p>
            ) : pile.counted === 0 ? (
              <p>{plural(pile.books, 'book')} waiting, but none have a page count yet.</p>
            ) : (
              <>
                <p className="big-number">{Math.round(pile.hours).toLocaleString()} hours</p>
                <p>
                  of reading in {pile.pages.toLocaleString()} pages, a pile about {formatHeight(pile.meters)} tall. That’s at a page every minute and a
                  half.
                </p>
                <FromCount counted={pile.counted} total={pile.books} noun="to-read book" missing="page count" />
              </>
            )}
          </Panel>

          {pace && (
            <Panel title="pace.txt" tone="lilac">
              <h3 className="panel-heading">Reading pace</h3>
              <p className="big-number">{plural(Math.round(pace.averageDays), 'day')}</p>
              <p>
                to read a book, on average. The quickest took {plural(pace.fastestDays, 'day')}.
              </p>
              <p className="hint">From {plural(pace.counted, 'book')} with a start and a finish date.</p>
            </Panel>
          )}
        </section>
      )}

      {show('taste') && (
        <section className="stats-section stats-taste" aria-labelledby="stats-taste-title">
          <h2 id="stats-taste-title" className="stats-section-title">Taste</h2>
          <Panel title="authors.txt" tone="sky">
            <h3 className="panel-heading">Most collected author</h3>
            {authors.names.length === 0 ? (
              <p>No author has two books here yet.</p>
            ) : (
              <>
                <p>
                  <strong>{nameList(authors.names)}</strong>, {plural(authors.count, 'book')}
                  {authors.names.length > 1 && ' each'}.
                </p>
                <ul className="author-covers">
                  {authors.books.slice(0, AUTHOR_COVERS).map((book) => (
                    <li key={book.id}>
                      <Link to={`/book/${book.id}`} aria-label={book.title}>
                        <BookCover title={book.title} author={book.author} genre={book.genre} color={book.coverColor} pattern={book.coverPattern} size={56} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <FromCount counted={authors.counted} total={books.length} missing="author" />
          </Panel>

          <Panel title="colors.txt" tone="pink">
            <h3 className="panel-heading">Cover colors</h3>
            <p>
              Mostly <strong>{listOf(topColors)}</strong>
              {topColors.length > 1 && ', tied'}.
            </p>
            <div className="color-strip" aria-hidden="true">
              {colors.map(({ color, count }) => (
                <span key={color} style={{ flexGrow: count, background: PALETTE[color][0] }} />
              ))}
            </div>
            <ul className="color-counts">
              {colors.map(({ color, count }) => (
                <li key={color}>
                  <span className="color-dot" style={{ background: PALETTE[color][0] }} aria-hidden="true" />
                  {color} <strong>{count}</strong>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="genres.txt" tone="lilac" className="genres-panel">
            <h3 className="panel-heading">Genres</h3>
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
        </section>
      )}

      {canEdit && (
        <div className="stats-fill">
          <FillDetails />
        </div>
      )}
    </>
  )
}
