import { describe, expect, it } from 'vitest'
import { blank, mergeLookup, parseDraft, toDraft, type Draft } from './bookDraft'
import { today } from './dates'

const draft = (patch: Partial<Draft> = {}): Draft => ({ ...toDraft(blank()), title: 'Matilda', ...patch })

describe('parseDraft', () => {
  it('trims text and turns numbers and the ISBN into values', () => {
    const parsed = parseDraft(draft({ title: '  Matilda ', author: ' Roald Dahl ', isbn: '978-0-14-241037-1', year: '1988', pages: '240' }))
    expect(parsed).toMatchObject({ title: 'Matilda', author: 'Roald Dahl', isbn: '9780142410371', year: 1988, pages: 240 })
  })

  it('leaves blank optional fields empty', () => {
    expect(parseDraft(draft())).toMatchObject({ isbn: null, year: null, pages: null })
  })

  it.each([
    [{ title: '  ' }, 'Every book needs a title.'],
    [{ isbn: '12345' }, 'That ISBN doesn’t look right. It should be 10 or 13 digits.'],
    [{ year: '19.5' }, 'Year should be a number like 1998.'],
    [{ pages: '0' }, 'Pages should be a whole number.'],
    [{ acquiredOn: '' }, 'When did it join the library?'],
    [{ acquiredOn: '2999-01-01' }, 'The date it joined the library can’t be in the future.'],
  ])('explains what to fix: %o', (patch, message) => {
    expect(parseDraft(draft(patch))).toBe(message)
  })

  it('starts a new book today, to be read', () => {
    expect(blank()).toMatchObject({ acquiredOn: today(), readingStatus: 'to-read', title: '' })
  })
})

describe('mergeLookup', () => {
  const found = { title: 'Matilda', author: 'Roald Dahl', genre: 'Children', year: 1988, pages: 240 }

  it('fills an untouched draft from the match', () => {
    const start = draft({ title: '', author: '' })
    expect(mergeLookup(start, start, '9780142410371', found)).toMatchObject({ isbn: '9780142410371', title: 'Matilda', author: 'Roald Dahl', genre: 'Children', year: '1988', pages: '240' })
  })

  it('keeps a title typed while the lookup ran, and details already filled in', () => {
    const start = draft({ title: '', author: '' })
    const typed = { ...start, title: 'My copy', pages: '99' }
    expect(mergeLookup(typed, start, '9780142410371', found)).toMatchObject({ title: 'My copy', author: 'Roald Dahl', pages: '99', year: '1988' })
  })
})
