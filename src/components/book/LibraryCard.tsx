import type { CSSProperties } from 'react'
import { stampDate } from '../../lib/dates'
import type { Book, Loan } from '../../lib/types'

/** The pocket card from inside an old library book, listing every loan. */
export default function LibraryCard({ book, loans }: { book: Book; loans: Loan[] }) {
  const rows = [...loans].sort((a, b) => a.loanedOn.localeCompare(b.loanedOn))
  return (
    <section className="library-card" aria-labelledby="card-title">
      <h2 id="card-title">
        <span>Date due</span> · {book.title}
      </h2>
      {rows.length === 0 ? (
        <p className="card-empty">Never been checked out. A fresh card!</p>
      ) : (
        <div className="card-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Out</th>
                <th scope="col">Borrower</th>
                <th scope="col">Due</th>
                <th scope="col">Back</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((loan, i) => (
                <tr key={loan.id} style={{ '--tilt': `${((i * 7) % 5) - 2}deg` } as CSSProperties}>
                  <td>{stampDate(loan.loanedOn)}</td>
                  <td>{loan.borrower}</td>
                  <td>{loan.dueOn ? stampDate(loan.dueOn) : '—'}</td>
                  <td>{loan.returnedOn ? stampDate(loan.returnedOn) : <em>still out</em>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
