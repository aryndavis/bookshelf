-- December 2026: a list of every library, for the "Other libraries" page. Run once after
-- update-2026-12-reading-dates.sql: Supabase dashboard -> SQL Editor -> New query -> paste -> Run. It's safe to run again.

-- The list lives at /libraries (and /<handle>/libraries), so no library can take "libraries" as its handle.
-- The same words are in RESERVED in src/lib/libraryPath.ts.
alter table public.libraries drop constraint if exists libraries_handle_check;
alter table public.libraries add constraint libraries_handle_check check (
  handle ~ '^[a-z0-9][a-z0-9-]{1,29}$'
  and handle not in ('add', 'assets', 'backup', 'book', 'borrowing', 'changelog', 'libraries', 'loans', 'signin')
);

-- Every library's address and name, the site owner's first. path is '' for the site owner's (the root), otherwise
-- its handle. Names and handles are already public (they're in each library's address and header); owners stay hidden.
create or replace function public.library_list()
returns table (path text, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select case when l.owner_id = s.user_id then '' else l.handle end, l.name
  from public.libraries l
  left join public.site_owner s on s.singleton
  order by (l.owner_id = s.user_id) desc nulls last, l.name
$$;
revoke all on function public.library_list() from public;
grant execute on function public.library_list() to anon, authenticated;
