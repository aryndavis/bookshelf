// What the join-waitlist Edge Function does, kept apart from Deno and Supabase so it can be tested with fakes.
// The waitlist form sends a name, an email, and a Cloudflare Turnstile token. The token is checked with Cloudflare
// first, and only then is the person added, so a script can't fill the waitlist by skipping the form.

export interface JoinDeps {
  /** True when Cloudflare says the token came from a person who just passed the check on this site. */
  verifyToken(token: string, ip: string | null): Promise<boolean>
  /** Calls request_library. The database's error code and message when it refuses. */
  requestLibrary(name: string, email: string): Promise<{ code?: string; message: string } | null>
}

export interface Reply {
  status: number
  body: Record<string, unknown>
}

const fail = (status: number, error: string): Reply => ({ status, body: { error } })

export async function join(input: unknown, ip: string | null, deps: JoinDeps): Promise<Reply> {
  const { name, email, token } = (input ?? {}) as Record<string, unknown>
  if (typeof name !== 'string' || typeof email !== 'string' || typeof token !== 'string' || !token) {
    return fail(400, 'Finish the check above the button, then try again.')
  }
  // Cloudflare's tokens are at most 2,048 characters; anything longer isn't one.
  if (token.length > 2048 || !(await deps.verifyToken(token, ip))) return fail(400, 'The check didn’t go through. Try it again, then join.')
  const refused = await deps.requestLibrary(name.trim(), email.trim())
  if (!refused) return { status: 200, body: { ok: true } }
  // The busy and full messages are written for people; a refused name or email isn't.
  if (refused.code === 'P0001') return fail(429, refused.message)
  if (refused.code === '23514' || refused.code === '23502') return fail(400, 'Check your name and email and try again.')
  throw new Error(`request_library failed: ${refused.code ?? ''} ${refused.message}`)
}
