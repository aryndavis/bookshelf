import { useState } from 'react'
import { Link } from 'react-router-dom'

/**
 * A folded guide on the catalog page: what visitors can do, and what a librarian can keep track of once signed in.
 * It starts open for a librarian whose library is still empty, and closed for everyone else.
 */
export default function HowItWorks({ startOpen }: { startOpen: boolean }) {
  // Read once, so adding the first book doesn't snap the guide shut while it's being read.
  const [initiallyOpen] = useState(startOpen)
  return (
    <details className="how-it-works panel tone-sky" open={initiallyOpen}>
      <summary className="panel-bar">
        <span>✦ How this library works</span>
        <span className="panel-stripes" aria-hidden="true" />
        <span className="how-toggle" aria-hidden="true" />
      </summary>
      <div className="panel-body panel-grid">
        <section aria-labelledby="how-browse">
          <h2 id="how-browse" className="panel-heading">
            Browsing
          </h2>
          <ul>
            <li>Tap a cover to open the book’s page. If it’s lent out, you’ll see when it’s due back.</li>
            <li>Search by title, author, or genre, and filter by what’s on the shelf, checked out, or overdue, or by reading status.</li>
            <li>The New arrivals shelf holds the eight newest books from the last 45 days.</li>
            <li>The Genre key bookmark explains the little icons on the covers.</li>
            <li>
              <Link to="/stats">Stats</Link> adds up the library: total pages, genres, the longest and oldest books, and what’s been read.
            </li>
            <li>
              <Link to="/libraries">Browse other libraries</Link> lists every library on the site.
            </li>
          </ul>
        </section>
        <section aria-labelledby="how-yours">
          <h2 id="how-yours" className="panel-heading">
            If this is your library
          </h2>
          <ul>
            <li>Sign in with Librarian sign in. Anyone can browse your library, but only you can change it.</li>
            <li>
              <strong>+ Add a book</strong> by scanning the barcode on the back cover with your phone or typing its ISBN. The title, author, genre, and
              year fill in for you. Then pick a cover, or tap Surprise me.
            </li>
            <li>Mark each book To be read, Reading, or Read, with the dates you started and finished it.</li>
            <li>
              Lend a book with <strong>Stamp &amp; check out</strong> on its page, with an optional due date. <strong>Who has what</strong> shows
              everyone who has your books, and what’s overdue.
            </li>
            <li>
              <strong>Borrowing</strong> keeps track of books you’ve borrowed from friends or the public library, with their due dates. Only you
              can see it.
            </li>
            <li>
              <strong>Backup</strong> downloads your whole library as a spreadsheet or a full backup file.
            </li>
          </ul>
        </section>
      </div>
    </details>
  )
}
