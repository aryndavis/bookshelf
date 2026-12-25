// The two Supabase Edge Functions (supabase/functions/*/logic.ts), run with fakes in place of Supabase and Cloudflare.
import { describe, expect, it } from 'vitest'
import { approve, handleProblem, RESERVED as FUNCTION_RESERVED, tempPassword, type ApproveDeps } from '../../supabase/functions/approve-library/logic'
import { join, type JoinDeps } from '../../supabase/functions/join-waitlist/logic'
import { RESERVED } from './libraryPath'

const OWNER = 'owner-id'
const PASSWORD = /^[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}$/

function approveWorld(overrides: Partial<ApproveDeps> = {}) {
  const log: string[] = []
  const requests = new Map([['r1', { name: 'Dana Reed', email: 'dana@example.com' }]])
  const libraries = new Map<string, string>([['camille', 'camille-id']])
  const users = new Set(['camille@example.com'])
  let next = 0
  const deps: ApproveDeps = {
    userFromToken: async (token) => ({ 'owner-token': OWNER, 'camille-token': 'camille-id' })[token] ?? null,
    siteOwner: async () => OWNER,
    findRequest: async (id) => requests.get(id) ?? null,
    handleTaken: async (handle) => libraries.has(handle),
    createUser: async (email, password) => {
      if (users.has(email)) return 'exists'
      users.add(email)
      log.push(`createUser ${email} ${password}`)
      return { id: `user-${++next}` }
    },
    deleteUser: async (id) => void log.push(`deleteUser ${id}`),
    createLibrary: async (ownerId, handle, name) => {
      if (libraries.has(handle)) return 'duplicate key value violates unique constraint "libraries_handle_key"'
      libraries.set(handle, ownerId)
      log.push(`createLibrary ${ownerId} ${handle} ${name}`)
      return null
    },
    deleteRequest: async (id) => void (requests.delete(id), log.push(`deleteRequest ${id}`)),
    randomBytes: (count) => crypto.getRandomValues(new Uint8Array(count)),
    ...overrides,
  }
  return { deps, log, requests, libraries, users }
}

describe('approve-library', () => {
  const body = { requestId: 'r1', handle: 'dana', name: 'Dana’s Library' }

  it('creates the account from the waitlist email, then the library, then takes them off the list', async () => {
    const { deps, log, requests } = approveWorld()
    const reply = await approve('owner-token', body, deps)
    expect(reply.status).toBe(200)
    expect(reply.body).toMatchObject({ handle: 'dana', name: 'Dana’s Library', email: 'dana@example.com', requesterName: 'Dana Reed' })
    expect(reply.body.password).toMatch(PASSWORD)
    expect(log).toEqual([`createUser dana@example.com ${reply.body.password}`, 'createLibrary user-1 dana Dana’s Library', 'deleteRequest r1'])
    expect(requests.has('r1')).toBe(false)
  })

  it('only uses the email on the waitlist, whatever the request says', async () => {
    const { deps, log } = approveWorld()
    await approve('owner-token', { ...body, email: 'someone-else@example.com' }, deps)
    expect(log[0]).toMatch(/^createUser dana@example\.com /)
  })

  it('turns away anyone but the signed-in site owner, before touching anything', async () => {
    for (const [token, status] of [[null, 401], ['bad-token', 401], ['camille-token', 403]] as const) {
      const { deps, log } = approveWorld()
      expect((await approve(token, body, deps)).status).toBe(status)
      expect(log).toEqual([])
    }
    const { deps, log } = approveWorld({ siteOwner: async () => null })
    expect((await approve('owner-token', body, deps)).status).toBe(403)
    expect(log).toEqual([])
  })

  it('checks the handle and name before making anything', async () => {
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ ...body, handle: 'd' }, /2 to 30 lowercase letters/],
      [{ ...body, handle: '-dana' }, /starting with a letter or number/],
      [{ ...body, handle: 'stats' }, /one of the site’s own pages/],
      [{ ...body, name: '   ' }, /1 to 60 characters/],
      [{ ...body, name: 'x'.repeat(61) }, /1 to 60 characters/],
      [{ requestId: 'r1' }, /missing/],
    ]
    for (const [input, message] of cases) {
      const { deps, log } = approveWorld()
      const reply = await approve('owner-token', input, deps)
      expect(reply.status).toBe(400)
      expect(reply.body.error).toMatch(message)
      expect(log).toEqual([])
    }
  })

  it('lowercases and trims the handle', async () => {
    const { deps, libraries } = approveWorld()
    expect((await approve('owner-token', { ...body, handle: '  Dana ' }, deps)).status).toBe(200)
    expect(libraries.get('dana')).toBe('user-1')
  })

  it('says so when the person is gone, the handle is taken, or the email already has an account', async () => {
    let world = approveWorld()
    expect(await approve('owner-token', { ...body, requestId: 'gone' }, world.deps)).toMatchObject({ status: 404 })
    world = approveWorld()
    const taken = await approve('owner-token', { ...body, handle: 'camille' }, world.deps)
    expect(taken.status).toBe(409)
    expect(taken.body.error).toMatch(/already uses “camille”/)
    expect(world.log).toEqual([])
    world = approveWorld()
    world.users.add('dana@example.com')
    const exists = await approve('owner-token', body, world.deps)
    expect(exists.status).toBe(409)
    expect(exists.body.error).toMatch(/dana@example\.com already has an account/)
    expect(world.log).toEqual([])
    expect(world.requests.has('r1')).toBe(true)
  })

  it('removes the new account when the library can’t be made, and keeps them on the waitlist', async () => {
    // The handle was free when checked, then taken a moment later.
    const world = approveWorld({ handleTaken: async () => false })
    world.libraries.set('dana', 'someone-else')
    const reply = await approve('owner-token', body, world.deps)
    expect(reply.status).toBe(409)
    expect(reply.body.error).toMatch(/Nothing was set up, so you can try again/)
    expect(world.log).toEqual([expect.stringMatching(/^createUser dana@example\.com /), 'deleteUser user-1'])
    expect(world.requests.has('r1')).toBe(true)
  })

  it('makes passwords from an alphabet without look-alike characters, skipping bytes that would favor some letters', () => {
    expect(tempPassword((n) => crypto.getRandomValues(new Uint8Array(n)))).toMatch(PASSWORD)
    // 31 letters fit into 256 eight times (248); bytes from 248 up are thrown away, not wrapped around.
    let calls = 0
    const bytes = (n: number) => (calls++ === 0 ? new Uint8Array(n).fill(250) : new Uint8Array(n).fill(31))
    expect(tempPassword(bytes)).toBe('aaaa-aaaa-aaaa')
    expect(calls).toBe(2)
  })

  it('reserves the same handles as the app', () => {
    expect(FUNCTION_RESERVED).toEqual(RESERVED)
    expect(handleProblem('dana')).toBeNull()
  })
})

