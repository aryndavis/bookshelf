import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogCsv, downloadCsv, downloadJson } from './backup'
import type { Book, Borrowing, Loan } from './types'

const book = (patch: Partial<Book>): Book => ({
  id: 'b1',
  title: 'Matilda',
  author: 'Roald Dahl',
  isbn: null,
  genre: '',
  year: 1988,
  pages: null,
  coverColor: 'pink',
  coverPattern: 'hearts',
  readingStatus: 'read',
  startedOn: null,
  finishedOn: null,
  notes: '',
  acquiredOn: '2026-10-01',
  createdAt: '2026-10-01',
  ...patch,
})

const rows = (csv: string) => csv.replace(/^﻿/, '').split('\r\n')

describe('catalogCsv', () => {
  it('starts with a UTF-8 byte-order mark and a header row', () => {
    const csv = catalogCsv([], [])
    expect(csv.startsWith('﻿')).toBe(true)
    expect(rows(csv)[0]).toBe('"Title","Author","ISBN","Genre","Year","Pages","Reading status","Started","Finished","Acquired","Checked out to","Out since","Due","Notes"')
  })

  it('quotes cells and escapes quotes', () => {
    const [, row] = rows(catalogCsv([book({ title: 'The "Big" Book, Vol. 1' })], []))
    expect(row.startsWith('"The ""Big"" Book, Vol. 1","Roald Dahl"')).toBe(true)
  })

  it('defuses values a spreadsheet would run as formulas', () => {
    const [, row] = rows(catalogCsv([book({ title: '=HYPERLINK("http://evil")', author: '+1', notes: '@sum' })], []))
    expect(row).toContain(`"'=HYPERLINK(""http://evil"")"`)
    expect(row).toContain(`"'+1"`)
    expect(row).toContain(`"'@sum"`)
  })

  it('writes the reading status in words, and leaves it blank when not set', () => {
    const [, read, unset] = rows(catalogCsv([book({}), book({ id: 'b2', readingStatus: null })], []))
    expect(read).toContain('"1988","","Read","","","2026-10-01"')
    expect(unset).toContain('"1988","","","","","2026-10-01"')
  })

  it('writes the reading dates when they’re set', () => {
    const [, row] = rows(catalogCsv([book({ startedOn: '2026-10-05', finishedOn: '2026-10-12' })], []))
    expect(row).toContain('"Read","2026-10-05","2026-10-12","2026-10-01"')
  })

  it('shows who has a book only for open loans', () => {
    const loans: Loan[] = [
      { id: 'l1', bookId: 'b1', borrower: 'Sam', contact: '', loanedOn: '2026-10-02', dueOn: '2026-10-23', returnedOn: null, notes: '', createdAt: '' },
      { id: 'l2', bookId: 'b2', borrower: 'Priya', contact: '', loanedOn: '2026-09-01', dueOn: null, returnedOn: '2026-09-10', notes: '', createdAt: '' },
    ]
    const [, out, back] = rows(catalogCsv([book({}), book({ id: 'b2', title: 'Survivor' })], loans))
    expect(out).toContain('"Sam","2026-10-02","2026-10-23"')
    expect(back).not.toContain('Priya')
  })
})

describe('downloads', () => {
  const saved: { name: string; blob: Blob }[] = []

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 17, 10))
    saved.length = 0
    let blob: Blob
    vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => {
      blob = file as Blob
      return 'blob:library'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const link = { href: '', download: '', click: () => saved.push({ name: link.download, blob }) }
    vi.stubGlobal('document', { createElement: () => link })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('saves the full backup as dated JSON with every book, loan and borrowed book', async () => {
    const books = [book({})]
    const loans = [{ id: 'l1', bookId: 'b1' } as Loan]
    const borrowings = [{ id: 'x1', title: 'Kindred' } as Borrowing]
    downloadJson(books, loans, borrowings)
    expect(saved.map((file) => [file.name, file.blob.type])).toEqual([['library-backup-2026-12-17.json', 'application/json']])
    expect(JSON.parse(await saved[0].blob.text())).toEqual({ exportedAt: new Date().toISOString(), books, loans, borrowings })
  })

  it('saves the catalog as a dated spreadsheet', async () => {
    downloadCsv([book({})], [])
    expect(saved.map((file) => [file.name, file.blob.type])).toEqual([['library-catalog-2026-12-17.csv', 'text/csv;charset=utf-8']])
    // Blob.text() drops the byte-order mark, so compare without it.
    expect(await saved[0].blob.text()).toBe(catalogCsv([book({})], []).slice(1))
  })

  it('frees the file from memory once the download has started', () => {
    downloadCsv([], [])
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:library')
  })
})
