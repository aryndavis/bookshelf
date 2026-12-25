import { describe, expect, it } from 'vitest'
import { readShelfView, saveShelfView, SHELF_VIEW_KEY, spineSize } from './shelfView'

const memory = (start: Record<string, string> = {}) => {
  const data = new Map(Object.entries(start))
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), data }
}
const broken = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('the New arrivals view', () => {
  it('starts on covers, and remembers spines once picked', () => {
    const storage = memory()
    expect(readShelfView(storage)).toBe('covers')
    saveShelfView('spines', storage)
    expect(storage.data.get(SHELF_VIEW_KEY)).toBe('spines')
    expect(readShelfView(storage)).toBe('spines')
    saveShelfView('covers', storage)
    expect(readShelfView(storage)).toBe('covers')
  })

  it('treats anything else, missing storage, or blocked storage as covers', () => {
    expect(readShelfView(memory({ [SHELF_VIEW_KEY]: 'sideways' }))).toBe('covers')
    expect(readShelfView(undefined)).toBe('covers')
    expect(readShelfView(broken)).toBe('covers')
    expect(() => saveShelfView('spines', broken)).not.toThrow()
  })
})

describe('spine sizes', () => {
  it('give each book the same height every time, within 132 to 163 pixels', () => {
    expect(spineSize('book-1', 'Sula')).toEqual(spineSize('book-1', 'Sula'))
    const heights = ['a', 'b', 'c', 'book-1', 'f3e1c2a0-9b7d-4c1e-8a2b-1234567890ab'].map((id) => spineSize(id, 'Sula').height)
    expect(heights.every((h) => h >= 132 && h <= 163)).toBe(true)
    expect(new Set(heights).size).toBeGreaterThan(1)
  })

  it('are wider for longer titles, from 44 up to 64 pixels', () => {
    expect(spineSize('x', '').width).toBe(44)
    expect(spineSize('x', 'Sula').width).toBe(46)
    expect(spineSize('x', 'From #BlackLivesMatter to Black Liberation').width).toBe(64)
    // Emoji count as one character each, not two.
    expect(spineSize('x', '📚📚').width).toBe(45)
  })
})
