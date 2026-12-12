import BookCover from '../components/BookCover'
import BorrowedBook from '../components/borrowing/BorrowedBook'
import BorrowForm from '../components/borrowing/BorrowForm'
import Panel from '../components/Panel'
import { daysBetween, formatDate, plural } from '../lib/dates'
import { groupByName } from '../lib/loans'
import { useLibrary } from '../state/LibraryContext'

// Pink is kept for cards with something overdue.
const tones = ['sky', 'lilac', 'mint', 'yellow'] as const

export default function BorrowingPage() {
  const { borrowings } = useLibrary()

  const open = borrowings.filter((b) => !b.returnedOn)
  const history = borrowings.filter((b) => b.returnedOn).sort((a, b) => (b.returnedOn ?? '').localeCompare(a.returnedOn ?? ''))
  // Suggest people and places you've borrowed from before, most recent first.
  const lenders = new Map<string, string>()
  for (const b of [...borrowings].sort((x, y) => y.borrowedOn.localeCompare(x.borrowedOn))) {
    const key = b.lender.trim().toLowerCase()
    if (!lenders.has(key)) lenders.set(key, b.lender.trim())
  }

  // Group what you have by who or where it's from, overdue first.
  const sources = groupByName(open, (b) => b.lender, (b) => b.borrowedOn)

  return (
    <>
      <section className="hero" aria-labelledby="borrowing-title">
        <h1 id="borrowing-title">Books I’m borrowing</h1>
        <p className="hero-sub">
          {open.length === 0
            ? 'Nothing borrowed right now.'
            : `${plural(open.length, 'book')} from ${sources.length} ${sources.length === 1 ? 'place' : 'places'}. Only you can see this page.`}
        </p>
      </section>

      <div className="borrowing-layout">
        <Panel title="borrow_a_book.exe" tone="lilac">
          <BorrowForm lenders={[...lenders.values()]} />
        </Panel>
        {sources.length === 0 ? (
          <div className="empty">
            <BookCover title="?" color="sky" pattern="dots" size={90} />
            <p>No borrowed books. Add one when a friend or the library lends you something.</p>
          </div>
        ) : (
          <ul className="borrower-grid">
            {sources.map((source, i) => (
              <li key={source.name}>
                <Panel title={`${source.name.toLowerCase().replace(/\s+/g, '_')}.card`} tone={source.overdue ? 'pink' : tones[i % tones.length]}>
                  <h2 className="borrower-name">From {source.name}</h2>
                  <ul className="borrower-books">
                    {source.items.map((b) => (
                      <BorrowedBook key={b.id} borrowing={b} />
                    ))}
                  </ul>
                </Panel>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Panel title="given_back.txt" tone="cream" className="history">
        <h2 className="history-title">Given back</h2>
        {history.length === 0 ? (
          <p>Nothing given back yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Book</th>
                  <th scope="col">From</th>
                  <th scope="col">Borrowed</th>
                  <th scope="col">Back</th>
                  <th scope="col">Kept for</th>
                </tr>
              </thead>
              <tbody>
                {history.map((b) => (
                  <tr key={b.id}>
                    <td>{b.title}</td>
                    <td>{b.lender}</td>
                    <td>{formatDate(b.borrowedOn)}</td>
                    <td>{formatDate(b.returnedOn as string)}</td>
                    <td>{plural(daysBetween(b.borrowedOn, b.returnedOn as string), 'day')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  )
}
