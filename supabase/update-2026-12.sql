-- December 2026: one copy of each book. Run once after update-2026-10.sql:
-- Supabase dashboard -> SQL Editor -> New query -> paste -> Run. It's safe to run again.
--
-- A book can't be added twice: not with the same ISBN (an ISBN-10 and its ISBN-13 count as the same), and not
-- with the same title and author (case, spaces and punctuation ignored, so a different edition counts too).
-- The app checks this before saving; these rules make sure nothing gets past it.

-- The 13-digit form of an ISBN. Matches isbn13 in src/lib/books.ts.
create or replace function public.isbn13(isbn text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when length(isbn) = 10 then '978' || left(isbn, 9) || ((10 - (
      select sum(substr('978' || left(isbn, 9), i, 1)::int * case when i % 2 = 0 then 3 else 1 end)
      from generate_series(1, 12) as i
    ) % 10) % 10)::text
    else isbn
  end
$$;

-- Stop with a clear list if the library already has a book twice: delete the extra copies in the app first.
do $$
declare
  repeated text;
begin
  select string_agg(distinct title, ', ') into repeated
  from (
    select b.title from public.books b
    join (
      select owner_id, public.isbn13(isbn) as isbn13 from public.books where isbn is not null
      group by 1, 2 having count(*) > 1
    ) d on d.owner_id = b.owner_id and d.isbn13 = public.isbn13(b.isbn)
    union
    select b.title from public.books b
    join (
      select owner_id, lower(regexp_replace(title, '[^[:alnum:]]+', '', 'g')) as t, lower(regexp_replace(author, '[^[:alnum:]]+', '', 'g')) as a
      from public.books group by 1, 2, 3 having count(*) > 1
    ) d on d.owner_id = b.owner_id
      and d.t = lower(regexp_replace(b.title, '[^[:alnum:]]+', '', 'g'))
      and d.a = lower(regexp_replace(b.author, '[^[:alnum:]]+', '', 'g'))
  ) twice;
  if repeated is not null then
    raise exception 'These books are in the library more than once: %. Delete the extra copies in the app, then run this again.', repeated;
  end if;
end $$;

create unique index if not exists books_one_per_isbn on public.books (owner_id, public.isbn13(isbn)) where isbn is not null;

create unique index if not exists books_one_per_title_author on public.books (
  owner_id,
  lower(regexp_replace(title, '[^[:alnum:]]+', '', 'g')),
  lower(regexp_replace(author, '[^[:alnum:]]+', '', 'g'))
);
