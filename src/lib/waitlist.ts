// Checking a waitlist sign-up before it's sent. The database checks the same things (supabase/update-2026-12-waitlist.sql).

export const NAME_MAX = 80

/** Something@something.something, with no spaces: enough to catch a typo, without refusing real addresses. */
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** What's wrong with a sign-up, in words, or null when it's ready to send. */
export function waitlistProblem(name: string, email: string): string | null {
  if (!name.trim()) return 'Add your name.'
  if (name.trim().length > NAME_MAX) return `Keep your name to ${NAME_MAX} characters or fewer.`
  const address = email.trim()
  if (!EMAIL.test(address) || address.length > 254) return 'That email doesn’t look right. Check it and try again.'
  return null
}

/** Fired on window when the waitlist changes, so the "waiting" count beside the Backup link catches up. */
export const WAITLIST_CHANGED = 'waitlist-changed'

/** How long "Done" can be undone before the person is really taken off the list. */
export const UNDO_MS = 8000
