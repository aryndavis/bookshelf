-- December 2026: a waitlist for anyone who'd like a library of their own. Run once (it needs public-view.sql's site_owner):
-- Supabase dashboard -> SQL Editor -> New query -> paste -> Run. It's safe to run again.
--
-- The form on the All libraries page only adds a name and an email to this list. Nothing else happens: no account,
-- no library. The site owner reads the list on the Backup page and sets up anyone they approve by hand
-- (see "Adding a library" in the README).

create table if not exists public.library_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  -- Stored lowercase, so the same address can only be on the list once.
  email text not null unique check (
    char_length(email) between 3 and 254 and email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  created_at timestamptz not null default now()
);
alter table public.library_requests enable row level security;
-- Nobody reads or writes the table directly: only through the functions below.
revoke all on public.library_requests from anon, authenticated;

-- Adds someone to the waitlist. Signing up twice with the same email does nothing, and says nothing either, so the
-- form can't be used to check whether someone is already on the list. A burst of sign-ups (more than 30 in an hour)
-- is turned away, and so is everyone once 500 are waiting, so a script can't fill the table.
create or replace function public.request_library(requester_name text, requester_email text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.library_requests where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'The waitlist is busy right now. Try again in an hour.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.library_requests) >= 500 then
    raise exception 'The waitlist is full right now. Check back later.' using errcode = 'P0001';
  end if;
  insert into public.library_requests (name, email)
  values (btrim(requester_name), lower(btrim(requester_email)))
  on conflict (email) do nothing;
end
$$;
revoke all on function public.request_library(text, text) from public;
grant execute on function public.request_library(text, text) to anon, authenticated;

-- The waitlist, oldest first, for the site owner only. Anyone else gets an empty list.
create or replace function public.library_requests_list()
returns table (id uuid, name text, email text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.name, r.email, r.created_at
  from public.library_requests r
  where (select auth.uid()) = (select user_id from public.site_owner where singleton)
  order by r.created_at
$$;
revoke all on function public.library_requests_list() from public, anon;
grant execute on function public.library_requests_list() to authenticated;

-- Takes someone off the waitlist (after setting up their library, or deciding not to). Site owner only.
create or replace function public.dismiss_library_request(request_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.library_requests
  where id = request_id and (select auth.uid()) = (select user_id from public.site_owner where singleton)
$$;
revoke all on function public.dismiss_library_request(uuid) from public, anon;
grant execute on function public.dismiss_library_request(uuid) to authenticated;
