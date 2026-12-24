// Engineering note: how the library went from one librarian to many, told through the database.
import type { ReactNode } from 'react'
import {
  LibrariesTable,
  OwnerColumn,
  PoliciesOr,
  PrivateColumns,
  ReadPolicy,
  RequestFlow,
  ReservedHandles,
  RlsFilter,
  RunTwice,
  SecurityDefiner,
  Singleton,
  UniquePerOwner,
} from './diagrams'

const Sql = ({ children }: { children: string }) => (
  <pre className="note-code">
    <code>{children.trim()}</code>
  </pre>
)

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id}>
    <h2 id={id}>{title}</h2>
    {children}
  </section>
)

export default function ManyLibraries() {
  return (
    <>
      <p className="note-lede">
        Until December, library.arynlynn.com was built for exactly one librarian: me. The database knew it, too. One of its tables existed only to make a
        second row impossible.
      </p>
      <p>
        Then I gave a friend her own library on the site, at its own address, with her own books, loans, and borrowing. Anyone can browse it, and only she
        can change it. The React side of that change was small and specific to this app. The database side is the part I’d reuse anywhere, so that’s what
        this note covers: who owns a row, who gets to see it, and how to change those rules on a live database without breaking the library that’s already
        there. The site runs on Supabase, which is Postgres with sign-in built in, so everything here is plain Postgres SQL.
      </p>

      <Section id="owner" title="1. Put an owner on every row">
        <p>The first schema, written when I was the only user, already stamped every book and loan with the account that made it:</p>
        <Sql>{`
create table public.books (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  title text not null,
  …
);`}</Sql>
        <OwnerColumn />
        <p>
          <code>default auth.uid()</code> fills the owner in from whoever is signed in, so the app never sends it and can’t send the wrong one.{' '}
          <code>on delete cascade</code> means deleting an account takes its books with it, instead of leaving rows that point at nobody. With one user, the
          column looked like overkill. It’s why the move to many libraries didn’t add a single column to <code>books</code>, <code>loans</code>, or{' '}
          <code>borrowings</code>, and didn’t need to backfill a single row.
        </p>
      </Section>

      <Section id="rls" title="2. Let the database decide who sees what">
        <p>
          Supabase lets the browser query the database directly. That’s convenient, and it means the database has to do the gatekeeping, because anyone can
          open the browser’s console and write their own query. Row Level Security (RLS) is how. Once it’s on for a table, Postgres quietly adds each
          policy’s condition to every query, and rows that fail it aren’t there.
        </p>
        <Sql>{`
alter table public.books enable row level security;

create policy "Owners manage their books" on public.books
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));`}</Sql>
        <RlsFilter />
        <p>
          The two clauses do different jobs. <code>using</code> filters the rows a query can read, update, or delete. <code>with check</code> inspects the rows
          it tries to write, so nobody can insert a book stamped with someone else’s id. Wrapping <code>auth.uid()</code> in <code>(select …)</code> lets
          Postgres work it out once per query instead of once per row. A table with RLS on and no policy for a role gives that role nothing, which is exactly
          what signed-out visitors got at first.
        </p>
      </Section>

      <Section id="singleton" title="3. Go public with a one-row table">
        <Singleton />
        <p>
          The first big change made my library public: anyone could browse, and only I could edit. The visitor policy needed to know whose books were
          public, and the answer lives in a table with room for exactly one row.
        </p>
        <Sql>{`
create table public.site_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null references auth.users (id) on delete cascade
);`}</Sql>
        <p>
          I like this pattern for any setting that should exist once. The visitor policy pointed at it with <code>owner_id = site_owner_id()</code>, and
          that rule is the one that had to change when a second library arrived.
        </p>
      </Section>

      <Section id="libraries" title="4. Add a table for libraries">
        <p>For more than one librarian, the database needed to know who has a library and where it lives. That took one new table:</p>
        <Sql>{`
create table public.libraries (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9][a-z0-9-]{1,29}$' and …),
  name text not null check (char_length(name) between 1 and 60)
);

insert into public.libraries (owner_id, handle, name)
select user_id, 'aryn', 'Aryn’s Library' from public.site_owner
on conflict (owner_id) do nothing;`}</Sql>
        <LibrariesTable />
        <p>
          Making <code>owner_id</code> the primary key means each person has at most one library, and the schema enforces it rather than app code. The{' '}
          <code>handle</code> is the address (library.arynlynn.com/friend), unique, and held to lowercase letters, numbers, and dashes by a regular expression
          in a check constraint. I didn’t give books a <code>library_id</code>: the owner already identifies the library, so a second column would only be
          something that could disagree with the first. The same migration added my own library by reading my id out of <code>site_owner</code>, so nothing
          had to be typed by hand.
        </p>
      </Section>

      <Section id="policy" title="5. Rewrite the public read rule">
        <Sql>{`
drop policy if exists "Anyone can view the owner's books" on public.books;

create policy "Anyone can view a library's books" on public.books
  for select to anon, authenticated
  using (public.has_library(owner_id));`}</Sql>
        <p>
          That’s the whole change to what visitors can see: from the site owner’s books to the books of anyone who has a library. Accounts without a library
          row stay hidden, which covers test accounts and gives me a clean way to take a library down. Delete its row in <code>libraries</code> and its books
          leave public view without anyone touching the books.
        </p>
        <ReadPolicy />
      </Section>

      <Section id="definer" title="6. Lock the tables, open narrow windows">
        <p>
          <code>has_library()</code> reads the <code>libraries</code> table, but I’d revoked every permission on that table from visitors and signed-in users
          alike. Nobody can select from it. The function can, because it’s declared <code>security definer</code>: it runs with the rights of the account that
          created it, the way a librarian can fetch a book from the closed stacks that you can’t walk into.
        </p>
        <Sql>{`
revoke all on public.libraries from anon, authenticated;

create function public.library_for(library_handle text default null)
returns table (owner_id uuid, name text)
language sql stable security definer
set search_path = ''
as $$
  select l.owner_id, l.name from public.libraries l
  where case
    when library_handle is null
      then l.owner_id = (select user_id from public.site_owner where singleton)
    else l.handle = lower(library_handle)
  end
$$;`}</Sql>
        <SecurityDefiner />
        <p>
          Borrowed power needs care. <code>set search_path = ''</code> stops anyone from slipping in their own table named <code>libraries</code> for the
          function to find, which is why every name inside is written out in full. And each function returns only what it must. <code>has_library()</code>{' '}
          answers yes or no. <code>library_for()</code> turns a handle into an owner id and a display name. There’s no way to list every owner’s id or browse
          the table.
        </p>
        <p>
          Loans use the same idea to stay private. A visitor can see that a book is checked out and when it’s due, through <code>checked_out_books()</code>,
          which returns three columns and nothing about who has it.
        </p>
        <PrivateColumns />
      </Section>

      <Section id="or" title="7. The trap RLS won’t catch">
        <p>
          Once every library’s books were public, there was a trap waiting in my own shelf. Signed in, a plain <code>select * from books</code> would have
          returned my books and my friend’s. Nothing would be leaking: her books are public, so I’m allowed to see them. The query would simply be asking for
          every book I can see.
        </p>
        <PoliciesOr />
        <p>
          Policies for the same action combine with OR, so a row comes back if any one of them lets it through. Signed in, I match “my own books” and “books
          in any library” at the same time. RLS answers “may this person see this row?” It can’t answer “is this the row they meant?” So that part moved into
          the query, which now always names the library it wants:
        </p>
        <Sql>{`supabase.from('books').select('*').eq('owner_id', library.ownerId)`}</Sql>
        <p>A test against the app’s fake Supabase checks that each owner loads only their own books, even with the other library’s books in view.</p>
      </Section>

      <Section id="flow" title="8. From an address to a shelf">
        <p>Put together, opening library.arynlynn.com/friend runs this:</p>
        <RequestFlow />
        <p>
          The app reads the handle from the address and calls <code>library_for('friend')</code>, which returns the owner’s id and the library’s name. The app
          asks for books with that <code>owner_id</code>, and RLS checks each row against the read policy on the way out. With no handle,{' '}
          <code>library_for()</code> falls back to the <code>site_owner</code> row, so every old link to library.arynlynn.com still opens my library.
        </p>
      </Section>

      <Section id="unique" title="9. Scope the rules to one library">
        <p>
          Some rules only make sense inside a library. I don’t want the same book on my shelf twice, but my friend and I can both own <cite>Sula</cite>. So the
          unique indexes that block duplicates start with <code>owner_id</code>:
        </p>
        <Sql>{`
create unique index books_one_per_isbn
  on public.books (owner_id, public.isbn13(isbn))
  where isbn is not null;`}</Sql>
        <UniquePerOwner />
        <p>
          Uniqueness is checked on the pair, so an ISBN can appear once per owner. The <code>where</code> clause makes it a partial index, so books without an
          ISBN don’t count. And <code>isbn13()</code> converts an old 10-digit ISBN to its 13-digit form before comparing, so two spellings of one edition
          still collide. Loans use a partial index too: a unique index on <code>book_id</code> where <code>returned_on is null</code> means a book can only be
          out to one person at a time, while the history of returned loans grows as long as it likes.
        </p>
      </Section>

      <Section id="reserved" title="10. Keep handles off the app’s own pages">
        <p>
          Every library’s pages live under its handle, and mine live at the root. If someone took the handle <code>stats</code>, library.arynlynn.com/stats
          would mean two different things. So the check constraint on <code>handle</code> also lists the app’s own paths, and the app keeps the same list in
          its code.
        </p>
        <ReservedHandles />
        <p>
          Two copies of one list will drift apart eventually, so a unit test reads the latest SQL file and fails if its words don’t match the app’s. Every new
          top-level page since has shipped with a short SQL file that drops the constraint and adds it back with one more word. This page did too:{' '}
          <code>notes</code>.
        </p>
      </Section>

      <Section id="twice" title="11. Write migrations you can run twice">
        <p>
          My setup has no migration tracker. Each change is a SQL file that I paste into Supabase’s SQL Editor and run. So every file is written to be safe
          to run again, and if I’m not sure whether one ran, I run it.
        </p>
        <RunTwice />
        <p>
          The harder case is a migration that can fail on data that’s already there. The duplicate-book indexes couldn’t be built while my library still
          held two copies of <cite>Sula</cite>, so that file looks for duplicates first and stops with their titles, instead of failing with a raw index
          error that names neither book.
        </p>
      </Section>

      <Section id="front" title="And the front end">
        <p>
          One setting did most of it. The app passes the handle to React Router as its <code>basename</code>, so the router treats /friend as the root and
          none of the links inside a library had to change. The SQL for every step is in the repo’s <code>supabase</code> folder, one file per change, in the
          order they ran.
        </p>
      </Section>
    </>
  )
}
