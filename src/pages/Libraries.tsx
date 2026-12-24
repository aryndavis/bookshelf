// Every library on the site, so visitors without someone's link can find it.
import { useEffect, useState } from 'react'
import Panel from '../components/Panel'
import WaitlistForm from '../components/waitlist/WaitlistForm'
import { useLibrary } from '../state/LibraryContext'

type Entry = { path: string; name: string }

export default function Libraries() {
  const { listLibraries, libraryPath } = useLibrary()
  const [list, setList] = useState<{ entries: Entry[] } | { error: string }>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!listLibraries) return
    let current = true
    listLibraries().then(
      (entries) => current && setList({ entries }),
      (e: Error) => current && setList({ error: e.message }),
    )
    return () => {
      current = false
    }
  }, [listLibraries, attempt])

  return (
    <>
      <section className="hero" aria-labelledby="libraries-title">
        <h1 id="libraries-title">All libraries</h1>
        <p className="hero-sub">Every shelf on the site. Pick one to browse it.</p>
      </section>
      <Panel title="directory.txt" tone="sky" className="library-directory">
        {!listLibraries ? (
          <p>Demo mode has just this one library.</p>
        ) : !list ? (
          <p role="status">Finding the libraries…</p>
        ) : 'error' in list ? (
          <>
            <p>Couldn’t load the list: {list.error}</p>
            <button
              type="button"
              className="pixel-button"
              onClick={() => {
                setList(undefined)
                setAttempt((n) => n + 1)
              }}
            >
              Try again
            </button>
          </>
        ) : list.entries.length === 0 ? (
          <p>No libraries to list yet.</p>
        ) : (
          <ul className="library-list">
            {list.entries.map((entry) => (
              <li key={entry.path}>
                {/* A full page load: each library is its own app root. */}
                <a href={`/${entry.path}`}>{entry.name}</a>
                {entry.path === libraryPath && <span className="here-tag">you’re here</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <WaitlistForm />
    </>
  )
}
