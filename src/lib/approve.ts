// Helpers for the Approve button on the site owner's waitlist: a suggested handle and name, and the email that
// sends someone their new library.
import { RESERVED } from './libraryPath'
import type { ApprovedLibrary } from './types'

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ''

/** A handle to start from: their first name, lowercase, letters and numbers only. Empty when that won't do. */
export function suggestHandle(name: string): string {
  const handle = firstName(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 30)
  return handle.length >= 2 && !RESERVED.includes(handle) ? handle : ''
}

/** "Dana’s Library", from the name they gave on the waitlist. */
export function suggestLibraryName(name: string): string {
  const first = firstName(name)
  return first ? `${first}’s Library`.slice(0, 60) : ''
}

/** The email to send once Approve has made their library: its link, and how to sign in with the one-time password. */
export function approvalEmail(approved: ApprovedLibrary, origin: string): { subject: string; body: string } {
  const link = `${origin}/${approved.handle}`
  const first = firstName(approved.requesterName) || 'there'
  return {
    subject: 'Your library is ready',
    body: [
      `Hi ${first},`,
      `You’re off the waitlist! Your library is ready at ${link}`,
      `To sign in, open that link, tap Librarian sign in, and use this email address with this password: ${approved.password}`,
      'Once you’re in, you can change your password on your library’s Backup page.',
      'Aryn',
    ].join('\n\n'),
  }
}

/** A mailto: link that opens the email ready to send. */
export function approvalMailto(approved: ApprovedLibrary, origin: string): string {
  const { subject, body } = approvalEmail(approved, origin)
  return `mailto:${encodeURIComponent(approved.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
