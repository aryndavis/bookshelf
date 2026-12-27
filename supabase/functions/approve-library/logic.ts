// What the approve-library Edge Function does, kept apart from Deno and Supabase so it can be tested with fakes.
// The site owner taps Approve on a waitlist entry: this creates the person's account with a one-time password,
// creates their library, and takes them off the waitlist. The owner sends the password herself.

/** The app's own top-level paths, which no library can take as its handle. Keep in step with src/lib/libraryPath.ts. */
export const RESERVED = ['add', 'assets', 'backup', 'book', 'borrowing', 'changelog', 'libraries', 'loans', 'notes', 'signin', 'stats']
const HANDLE = /^[a-z0-9][a-z0-9-]{1,29}$/
const NAME_MAX = 60

export interface ApproveDeps {
  /** The signed-in user behind an access token, or null if the token isn't valid. */
  userFromToken(token: string): Promise<string | null>
  /** The site owner's user id, or null if site_owner is empty. */
  siteOwner(): Promise<string | null>
  findRequest(id: string): Promise<{ name: string; email: string } | null>
  handleTaken(handle: string): Promise<boolean>
  /** Creates a confirmed account. 'exists' when the email already has one. */
  createUser(email: string, password: string): Promise<{ id: string } | 'exists'>
  deleteUser(id: string): Promise<void>
  /** Creates the library. An error message when the database refuses it. */
  createLibrary(ownerId: string, handle: string, name: string): Promise<string | null>
  deleteRequest(id: string): Promise<void>
  randomBytes(count: number): Uint8Array
}

export interface Reply {
  status: number
  body: Record<string, unknown>
}

const fail = (status: number, error: string): Reply => ({ status, body: { error } })

// No 0/o, 1/l/i: easy to read off a screen and type on a phone.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

/** A one-time password like "k7pd-x3mq-2hra": 12 random characters (about 59 bits). */
export function tempPassword(randomBytes: (count: number) => Uint8Array): string {
  const chars: string[] = []
  // Bytes past the largest multiple of the alphabet's size are skipped, so every character is equally likely.
  const limit = 256 - (256 % ALPHABET.length)
  while (chars.length < 12) {
    for (const byte of randomBytes(16)) {
      if (byte < limit && chars.length < 12) chars.push(ALPHABET[byte % ALPHABET.length])
    }
  }
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8)].map((group) => group.join('')).join('-')
}

/** What's wrong with a handle, in words, or null when it can be used. */
export function handleProblem(handle: string): string | null {
  if (!HANDLE.test(handle)) return 'A handle is 2 to 30 lowercase letters, numbers, or dashes, starting with a letter or number.'
  if (RESERVED.includes(handle)) return `“${handle}” is one of the site’s own pages, so it can’t be a handle.`
  return null
}

export async function approve(token: string | null, input: unknown, deps: ApproveDeps): Promise<Reply> {
  const userId = token ? await deps.userFromToken(token) : null
  if (!userId) return fail(401, 'Sign in again, then try approving.')
  const owner = await deps.siteOwner()
  if (!owner || owner !== userId) return fail(403, 'Only the site owner can approve libraries.')

  const { requestId, handle: rawHandle, name: rawName } = (input ?? {}) as Record<string, unknown>
  if (typeof requestId !== 'string' || typeof rawHandle !== 'string' || typeof rawName !== 'string') return fail(400, 'Something was missing from the request.')
  const handle = rawHandle.trim().toLowerCase()
  const name = rawName.trim()
  const problem = handleProblem(handle)
  if (problem) return fail(400, problem)
  if (!name || [...name].length > NAME_MAX) return fail(400, `The library’s name should be 1 to ${NAME_MAX} characters.`)

  // The email comes from the waitlist, never from the request, so Approve can only create accounts people asked for.
  const request = await deps.findRequest(requestId)
  if (!request) return fail(404, 'That person isn’t on the waitlist anymore.')
  if (await deps.handleTaken(handle)) return fail(409, `Another library already uses “${handle}”. Pick a different handle.`)

  const password = tempPassword(deps.randomBytes)
  const user = await deps.createUser(request.email, password)
  if (user === 'exists') return fail(409, `${request.email} already has an account. Add their library by hand (see “Adding a library” in the README).`)

  const refused = await deps.createLibrary(user.id, handle, name)
  if (refused) {
    // No library means no account either, so trying again starts clean.
    await deps.deleteUser(user.id)
    return fail(409, `The library couldn’t be created (${refused}). Nothing was set up, so you can try again.`)
  }
  await deps.deleteRequest(requestId)
  return { status: 200, body: { handle, name, email: request.email, requesterName: request.name, password } }
}
