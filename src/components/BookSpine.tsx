import { useId, type CSSProperties } from 'react'
import { coverAuthor } from '../lib/coverText'
import { spineSize } from '../lib/shelfView'
import type { CoverColor, CoverPattern } from '../lib/types'
import { DARK_COVERS, PALETTE, TILES } from './BookCover'

// Each pattern pixel is this many screen pixels, close to the covers' size on the shelf (100px wide for 32 pixels).
const PIXEL = 3

/**
 * A book spine out, in its cover's colors and pattern, with the title and the author's last name running up it (like
 * the bookshelf on arynlynn.com). They sit on a plain strip so the pattern doesn't make them hard to read.
 */
export default function BookSpine({ id, title, author, color, pattern }: { id: string; title: string; author: string; color: CoverColor; pattern: CoverPattern }) {
  const patternId = useId()
  const { height, width } = spineSize(id, title)
  const name = coverAuthor(author)
  const [main, accent] = PALETTE[color]
  const style = {
    '--spine-h': `${height}px`,
    '--spine-w': `${width}px`,
    '--spine-bg': main,
    '--spine-accent': accent,
    '--spine-ink': DARK_COVERS.has(color) ? '#fffaf0' : '#3b2346',
  } as CSSProperties
  const tile = pattern === 'plain' ? null : TILES[pattern]
  return (
    <span className="book-spine" style={style} aria-hidden="true">
      {tile && (
        <svg className="book-spine-pattern" width="100%" height="100%" shapeRendering="crispEdges" focusable="false">
          <defs>
            <pattern id={patternId} width={tile[0] * PIXEL} height={tile[1] * PIXEL} patternUnits="userSpaceOnUse">
              {tile[2].map(([x, y]) => (
                <rect key={`${x}-${y}`} x={x * PIXEL} y={y * PIXEL} width={PIXEL} height={PIXEL} fill={accent} />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} opacity="0.55" />
        </svg>
      )}
      <span className="book-spine-label">
        <span className="book-spine-title">{title}</span>
        {name && <span className="book-spine-author">{name}</span>}
      </span>
    </span>
  )
}
