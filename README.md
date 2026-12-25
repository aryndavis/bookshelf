# Aryn’s Library 📚

Live at **[library.arynlynn.com](https://library.arynlynn.com)**.

A cozy, pixel-art catalog for my physical book collection. It keeps track of every book I own, which ones I’ve lent out, who has them, and for how long.

- **Book catalog:** every book as a cute pixel cover with a little icon for its genre, its title and the author's last name, plus search, filters (on the shelf, checked out, overdue) and sorting. Long titles drop the subtitle, wrap to three lines and end with “…”.
- **Genre key:** the **Genre key** bookmark (with a tassel) beside the “All books” heading opens a key to the icons, with how many of your books are in each genre. A genre that isn't on the list gets the open book.
- **New arrivals shelf:** the eight newest books added in the last 45 days, plus a quick “add a book you just bought” slot.
- **Stats:** the **Stats** page adds up the library in three sections, with chips at the top to pick one (or **All**). **The books** opens first: every page stacked into one tower (in feet and inches, next to a landmark like a bowling pin or a giraffe), a bar for each decade the books were published in, and the longest, shortest, oldest, and newest books. **Reading** has how many are read, reading, or to be read, how many hours of reading are waiting in the to-read pile, and the average days from starting a book to finishing it (shown once a book has both dates). **Taste** has the most collected author, the shelf's cover colors, and a bar for each genre. Each stat says how many books it counts, since some may be missing a page count, year, or reading date. The chosen section is in the address (`/stats?view=taste`), so a link opens straight to it. Signed in, the page also lists the books missing details, each linked to its edit page, with the **Fill in missing details** button from the Backup page.
- **Waitlist:** the **All libraries** page has a form for anyone who'd like a library of their own. Their name and email go on a waitlist, and nothing is created until I approve it. Signed in, a yellow count beside the **Backup** link shows how many are waiting, and my Backup page lists them. **Approve** creates someone's account and library in one step (see [Approving people on the waitlist](#approving-people-on-the-waitlist)), and there's a **Done** button to take each person off once I've replied (with **Undo** for a few seconds after). The form promises I delete the email once I've replied, and **Done** is how: it deletes the sign-up for good. Inside someone else's library, the page links to the waitlist instead, so the form never reads as if that library's owner would answer.
- **Change password:** every librarian can change their password from the Account panel on their Backup page.
- **Changelog:** the big changes to the library, newest first, for anyone visiting. New entries go in `src/lib/changelog.ts`.
- **Scan barcodes:** tap **Scan barcode** on the Add a book page and point your phone at the barcode on the back cover, or tap **Take a photo** to use the phone's own camera, which focuses better up close. The ISBN is read on your phone (nothing is uploaded), checked, and looked up right away. It works in every browser, including Safari on iPhone.
- **Add books fast:** type an ISBN to fill in the title, author, genre, year and pages from [Open Library](https://openlibrary.org). Then pick a cover color and pattern (or hit **Surprise me**) and watch the preview update. Use **Add & start another** to enter a whole stack.
- **Details filled in for you:** add a book with the genre, year, or pages left blank and they're looked up on Open Library (by ISBN, then by title and author), then on Open Library's other editions of the book for a genre, then on [Google Books](https://books.google.com) for anything still blank. Open Library goes first because its subjects are usually more specific. A genre of plain Fiction (or Nonfiction) keeps looking: Google Books' search only says Fiction, so the lookup asks for the book's detailed categories ("Fiction / Literary", "Fiction / Satire") and takes the most specific genre they name, like Literary Fiction, Humor & Satire, or Coming of Age. **Fill in missing details** on the Backup and Stats pages does the same for books already in the library, and **Sort the Fiction shelf** looks up books filed under plain Fiction again and changes only their genre, only when something more specific turns up. Anything you typed is kept, and a result only counts if its title matches the book's.
- **Reading status:** mark each book **Read**, **Reading** or **To be read** with one tap on its page, and filter the catalog by it. New books start as To be read. Adding or editing a book also takes optional dates for when you started and finished it, which show on its page and in the CSV export.
- **Lending:** check a book out to someone with an optional due date. A rubber stamp slams onto the cover, and **RETURNED** stamps it when it comes back. Every book has an old-school pocket library card showing its loan history.
- **Who has what:** a card for each person who has books, with how long they’ve had them; overdue books come first. Below it is a log of past returns.
- **Borrowing:** the books you’re borrowing, grouped by who or where they’re from (a friend, the public library), with due dates, a **Gave it back** button and a log of what you’ve returned. Private: only you see it.
- **Backup:** download the catalog as a spreadsheet (CSV) or a full JSON backup (books, loans and borrowed books).

Built with React, TypeScript, Vite, and [Supabase](https://supabase.com) for storage and login.

## Screenshots

Taken in demo mode (sample books) from the production build at 1280×800. The two waitlist shots are the exception: the form is from the live site (demo mode has no waitlist), and the Approve panel, which needs signing in, is from a local test with made-up people. Update them whenever a page's look changes (they live in `docs/screenshots/`).

| Book catalog | Book page |
| --- | --- |
| ![Book catalog with new arrivals and all books](docs/screenshots/catalog.jpg) | ![A book that's on the shelf](docs/screenshots/book.jpg) |
| **Checked out (stamp and date-due card)** | **Who has what** |
| ![A checked-out book with its stamp and date-due card](docs/screenshots/book-checked-out.jpg) | ![Loans grouped by borrower](docs/screenshots/loans.jpg) |
| **Borrowing** | **Add a book** |
| ![Books I'm borrowing, grouped by who or where they're from](docs/screenshots/borrowing.jpg) | ![Add a book form](docs/screenshots/add-book.jpg) |
| **Backup** | **Genre key** |
| ![Backup, export and fill in missing details](docs/screenshots/backup.jpg) | ![The genre key, opened from the bookmark](docs/screenshots/genre-key.jpg) |
| **Changelog** | **Stats: The books** (from my own library, since the demo books have no page counts) |
| ![The changelog, newest first, one pixel window per change](docs/screenshots/changelog.jpg) | ![Stats, The books: the page stack, books by decade, and the shelf of extremes](docs/screenshots/stats.jpg) |
| **Stats: Reading** | **Stats: Taste** |
| ![Stats, Reading: the reading split and the to-read pile in hours](docs/screenshots/stats-reading.jpg) | ![Stats, Taste: the most collected author, cover colors, and genre bars](docs/screenshots/stats-taste.jpg) |
| ![All libraries, with the waitlist form for anyone who'd like a library](docs/screenshots/waitlist.jpg) | ![My waitlist on the Backup page: a library just approved with its one-time password email, and the Approve form open for the next person (made-up people)](docs/screenshots/waitlist-approve.jpg) |

## Run it

Requires Node.js LTS and npm.

```sh
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check and build to dist/
npm run preview   # serve the production build
npm run lint      # ESLint (TypeScript + React hooks rules)
npm test          # unit tests (Vitest)
```

Every pull request runs lint, type-check, tests and a build in GitHub Actions (`.github/workflows/ci.yml`).

**What the tests cover** (`npm test`):
- **Storage contract** (`src/lib/store.contract.test.ts`): the demo store and the Supabase store pass the same suite.
  - Add, edit and delete books (deleting a book removes its loans).
  - Check out and check in, refusing a double checkout or a second check-in.
  - Borrowed books: add, give back (only once) and remove.
  - The Supabase store runs against an in-memory fake client (`src/test/fakeSupabase.ts`) that mirrors the database constraints (one open loan per book, deletes cascading to loans) and Supabase's row limit. It's also tested on paging past that limit, the public view (no borrower details), and passing database errors on.
- **More than one library** (`src/lib/libraryPath.test.ts` and the storage contract): reading the library's handle from the address, the same reserved words as the database, each owner loading only their own books, and visitors seeing only the library they opened.
- **Demo store failures:** corrupt, full or blocked browser storage, and two tabs saving at once.
- **Older saved demo libraries** still load: ones saved before borrowing existed start with an empty borrowing list.
- **Covers:** fitting titles and author names (subtitles dropped, three lines, a gentle squeeze, then “…”), and which icon each genre gets, including aliases like Sci-Fi and Kids.
- **Open Library and Google Books lookups** (`src/lib/lookup.test.ts`, `src/lib/googleBooks.test.ts`): which source is asked in which order, Google filling only what Open Library left blank, a page count of 0 left blank, a different book or near-miss title refused, and one site being down. Also for Open Library: dropped connections, genres picked from real subject lists, title searches that refuse a different book, and filling in only what's blank; ISBNs, dates, overdue loans, and the CSV export (including spreadsheet formula defusing).
- **Stats** (`src/lib/stats.test.ts`): the page stack and its landmark, heights in feet and inches, genre counts (blank genres get their own row), the extremes skipping books with no page count or year, the reading split, what each book is missing, the most collected author (co-authors each counted, ties listed, names matched ignoring case), books by decade (with everything before 1900 in one row), the to-read pile's pages and hours, reading pace (counting both days, skipping books missing a date or finished before they were started), and cover colors.
- **Form drafts** (`src/lib/bookDraft.test.ts`): checking and cleaning up what's typed into the add/edit form, and merging an Open Library match without overwriting anything typed while it ran.
- **Library state** (`src/state/libraryData.test.ts`): loading and clearing, adds, edits and deletes (a deleted book takes its loans), and which books are checked out.

Without Supabase settings the app runs in **demo mode**: sample books, saved only in that browser.

## How the code is laid out

- `src/pages/`: one file per screen. A page puts components together and holds only that screen's own state.
- `src/components/`: one component per file, grouped by where they're used: `book/` (the book page and the add/edit form), `borrowing/` and `backup/`, plus shared pieces like `BookCover`, `Panel` and `FormError`.
- `src/hooks/`: `useAction` gives every save button its busy flag and error message.
- `src/state/`: `LibraryContext` is the one place pages get the library from and change it. Sign-in tracking (`useAuthSession`) and how each change updates the library (`libraryData`, a reducer) are separate files.
- `src/lib/`: plain functions and the two stores (Supabase and demo), with no React. Each file has one job: `isbn` (typed and scanned ISBNs), `genres` (a genre from Open Library's subjects), `openLibrary` (the lookups), `words` (plurals and card names), and so on, with its tests beside it.

## Supabase setup (one time)

1. Create a Supabase project.
2. **SQL Editor → New query:** paste in [`supabase/schema.sql`](supabase/schema.sql) and run it. This creates the `books` and `loans` tables and turns on Row Level Security, so each signed-in user can only see and change their own rows.
3. **Authentication → Users → Add user:** create your account, with **Auto Confirm User** checked.
4. **Authentication → Sign In / Providers:** turn **off** “Allow new users to sign up”.
5. **SQL Editor → New query:** paste in [`supabase/public-view.sql`](supabase/public-view.sql) and run it, after creating your account. This makes the library **public and read-only**:
   - Anyone can browse your books, and see which are checked out and when they're due.
   - Borrower names, contact details and loan notes stay private.
   - Only you, signed in, can add, edit, lend or delete.
   - It sets your account (the project's only user) as the owner.
   - Until this is run, the app asks visitors to sign in before showing anything, as before.
6. **SQL Editor → New query:** paste in [`supabase/update-2026-10.sql`](supabase/update-2026-10.sql) and run it. It adds reading status to books (visible to visitors) and the private `borrowings` table. If you set things up before October 2026, run just this step. The app needs it to load.
7. **SQL Editor → New query:** paste in [`supabase/update-2026-12.sql`](supabase/update-2026-12.sql) and run it. It stops the same book from being added twice (the same ISBN, or the same title and author). The app already checks before saving; this makes the database refuse duplicates too. If the library already has a book twice, it lists them and stops, so you can delete the extra copies first.
8. **SQL Editor → New query:** paste in [`supabase/update-2026-12-libraries.sql`](supabase/update-2026-12-libraries.sql) and run it. It lets the site hold more than one library (see [Adding a library](#adding-a-library)) and makes yours the one at the root address. Run it before deploying this version: until it's run, the app shows only your library.
9. **SQL Editor → New query:** paste in [`supabase/update-2026-12-reading-dates.sql`](supabase/update-2026-12-reading-dates.sql) and run it. It adds the optional started and finished dates. Run it before deploying this version, because the app asks for those dates when it loads the library.
10. **SQL Editor → New query:** paste in [`supabase/update-2026-12-library-list.sql`](supabase/update-2026-12-library-list.sql) and run it. It powers the **All libraries** page and reserves `libraries` so no one can take it as a handle. Until it's run, that page says there are no libraries to list.
11. **SQL Editor → New query:** paste in [`supabase/update-2026-12-stats.sql`](supabase/update-2026-12-stats.sql) and run it. It reserves `stats` so no one can take it as a library handle, since `/stats` is now the Stats page. Nothing breaks before it's run, but run it before anyone new signs up.
12. **SQL Editor → New query:** paste in [`supabase/update-2026-12-waitlist.sql`](supabase/update-2026-12-waitlist.sql) and run it. It opens the waitlist on the **All libraries** page and adds the list to your Backup page. Until it's run, the form says the waitlist isn't open yet.
13. Copy `.env.example` to `.env.local` and fill in the **Project URL** and the **publishable key**. `.env.local` is gitignored.
14. **GitHub → Settings → Secrets and variables → Actions:** add the same two values as `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Free Supabase projects pause after a week without activity, so [a scheduled workflow](.github/workflows/supabase-keepalive.yml) reads one row of public data twice a week to keep the project awake.

The publishable key is meant to be public; the database rules protect your data. **Never** put the secret / `service_role` key in this app or repo.

When deploying, set the same two `VITE_SUPABASE_…` variables in the host’s build settings.

**Signing in:** visitors see the catalog and book pages. You sign in with **Librarian sign in** in the header. Adding a book, editing, lending, **Who has what** and **Backup** also ask you to sign in.

## Adding a library

Each person gets their own library at `library.arynlynn.com/<handle>`, with its own books, loans, and borrowing. Anyone can browse it, and only that person, signed in, can change it. Mine also opens at `library.arynlynn.com` itself.

Requests come in through the waitlist on the **All libraries** page, and the people waiting are listed on my Backup page. Signing up only adds a name and an email to that list.

To add Cynthia’s library at `library.arynlynn.com/cynthia`:

1. **Authentication → Users → Add user:** create her account with her email and a password, with **Auto Confirm User** checked. Sign-ups stay turned off, so this is the only way in.
2. **SQL Editor → New query:** run this with her email:

   ```sql
   insert into public.libraries (owner_id, handle, name)
   select id, 'cynthia', 'Cynthia’s Library' from auth.users where email = 'her-email@example.com';
   ```

3. Send her the link and her password. She signs in with **Librarian sign in** on her library’s page.
4. If she joined the waitlist, tap **Done** next to her name on the Backup page. That deletes her sign-up, which the form promises once you've replied.

A handle is 2 to 30 lowercase letters, numbers, or dashes, and can't be one of the app's own pages (`add`, `book`, `libraries`, `loans`, and so on). The **Browse other libraries** link under each library's name, at the top of every page, opens a list of every library, so visitors can find one without its link. If someone signed in to one library opens another, they see it as a visitor, with a link back to their own.

## Approving people on the waitlist

**Approve** on the Backup page does the steps above for someone on the waitlist: it creates their account with a one-time password, creates their library at the handle you pick, and takes them off the list. Then it shows an email with their link and password, ready to send. The password isn't saved anywhere, so send it right away. If it gets lost, set a new one in Supabase under **Authentication → Users**.

Approve runs in a [Supabase Edge Function](supabase/functions/approve-library) (`approve-library`), because creating accounts needs the project's secret key. Supabase gives its own functions that key, so it never goes into Netlify or the app. The function checks that the person asking is the site owner, and it only creates accounts for emails already on the waitlist. To set it up once:

1. In Terminal, in this folder, run `npx supabase login` and sign in.
2. Run `npx supabase functions deploy approve-library --project-ref YOUR-PROJECT-REF --no-verify-jwt`. The project ref is the part before `.supabase.co` in your project URL. (`--no-verify-jwt` is needed because the site's publishable key isn't a JWT; the function checks who's calling itself.)

Until it's deployed, Approve says so, and adding a library by hand still works.

## Turning on the spam check

The waitlist form can use [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/), a free check that's usually invisible, so a script can't fill the waitlist. With it on, sign-ups go through a second Edge Function (`join-waitlist`) that checks with Cloudflare before adding anyone. Do these in order, since the last step closes the old way in:

1. **Cloudflare dashboard → Turnstile → Add widget:** hostname `library.arynlynn.com` (add `localhost` too, to try it locally), widget mode **Managed**. It gives you a site key and a secret key.
2. **Supabase → Edge Functions → Secrets:** add `TURNSTILE_SECRET_KEY` with the secret key.
3. Run `npx supabase functions deploy join-waitlist --project-ref YOUR-PROJECT-REF --no-verify-jwt`.
4. **Netlify → Environment variables:** add `VITE_TURNSTILE_SITE_KEY` with the site key, then **Deploys → Trigger deploy**. The build adds Cloudflare to the site's Content Security Policy only when this is set.
5. Try the form yourself, then tap **Done** on your own entry.
6. **SQL Editor → New query:** paste in [`supabase/update-2026-12-waitlist-turnstile.sql`](supabase/update-2026-12-waitlist-turnstile.sql) and run it. Now only the function can add people to the waitlist. (The file says how to undo it.)

## Deploy on Netlify

1. In Netlify, **Add new site → Import an existing project → GitHub** and pick this repo. `netlify.toml` already sets the build (`npm run build`, publish `dist`, Node 22) and the rule that lets links like `/loans` load directly.
2. **Environment variables** (Site configuration → Environment variables): add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, the same values as `.env.local`. Without them the site builds in demo mode. Optionally add `VITE_GOOGLE_BOOKS_KEY` too (see `.env.example`), restricted in Google Cloud to your site's address and the Books API; without it, lookups use Open Library only. Then **Deploys → Trigger deploy**, because the values are baked in at build time. Never add the `service_role` / secret key.
3. **Domain:** Site configuration → Domain management → **Add a domain** `library.arynlynn.com`. The domain uses Netlify DNS, so Netlify adds the record itself. HTTPS is set up automatically.
4. **Supabase:** in Authentication → URL Configuration, set **Site URL** to `https://library.arynlynn.com` so any emails Supabase sends link to the right place.

## Security

- **Row Level Security:** every row has an `owner_id`, and the policies only allow the signed-in owner to read or write it. Visitors can read the books in any library (`update-2026-12-libraries.sql`), and nothing else: loans show only which books are out and when they're due, and borrowings stay private. A book can only have one open loan at a time, which the database enforces.
- **Waitlist:** the sign-up table can't be read or written directly. Anyone can add a name and email through one function, which ignores an email that's already on the list (so it can't be used to check who signed up) and stops taking sign-ups after 30 in an hour. Only the site owner, signed in, can list or remove them. A hidden field catches bots that fill in every box. With the spam check on, only the `join-waitlist` Edge Function can add people, after Cloudflare Turnstile passes.
- **Approve:** the `approve-library` Edge Function holds the only use of the secret key, inside Supabase. It turns away anyone but the signed-in site owner, takes the new account's email from the waitlist (never from the request), and removes the account again if the library can't be created.
- **Content Security Policy:** the app may only load its own files, and may only connect to your Supabase project, Open Library, and Google Books. It sends no third-party scripts, fonts or analytics. `npm run build` writes these headers to `dist/_headers` for hosts that read that file (Cloudflare Pages, Netlify).
- **CSV export:** cells are quoted, and values starting with `=`, `+`, `-` or `@` are defused so spreadsheet apps can’t run them as formulas.
- `noindex`: search engines are asked not to index the app.

## Customize

- Default loan length and the New Arrivals window: [`src/config.ts`](src/config.ts). Each library's name is in the `libraries` table; the name in `config.ts` is only used in demo mode and before `update-2026-12-libraries.sql` has been run.
- Cover colors and patterns: [`src/components/BookCover.tsx`](src/components/BookCover.tsx). If you add one, also add it to `src/lib/types.ts` and the check constraint in `supabase/schema.sql`.
- Genre icons (7 × 7 pixel drawings) and the other names a genre can go by: [`src/lib/genreIcons.ts`](src/lib/genreIcons.ts).

## Ideas

See the [issues](https://github.com/aryndavis/bookshelf/issues), such as adding books by text message.

## License

MIT. See [LICENSE.md](LICENSE.md).
