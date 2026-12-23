import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { libraryHandle, RESERVED } from './libraryPath'

describe('libraryHandle', () => {
  it('reads the handle from any page of a library', () => {
    expect(libraryHandle('/cynthia')).toBe('cynthia')
    expect(libraryHandle('/cynthia/')).toBe('cynthia')
    expect(libraryHandle('/cynthia/book/123/edit')).toBe('cynthia')
    expect(libraryHandle('/Cynthia/loans')).toBe('cynthia')
  })

  it('leaves the site owner’s pages at the root alone', () => {
    for (const path of ['/', '', '/add', '/book/123', '/loans', '/borrowing', '/backup', '/changelog', '/signin', '/libraries', '/assets/index.js']) {
      expect(libraryHandle(path)).toBeNull()
    }
  })

  it('ignores anything that can’t be a handle', () => {
    expect(libraryHandle('/favicon.ico')).toBeNull()
    expect(libraryHandle('/a')).toBeNull()
    expect(libraryHandle('/-cynthia')).toBeNull()
    expect(libraryHandle(`/${'a'.repeat(31)}`)).toBeNull()
  })

  it('reserves the same paths as the database', () => {
    const sql = readFileSync(new URL('../../supabase/update-2026-12-library-list.sql', import.meta.url), 'utf8')
    const list = sql.match(/handle not in \(([^)]*)\)/)![1]
    expect(list.match(/'([^']+)'/g)!.map((word) => word.slice(1, -1))).toEqual(RESERVED)
  })
})
