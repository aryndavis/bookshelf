import { describe, expect, it } from 'vitest'
import { cardFile, plural } from './words'

describe('plural', () => {
  it.each([
    [1, 'day', undefined, '1 day'],
    [0, 'day', undefined, '0 days'],
    [3, 'book', undefined, '3 books'],
    [1, 'person', 'people', '1 person'],
    [2, 'person', 'people', '2 people'],
  ])('%i %s (%s) → %s', (n, one, many, text) => {
    expect(plural(n, one, many)).toBe(text)
  })
})

describe('cardFile', () => {
  it('makes a name into a file name', () => {
    expect(cardFile('Priya Rao')).toBe('priya_rao.card')
    expect(cardFile('Brooklyn  Public Library')).toBe('brooklyn_public_library.card')
  })
})
