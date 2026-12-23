-- December 2026: when you started and finished a book, both optional. Run once after
-- update-2026-12-libraries.sql: Supabase dashboard -> SQL Editor -> New query -> paste -> Run. It's safe to run again.
-- Run it before deploying the app version that uses these dates: the app asks for them when it loads the library.
-- Visitors can see them, like the rest of a book's details.

alter table public.books add column if not exists started_on date;
alter table public.books add column if not exists finished_on date;

alter table public.books drop constraint if exists books_finished_after_started;
alter table public.books add constraint books_finished_after_started
  check (started_on is null or finished_on is null or finished_on >= started_on);
