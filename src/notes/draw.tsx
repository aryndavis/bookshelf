// A tiny drawing kit for the diagrams in the engineering notes: pixel-style tables, boxes, arrows and labels in the
// site's own colors. Everything is plain SVG, so it scales with the page and picks up the site's fonts.
import { createContext, useContext, useId, type ReactNode } from 'react'

export type Tone = 'pink' | 'mint' | 'sky' | 'yellow' | 'lilac' | 'card' | 'paper' | 'red'

const FILL: Record<Tone, string> = {
  pink: 'var(--pink)',
  mint: 'var(--mint)',
  sky: 'var(--sky)',
  yellow: 'var(--yellow)',
  lilac: 'var(--lilac)',
  card: 'var(--card)',
  paper: 'var(--paper)',
  red: 'var(--stamp-red)',
}

const ArrowId = createContext('')

/** A diagram: a scalable picture with a caption, read out by screen readers as its `alt` text. */
export function Figure({ width, height, alt, caption, children }: { width: number; height: number; alt: string; caption: ReactNode; children: ReactNode }) {
  const id = useId().replace(/:/g, '')
  return (
    <figure className="note-figure">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={alt} className="note-svg">
        <defs>
          <marker id={`arrow-${id}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M0,0 L8,4 L0,8 Z" style={{ fill: 'var(--ink)' }} />
          </marker>
        </defs>
        <ArrowId.Provider value={`arrow-${id}`}>{children}</ArrowId.Provider>
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

/** A box with a hard pixel shadow, like the site's windows. */
export function Box({ x, y, w, h, tone = 'card', dashed, shadow = true }: { x: number; y: number; w: number; h: number; tone?: Tone; dashed?: boolean; shadow?: boolean }) {
  return (
    <g>
      {shadow && <rect x={x + 4} y={y + 4} width={w} height={h} style={{ fill: 'var(--ink)', opacity: 0.2 }} />}
      <rect x={x} y={y} width={w} height={h} style={{ fill: FILL[tone], stroke: 'var(--ink)', strokeWidth: 3, strokeDasharray: dashed ? '8 6' : undefined }} />
    </g>
  )
}

type TextProps = { x: number; y: number; children: ReactNode; size?: number; anchor?: 'start' | 'middle' | 'end'; font?: 'pixel' | 'terminal' | 'sans'; bold?: boolean; tone?: 'ink' | 'red' | 'faint' }

/** A line of text. `font` picks the site's pixel heading font, its terminal font, or plain sans. */
export function Text({ x, y, children, size = 16, anchor = 'start', font = 'sans', bold, tone = 'ink' }: TextProps) {
  const color = tone === 'red' ? 'var(--stamp-red)' : 'var(--ink)'
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      dominantBaseline="middle"
      style={{ fill: color, opacity: tone === 'faint' ? 0.55 : 1, font: `${bold ? 600 : 400} ${size}px var(--${font})` }}
    >
      {children}
    </text>
  )
}

/** A labeled box: a title in the pixel font, with optional smaller lines under it. */
export function Card({ x, y, w, h, tone, title, lines = [], dashed }: { x: number; y: number; w: number; h: number; tone?: Tone; title: string; lines?: string[]; dashed?: boolean }) {
  const top = y + h / 2 - (lines.length * 18) / 2
  return (
    <g>
      <Box x={x} y={y} w={w} h={h} tone={tone} dashed={dashed} />
      <Text x={x + w / 2} y={top} anchor="middle" font="pixel" size={17} bold>
        {title}
      </Text>
      {lines.map((line, i) => (
        <Text key={line} x={x + w / 2} y={top + 20 + i * 18} anchor="middle" size={13}>
          {line}
        </Text>
      ))}
    </g>
  )
}

/** An arrow from one point to another, through optional bends, with an optional label at its middle. */
export function Arrow({ points, label, labelAt, dashed, both }: { points: [number, number][]; label?: string; labelAt?: [number, number]; dashed?: boolean; both?: boolean }) {
  const marker = useContext(ArrowId)
  const mid = labelAt ?? [(points[0][0] + points.at(-1)![0]) / 2, (points[0][1] + points.at(-1)![1]) / 2 - 12]
  return (
    <g>
      <polyline
        points={points.map((p) => p.join(',')).join(' ')}
        markerEnd={`url(#${marker})`}
        markerStart={both ? `url(#${marker})` : undefined}
        style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 3, strokeDasharray: dashed ? '7 5' : undefined }}
      />
      {label && (
        <Text x={mid[0]} y={mid[1]} anchor="middle" size={14} font="terminal">
          {label}
        </Text>
      )}
    </g>
  )
}

