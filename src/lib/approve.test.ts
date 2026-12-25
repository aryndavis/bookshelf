import { describe, expect, it } from 'vitest'
import { passwordProblem } from '../components/backup/ChangePassword'
import { approvalEmail, approvalMailto, suggestHandle, suggestLibraryName } from './approve'

const approved = { handle: 'dana', name: 'Dana’s Library', email: 'dana+books@example.com', requesterName: 'Dana Reed', password: 'k7pd-x3mq-2hra' }

describe('Approve helpers', () => {
  it('suggests a handle from the first name, or nothing when it won’t do', () => {
    expect(suggestHandle('Dana Reed')).toBe('dana')
    expect(suggestHandle('  Zoë  Ng')).toBe('zoe')
    expect(suggestHandle('Mary-Kate Olsen')).toBe('marykate')
    expect(suggestHandle('J Smith')).toBe('')
    expect(suggestHandle('Stats Person')).toBe('')
    expect(suggestHandle('李')).toBe('')
  })

  it('suggests a library name from the first name', () => {
    expect(suggestLibraryName('Dana Reed')).toBe('Dana’s Library')
    expect(suggestLibraryName('   ')).toBe('')
  })

  it('writes the email with the link, the password, and how to change it', () => {
    const { subject, body } = approvalEmail(approved, 'https://library.arynlynn.com')
    expect(subject).toBe('Your library is ready')
    expect(body).toBe(
      [
        'Hi Dana,',
        'You’re off the waitlist! Your library is ready at https://library.arynlynn.com/dana',
        'To sign in, open that link, tap Librarian sign in, and use this email address with this password: k7pd-x3mq-2hra',
        'Once you’re in, you can change your password on your library’s Backup page.',
        'Aryn',
      ].join('\n\n'),
    )
  })

  it('opens the email ready to send, with every part encoded', () => {
    const link = approvalMailto(approved, 'https://library.arynlynn.com')
    expect(link.startsWith('mailto:dana%2Bbooks%40example.com?subject=Your%20library%20is%20ready&body=Hi%20Dana%2C%0A%0A')).toBe(true)
    expect(decodeURIComponent(link.split('&body=')[1])).toBe(approvalEmail(approved, 'https://library.arynlynn.com').body)
  })

  it('checks a new password before it’s sent', () => {
    expect(passwordProblem('short', 'short')).toBe('Use at least 8 characters.')
    expect(passwordProblem('long enough', 'long enougH')).toBe('The two passwords don’t match.')
    expect(passwordProblem('long enough', 'long enough')).toBeNull()
  })
})
