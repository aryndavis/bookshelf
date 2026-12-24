-- December 2026: Engineering notes live at /notes on the site owner's library, so no library can take "notes" as its
-- handle. Run once after update-2026-12-waitlist.sql: Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- It's safe to run again. The same words are in RESERVED in src/lib/libraryPath.ts.
alter table public.libraries drop constraint if exists libraries_handle_check;
alter table public.libraries add constraint libraries_handle_check check (
  handle ~ '^[a-z0-9][a-z0-9-]{1,29}$'
  and handle not in ('add', 'assets', 'backup', 'book', 'borrowing', 'changelog', 'libraries', 'loans', 'notes', 'signin', 'stats')
);
