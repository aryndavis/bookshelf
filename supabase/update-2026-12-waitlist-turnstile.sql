-- December 2026: makes every waitlist sign-up go through the Cloudflare Turnstile check. Run this LAST, only after
-- the join-waitlist Edge Function is deployed with its TURNSTILE_SECRET_KEY and the site is built with
-- VITE_TURNSTILE_SITE_KEY (see "Turning on the spam check" in the README). Before that, the form calls
-- request_library directly, and this would close the waitlist.
-- Supabase dashboard -> SQL Editor -> New query -> paste -> Run. It's safe to run again.
--
-- Afterwards only the join-waitlist function (which runs with the service role) can add someone, so a script can't
-- skip the check by calling request_library itself.

revoke execute on function public.request_library(text, text) from public, anon, authenticated;
grant execute on function public.request_library(text, text) to service_role;

-- To undo (back to the form calling request_library directly):
--   grant execute on function public.request_library(text, text) to anon, authenticated;
