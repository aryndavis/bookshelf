/**
 * The app's own top-level paths. No library can take one of these as its handle (the same list is in
 * supabase/update-2026-12-notes.sql).
 */
export const RESERVED = ['add', 'assets', 'backup', 'book', 'borrowing', 'changelog', 'libraries', 'loans', 'notes', 'signin', 'stats']

const HANDLE = /^[a-z0-9][a-z0-9-]{1,29}$/

/**
 * Which library an address is for: the handle in `/cynthia/book/…`, or null for the site owner's library at `/`.
 * Every page of a library lives under its handle, so the app treats `/<handle>` as its root.
 */
export function libraryHandle(pathname: string): string | null {
  const first = (pathname.split('/')[1] ?? '').toLowerCase()
  return HANDLE.test(first) && !RESERVED.includes(first) ? first : null
}
