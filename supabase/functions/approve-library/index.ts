// Supabase Edge Function: the Approve button on the site owner's waitlist. See logic.ts for what it does, and the
// README ("Approving people on the waitlist") for deploying it. It runs inside Supabase, which gives it the
// project's secret key, so that key is never in Netlify or in the app.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { approve } from './logic.ts'

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void }

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

// The library site, plus the local dev server. ALLOWED_ORIGINS (comma-separated) replaces this list.
const origins = (Deno.env.get('ALLOWED_ORIGINS') ?? 'https://library.arynlynn.com,http://localhost:5173').split(',').map((o) => o.trim())

function cors(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') ?? ''
  return {
    'access-control-allow-origin': origins.includes(origin) ? origin : origins[0],
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    vary: 'origin',
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request) })
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors(request) })
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null
  const input = await request.json().catch(() => null)
  const reply = await approve(token, input, {
    async userFromToken(jwt) {
      const { data, error } = await admin.auth.getUser(jwt)
      return error ? null : (data.user?.id ?? null)
    },
    async siteOwner() {
      const { data } = await admin.from('site_owner').select('user_id').eq('singleton', true).maybeSingle()
      return (data?.user_id as string | undefined) ?? null
    },
    async findRequest(id) {
      const { data } = await admin.from('library_requests').select('name, email').eq('id', id).maybeSingle()
      return (data as { name: string; email: string } | null) ?? null
    },
    async handleTaken(handle) {
      const { count } = await admin.from('libraries').select('handle', { count: 'exact', head: true }).eq('handle', handle)
      return (count ?? 0) > 0
    },
    async createUser(email, password) {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
      if (error) {
        if (error.status === 422 || /already/i.test(error.message)) return 'exists'
        throw error
      }
      return { id: data.user.id }
    },
    async deleteUser(id) {
      await admin.auth.admin.deleteUser(id)
    },
    async createLibrary(ownerId, handle, name) {
      const { error } = await admin.from('libraries').insert({ owner_id: ownerId, handle, name })
      return error ? error.message : null
    },
    async deleteRequest(id) {
      await admin.from('library_requests').delete().eq('id', id)
    },
    randomBytes: (count) => crypto.getRandomValues(new Uint8Array(count)),
  }).catch((error: unknown) => {
    console.error('approve-library failed', error)
    return { status: 500, body: { error: 'Something went wrong on Supabase’s side. Before trying again, check Authentication → Users in Supabase for a half-made account and delete it.' } }
  })
  return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { ...cors(request), 'content-type': 'application/json' } })
})
