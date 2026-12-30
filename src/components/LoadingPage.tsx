// What the main library shows while its books load: the real header (drawn by Layout) and this page's title, so
// the page is readable right away and nothing moves when the books arrive. Notes and the changelog need no library
// data, so they show in full.
import { Route, Routes } from 'react-router-dom'
import Changelog from '../pages/Changelog'
import Notes from '../pages/Notes'

function Waiting({ title, id }: { title?: string; id?: string }) {
  return (
    <div aria-busy="true">
      {title && (
        <section className="hero" aria-labelledby={id}>
          <h1 id={id}>{title}</h1>
        </section>
      )}
      <p className="hint" role="status">
        Opening the library…
      </p>
    </div>
  )
}

/** The titles match each page's own, so the heading stays put when the page itself takes over. */
export default function LoadingPage() {
  return (
    <Routes>
      <Route index element={<Waiting title="Book catalog" id="catalog-title" />} />
      <Route path="stats" element={<Waiting title="Library stats" id="stats-title" />} />
      <Route path="libraries" element={<Waiting title="All libraries" id="libraries-title" />} />
      <Route path="changelog" element={<Changelog />} />
      <Route path="notes" element={<Notes />} />
      <Route path="notes/:slug" element={<Notes />} />
      <Route path="*" element={<Waiting />} />
    </Routes>
  )
}
