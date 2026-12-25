// Supabase Edge Function: the waitlist form, with a Cloudflare Turnstile check. See logic.ts for what it does, and
// the README ("Turning on the spam check") for deploying it. TURNSTILE_SECRET_KEY is set as a Supabase secret.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { join } from './logic.ts'

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void }

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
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
  const input = await request.json().catch(() => null)
  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
  const reply = await join(input, ip, {
    async verifyToken(token, remoteIp) {
      const form = new URLSearchParams({ secret: Deno.env.get('TURNSTILE_SECRET_KEY') ?? '', response: token })
      if (remoteIp) form.set('remoteip', remoteIp)
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })
      const result = (await response.json().catch(() => ({}))) as { success?: boolean }
      return result.success === true
    },
    async requestLibrary(name, email) {
      const { error } = await admin.rpc('request_library', { requester_name: name, requester_email: email })
      return error ? { code: error.code, message: error.message } : null
    },
  }).catch((error: unknown) => {
    console.error('join-waitlist failed', error)
    return { status: 500, body: { error: 'Something went wrong on my end. Try again in a minute.' } }
  })
  return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { ...cors(request), 'content-type': 'application/json' } })
})
