-- December 2026: more than one library. Run once after update-2026-12.sql:
-- Supabase dashboard -> SQL Editor -> New query -> paste -> Run. It's safe to run again.
--
-- Each library belongs to one person and has a short handle for its address: library.arynlynn.com/<handle>.
-- The site owner's library (public-view.sql) also opens at library.arynlynn.com itself.
-- Anyone can browse every library's books. Only its owner, signed in, can change them, and loans and
-- borrowings stay private to each owner, as before.
--
-- To add someone, see "Adding a library" in the README.

create table if not exists public.libraries (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  -- Lowercase letters, numbers and dashes. Not one of the app's own pages (keep in step with RESERVED in
  -- src/lib/libraryPath.ts).
  handle text not null unique check (
    handle ~ '^[a-z0-9][a-z0-9-]{1,29}$'
    and handle not in ('add', 'assets', 'backup', 'book', 'borrowing', 'changelog', 'loans', 'signin')
  ),
  -- Shown in the header, the footer and the browser tab: "Aryn’s Library".
  name text not null check (char_length(name) between 1 and 60)
);
alter table public.libraries enable row level security;
revoke all on public.libraries from anon, authenticated;

-- The site owner's library.
insert into public.libraries (owner_id, handle, name)
select user_id, 'aryn', 'Aryn’s Library' from public.site_owner
on conflict (owner_id) do nothing;

-- Whether this person has a library, so its books are public.
create or replace function public.has_library(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.libraries where owner_id = person) $$;
revoke all on function public.has_library(uuid) from public;
grant execute on function public.has_library(uuid) to anon, authenticated;

-- Visitors can read the books in any library (reads only). This replaces public-view.sql's rule, which
-- only showed the site owner's books.
drop policy if exists "Anyone can view the owner's books" on public.books;
drop policy if exists "Anyone can view a library's books" on public.books;
create policy "Anyone can view a library's books" on public.books
  for select to anon, authenticated
  using (public.has_library(owner_id));

-- The library at an address: its owner and name. No handle means the site owner's library.
create or replace function public.library_for(library_handle text default null)
returns table (owner_id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select l.owner_id, l.name
  from public.libraries l
  where case
    when library_handle is null then l.owner_id = (select user_id from public.site_owner where singleton)
    else l.handle = lower(library_handle)
  end
$$;
revoke all on function public.library_for(text) from public;
grant execute on function public.library_for(text) to anon, authenticated;

-- Where the signed-in person's own library is: '' for the site owner's, otherwise its handle.
create or replace function public.my_library()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when l.owner_id = (select user_id from public.site_owner where singleton) then '' else l.handle end
  from public.libraries l
  where l.owner_id = (select auth.uid())
$$;
revoke all on function public.my_library() from public, anon;
grant execute on function public.my_library() to authenticated;

-- Which of a library's books are out right now, without borrower names, contact details or notes.
-- (public-view.sql's checked_out_books() with no argument still answers for the site owner's library.)
create or replace function public.checked_out_books(library_owner uuid)
returns table (book_id uuid, loaned_on date, due_on date)
language sql
stable
security definer
set search_path = ''
as $$
  select l.book_id, l.loaned_on, l.due_on
  from public.loans l
  where l.returned_on is null and l.owner_id = library_owner and public.has_library(library_owner)
$$;
revoke all on function public.checked_out_books(uuid) from public;
grant execute on function public.checked_out_books(uuid) to anon, authenticated;
