import { describe, expect, it } from 'vitest'
import { DEFAULT_ICON, GENRE_ICONS, iconFor } from './genreIcons'
import { GENRE_NAMES } from './genres'

describe('iconFor', () => {
  it.each([
    ['Fantasy', 'Fantasy'],
    ['fantasy', 'Fantasy'],
    ['Children’s', 'Children’s'],
    ["Children's", 'Children’s'],
    ['Kids', 'Children’s'],
    ['Sci-Fi', 'Science Fiction'],
    ['Historical Fiction', 'Historical Fiction'],
    ['Contemporary Fiction', 'Fiction'],
    ['Cookbook', 'Cooking'],
    ['Knitting', DEFAULT_ICON],
    ['Biographies', 'Biography'],
    ['Mysteries', 'Mystery'],
    ['Graphic Novels', 'Graphic Novel'],
    ['Kids Books', 'Children’s'],
    ['YA Romance', 'Romance'],
    ['Poésie', DEFAULT_ICON],
    ['Drama', 'Drama'],
    ['Plays', 'Drama'],
    ['Theatre', 'Drama'],
    ['LGBTQ+', 'LGBTQ+'],
    ['Humor & Satire', 'Humor & Satire'],
    ['Satire', 'Humor & Satire'],
    ['Queer fiction', 'LGBTQ+'],
    ['Literary Fiction', 'Literary Fiction'],
    ['Western', 'Westerns'],
    ['English literature', DEFAULT_ICON],
    // Names inherited from Object must not count as aliases
    ['Constructor', DEFAULT_ICON],
    ['toString', DEFAULT_ICON],
    ['__proto__', DEFAULT_ICON],
    ['', DEFAULT_ICON],
    [undefined, DEFAULT_ICON],
  ])('%s → %s', (genre, icon) => {
    expect(iconFor(genre)).toBe(icon)
  })

  it('has an icon for every genre Open Library details can fill in, and no others', () => {
    expect(Object.keys(GENRE_ICONS).sort()).toEqual([...GENRE_NAMES].sort())
  })

  it('draws every icon on the same 7 × 7 grid', () => {
    for (const [genre, rows] of Object.entries(GENRE_ICONS)) {
      expect(rows, genre).toHaveLength(7)
      for (const row of rows) expect(row, genre).toMatch(/^[.#]{7}$/)
    }
  })
})
