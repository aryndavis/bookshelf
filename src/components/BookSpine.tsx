import type { CSSProperties } from 'react'
import { spineSize } from '../lib/shelfView'
import type { CoverColor } from '../lib/types'
import { DARK_COVERS, PALETTE } from './BookCover'

/** A book spine out, in its cover's colors, with the title running up it (like the bookshelf on arynlynn.com). */
export default function BookSpine({ id, title, color }: { id: string; title: string; color: CoverColor }) {
  const { height, width } = spineSize(id, title)
  const [main, accent] = PALETTE[color]
  const style = {
    '--spine-h': `${height}px`,
    '--spine-w': `${width}px`,
    '--spine-bg': main,
    '--spine-accent': accent,
    '--spine-ink': DARK_COVERS.has(color) ? '#fffaf0' : '#3b2346',
  } as CSSProperties
  return (
    <span className="book-spine" style={style} aria-hidden="true">
      <span className="book-spine-title">{title}</span>
    </span>
  )
}
