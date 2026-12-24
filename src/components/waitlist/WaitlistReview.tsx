// The waitlist, for the site owner: who has asked for a library, with a way to take them off the list once handled.
// "Done" hides the person right away but only deletes them after a few seconds, so a misclick can be undone.
import { useCallback, useEffect, useRef, useState } from 'react'
import { formatDate, toIsoDate } from '../../lib/dates'
import type { LibraryRequest } from '../../lib/types'
import { UNDO_MS, WAITLIST_CHANGED } from '../../lib/waitlist'
import { plural } from '../../lib/words'
import { useLibrary } from '../../state/LibraryContext'
import FormError from '../FormError'
import Panel from '../Panel'

const oldestFirst = (a: LibraryRequest, b: LibraryRequest) => a.createdAt.localeCompare(b.createdAt)

export default function WaitlistReview() {
  const { listRequests, dismissRequest } = useLibrary()
  const [requests, setRequests] = useState<LibraryRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // The person just taken off, while Undo is still offered.
  const [removed, setRemoved] = useState<LibraryRequest | null>(null)
  const pending = useRef<{ request: LibraryRequest; timer: number } | null>(null)

  const load = useCallback(() => {
    if (!listRequests) return
    listRequests().then(setRequests, (e: Error) => setError(e.message))
  }, [listRequests])
  useEffect(load, [load])

  // Really takes them off the list. If that fails, they come back with the error.
  const commit = useCallback(
    (request: LibraryRequest) => {
      dismissRequest!(request.id).then(
        () => window.dispatchEvent(new Event(WAITLIST_CHANGED)),
        (e: Error) => {
          setError(e.message)
          setRequests((list) => list && [...list, request].sort(oldestFirst))
        },
      )
    },
    [dismissRequest],
  )

  // Leaving the page doesn't cancel a "Done": it's carried out straight away.
  useEffect(
    () => () => {
      if (!pending.current) return
      window.clearTimeout(pending.current.timer)
      commit(pending.current.request)
    },
    [commit],
  )

  const finishPending = () => {
    if (!pending.current) return
    window.clearTimeout(pending.current.timer)
    commit(pending.current.request)
    pending.current = null
  }

  const dismiss = (request: LibraryRequest) => {
    setError(null)
    finishPending()
    setRequests((list) => list && list.filter((r) => r.id !== request.id))
    setRemoved(request)
    const timer = window.setTimeout(() => {
      pending.current = null
      setRemoved(null)
      commit(request)
    }, UNDO_MS)
    pending.current = { request, timer }
  }

  const undo = () => {
    if (!pending.current) return
    window.clearTimeout(pending.current.timer)
    const { request } = pending.current
    pending.current = null
    setRemoved(null)
    setRequests((list) => list && [...list, request].sort(oldestFirst))
  }

  if (!listRequests) return null
  return (
    <Panel title="waitlist.txt" tone="yellow">
      <h2 className="panel-heading">Waitlist</h2>
      {requests === null && !error && <p role="status">Checking the waitlist…</p>}
      {requests?.length === 0 && <p>Nobody’s waiting for a library right now.</p>}
      {requests && requests.length > 0 && (
        <>
          <p>
            {plural(requests.length, 'person', 'people')} would like a library. Nothing has been created for them. To say yes, follow “Adding a library”
            in the README, then take them off the list here.
          </p>
          <ul className="waitlist-list">
            {requests.map((r) => (
              <li key={r.id}>
                <span>
                  <strong>{r.name}</strong> <a href={`mailto:${encodeURIComponent(r.email)}`}>{r.email}</a>
                  <span className="hint"> since {formatDate(toIsoDate(new Date(r.createdAt)))}</span>
                </span>
                <button type="button" className="pixel-button secondary" onClick={() => dismiss(r)} aria-label={`Take ${r.name} off the waitlist`}>
                  Done
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div role="status" className="waitlist-undo">
        {removed && (
          <>
            <span>Took {removed.name} off the waitlist.</span>
            <button type="button" className="pixel-button secondary" onClick={undo}>
              Undo
            </button>
          </>
        )}
      </div>
      <FormError message={error} />
    </Panel>
  )
}