function joinWorld(overrides: Partial<JoinDeps> = {}) {
  const log: string[] = []
  const deps: JoinDeps = {
    verifyToken: async (token, ip) => (log.push(`verify ${token} ${ip}`), token === 'good-token'),
    requestLibrary: async (name, email) => (log.push(`request ${name} | ${email}`), null),
    ...overrides,
  }
  return { deps, log }
}

describe('join-waitlist', () => {
  it('checks the Turnstile token with Cloudflare, then adds them', async () => {
    const { deps, log } = joinWorld()
    expect(await join({ name: ' Dana ', email: ' dana@example.com ', token: 'good-token' }, '1.2.3.4', deps)).toEqual({ status: 200, body: { ok: true } })
    expect(log).toEqual(['verify good-token 1.2.3.4', 'request Dana | dana@example.com'])
  })

  it('adds nobody without a token that passes', async () => {
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ name: 'Dana', email: 'dana@example.com' }, /Finish the check/],
      [{ name: 'Dana', email: 'dana@example.com', token: '' }, /Finish the check/],
      [{ name: 'Dana', email: 'dana@example.com', token: 'bad-token' }, /didn’t go through/],
      [{ name: 'Dana', email: 'dana@example.com', token: 'x'.repeat(2049) }, /didn’t go through/],
    ]
    for (const [input, message] of cases) {
      const { deps, log } = joinWorld()
      const reply = await join(input, null, deps)
      expect(reply.status).toBe(400)
      expect(reply.body.error).toMatch(message)
      expect(log.some((line) => line.startsWith('request'))).toBe(false)
    }
  })

  it('passes on the busy and full messages, and explains a refused name or email', async () => {
    const refuse = (code: string, message: string) => joinWorld({ requestLibrary: async () => ({ code, message }) }).deps
    expect(await join({ name: 'D', email: 'd@x.co', token: 'good-token' }, null, refuse('P0001', 'The waitlist is full right now. Check back later.'))).toEqual({
      status: 429,
      body: { error: 'The waitlist is full right now. Check back later.' },
    })
    expect((await join({ name: 'D', email: 'nope', token: 'good-token' }, null, refuse('23514', 'violates check'))).body.error).toBe('Check your name and email and try again.')
    await expect(join({ name: 'D', email: 'd@x.co', token: 'good-token' }, null, refuse('42501', 'permission denied'))).rejects.toThrow(/42501/)
  })
})
