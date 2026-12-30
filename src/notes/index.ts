// The engineering notes on the site owner's library, newest first. Each has an address under /notes.
import ManyLibraries from './ManyLibraries'

export interface Note {
  slug: string
  title: string
  /** One line for the list of notes. */
  summary: string
  /** ISO date (YYYY-MM-DD) it was written. */
  date: string
  Body: () => React.JSX.Element
}

export const NOTES: Note[] = [
  {
    slug: 'one-library-to-many',
    title: 'One library to many: the database side',
    summary: 'How this site went from holding my books to holding anyone’s: owners on every row, Row Level Security, locked tables, and migrations you can run twice.',
    date: '2026-12-27',
    // Part of the main download (about 10 KB), so a note shows with the page instead of after it.
    Body: ManyLibraries,
  },
]

export const findNote = (slug: string | undefined) => NOTES.find((note) => note.slug === slug)
