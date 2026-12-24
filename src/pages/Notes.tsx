// Engineering notes: how parts of the library were built. Only on the site owner's library, at /notes.
import { Suspense } from 'react'
import { Link, useParams } from 'react-router-dom'
import NotInCatalog from '../components/NotInCatalog'
import Panel from '../components/Panel'
import { formatDate } from '../lib/dates'
import { findNote, NOTES } from '../notes'
import { useLibrary } from '../state/LibraryContext'

export default function Notes() {
  const { libraryPath } = useLibrary()
  const { slug } = useParams()
  if (libraryPath !== '') return <NotInCatalog message="This page wandered off the shelf." />

  if (slug !== undefined) {
    const note = findNote(slug)
    if (!note) return <NotInCatalog message="There’s no note at this address." />
    return (
      <article className="note" aria-labelledby="note-title">
        <p className="breadcrumb">
          <Link to="/notes">← All notes</Link>
        </p>
        <p className="change-date">{formatDate(note.date)}</p>
        <h1 id="note-title">{note.title}</h1>
        <Suspense fallback={<p className="hint">Opening the note…</p>}>
          <note.Body />
        </Suspense>
      </article>
    )
  }

  return (
    <>
      <section className="hero" aria-labelledby="notes-title">
        <h1 id="notes-title">Engineering notes</h1>
        <p className="hero-sub">How parts of this library were built.</p>
      </section>
      <ul className="notes-list">
        {NOTES.map((note) => (
          <li key={note.slug}>
            <Panel title={`${note.slug}.md`} tone="sky">
              <p className="change-date">{formatDate(note.date)}</p>
              <h2 className="panel-heading">
                <Link to={`/notes/${note.slug}`}>{note.title}</Link>
              </h2>
              <p>{note.summary}</p>
            </Panel>
          </li>
        ))}
      </ul>
    </>
  )
}
