import { describe, expect, it } from 'vitest'
import { NAME_MAX, waitlistProblem } from './waitlist'

describe('waitlistProblem', () => {
  it('accepts a name and an email, with stray spaces', () => {
    expect(waitlistProblem('Dana Reed', 'dana@example.com')).toBeNull()
    expect(waitlistProblem('  Dana ', ' Dana@Example.co.uk ')).toBeNull()
  })

  it('asks for a name', () => {
    expect(waitlistProblem('', 'dana@example.com')).toBe('Add your name.')
    expect(waitlistProblem('   ', 'dana@example.com')).toBe('Add your name.')
  })

  it('keeps names to the database’s limit', () => {
    expect(waitlistProblem('n'.repeat(NAME_MAX), 'dana@example.com')).toBeNull()
    expect(waitlistProblem('n'.repeat(NAME_MAX + 1), 'dana@example.com')).toBe('Keep your name to 80 characters or fewer.')
  })

  it('catches an email that can’t be right', () => {
    for (const email of ['', 'dana', 'dana@example', '@example.com', 'dana@@example.com', 'da na@example.com', `${'a'.repeat(250)}@x.co`]) {
      expect(waitlistProblem('Dana', email)).toBe('That email doesn’t look right. Check it and try again.')
    }
  })
})