export interface Row {
  cells: string[]
  tone?: Tone
  /** Drawn faded, for rows a reader can't see. */
  hidden?: boolean
  /** Crossed out, for rows the database refuses. */
  refused?: boolean
}

/** A database table: a title bar, column names, and rows. `widths` are each column's width in pixels. */
export function Table({ x, y, title, columns, widths, rows, tone = 'sky', locked }: { x: number; y: number; title: string; columns: string[]; widths: number[]; rows: Row[]; tone?: Tone; locked?: boolean }) {
  const w = widths.reduce((a, b) => a + b, 0)
  const rowH = 26
  const h = 30 + rowH * (rows.length + 1)
  const starts = widths.map((_, i) => x + widths.slice(0, i).reduce((a, b) => a + b, 0))
  return (
    <g>
      <Box x={x} y={y} w={w} h={h} />
      <rect x={x} y={y} width={w} height={30} style={{ fill: FILL[tone], stroke: 'var(--ink)', strokeWidth: 3 }} />
      <Text x={x + 10} y={y + 16} font="pixel" size={15} bold>
        {title}
      </Text>
      {locked && <Lock x={x + w - 24} y={y + 6} />}
      {columns.map((column, i) => (
        <Text key={column} x={starts[i] + 8} y={y + 30 + rowH / 2 + 1} font="terminal" size={16} bold>
          {column}
        </Text>
      ))}
      <line x1={x} x2={x + w} y1={y + 30 + rowH} y2={y + 30 + rowH} style={{ stroke: 'var(--ink)', strokeWidth: 2 }} />
      {rows.map((row, r) => {
        const ry = y + 30 + rowH * (r + 1)
        return (
          <g key={r} style={{ opacity: row.hidden ? 0.3 : 1 }}>
            {row.tone && <rect x={x + 1.5} y={ry + 1} width={w - 3} height={rowH - 1} style={{ fill: FILL[row.tone] }} />}
            {row.cells.map((cell, i) => (
              <Text key={i} x={starts[i] + 8} y={ry + rowH / 2 + 1} size={13}>
                {cell}
              </Text>
            ))}
            {row.refused && <line x1={x + 6} x2={x + w - 6} y1={ry + rowH / 2} y2={ry + rowH / 2} style={{ stroke: 'var(--stamp-red)', strokeWidth: 3 }} />}
          </g>
        )
      })}
    </g>
  )
}

/** A small pixel padlock, for tables nobody can read directly. */
export function Lock({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x + 3} y={y} width={12} height={10} rx={6} style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 3 }} />
      <rect x={x} y={y + 7} width={18} height={12} style={{ fill: 'var(--yellow)', stroke: 'var(--ink)', strokeWidth: 2.5 }} />
    </g>
  )
}

/** A little person, for who is asking: a visitor, an owner. */
export function Person({ x, y, tone = 'pink', label }: { x: number; y: number; tone?: Tone; label?: string }) {
  return (
    <g>
      <rect x={x - 9} y={y - 30} width={18} height={18} style={{ fill: FILL[tone], stroke: 'var(--ink)', strokeWidth: 3 }} />
      <rect x={x - 15} y={y - 9} width={30} height={22} style={{ fill: FILL[tone], stroke: 'var(--ink)', strokeWidth: 3 }} />
      {label && (
        <Text x={x} y={y + 28} anchor="middle" font="pixel" size={14} bold>
          {label}
        </Text>
      )}
    </g>
  )
}

/** A rubber stamp: OK in blue, or NO in red. */
export function Stamp({ x, y, ok, text }: { x: number; y: number; ok: boolean; text?: string }) {
  const color = ok ? 'var(--stamp-blue)' : 'var(--stamp-red)'
  const label = text ?? (ok ? 'OK' : 'NO')
  const w = 14 + label.length * 11
  return (
    <g transform={`rotate(-8 ${x} ${y})`}>
      <rect x={x - w / 2} y={y - 14} width={w} height={28} style={{ fill: 'none', stroke: color, strokeWidth: 3 }} />
      <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle" style={{ fill: color, font: '600 16px var(--pixel)' }}>
        {label}
      </text>
    </g>
  )
}
