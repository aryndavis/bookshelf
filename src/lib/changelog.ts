// The big changes to the library, newest first, shown on the Changelog page. Add an entry for anything a visitor
// would notice; fixes behind the scenes don't need one.

export interface Change {
  /** ISO date (YYYY-MM-DD) it went live. */
  date: string
  title: string
  body: string
}

export const CHANGES: Change[] = [
  {
    date: '2026-12-27',
    title: 'Engineering notes',
    body: 'My library has a new Notes tab, where I write up how parts of the site were built. The first note, One library to many, covers the database changes that let the site hold anyone’s library instead of only mine, with diagrams drawn in the site’s own pixel style.',
  },
  {
    date: '2026-12-25',
    title: 'New arrivals, spine out',
    body: 'The New arrivals shelf can show its books spine out, the way they’d stand on a real shelf, or face out as before. Tap Spines or Covers beside the heading, and your browser remembers which you picked.',
  },
  {
    date: '2026-12-25',
    title: 'Change your password',
    body: 'Every librarian can now change their password from the Account panel on their Backup page. If I set up your library, you can swap the one-time password I sent for one of your own.',
  },
  {
    date: '2026-12-24',
    title: 'A waitlist for your own library',
    body: 'The All libraries page has a waitlist for anyone who’d like a library of their own. Leave your name and email, and I’ll look over each request myself. Nothing is set up until I approve it, and if I do, I’ll email you the link.',
  },
  {
    date: '2026-12-24',
    title: 'More kinds of fiction',
    body: 'Fiction now splits into Literary Fiction, Humor & Satire, Coming of Age, LGBTQ+, Magical Realism, Short Stories, Dystopian, Adventure, Westerns, and War Fiction, each with its own pixel icon. A book filed under plain Fiction gets a more specific genre from Google Books when one turns up, and a Sort the Fiction shelf button does the same for books already in the library.',
  },
  {
    date: '2026-12-24',
    title: 'Stats in sections',
    body: 'The Stats page is split into The books, Reading, and Taste, with buttons at the top to show one or all of them. It also has new stats: books by the decade they came out, the to-read pile in hours, how long a book takes to read, the most collected author, and the shelf’s cover colors.',
  },
  {
    date: '2026-12-23',
    title: 'Library stats',
    body: 'The new Stats page adds up the whole library: how tall every book would be stacked up, which genres I own the most of, the longest, shortest, oldest, and newest books on the shelf, and how much I’ve read. When I’m signed in, it also lists the books still missing a genre, year, or page count, with a button to fill them in from Open Library.',
  },
  {
    date: '2026-12-23',
    title: 'New arrivals in a new library',
    body: 'The New Arrivals shelf now shows up in every library, including one that’s just getting started, with its eight newest books.',
  },
  {
    date: '2026-12-23',
    title: 'Find every library',
    body: 'A Browse other libraries link under the library’s name, at the top of every page, opens a list of every library on the site, so you can get to one without its link.',
  },
  {
    date: '2026-12-23',
    title: 'Started and finished dates',
    body: 'Each book can now keep the dates I started and finished reading it. They’re optional, and when I fill them in, they show on the book’s page.',
  },
  {
    date: '2026-12-23',
    title: 'Cynthia’s Library',
    body: 'The library has a neighbor. Cynthia has her own shelf at library.arynlynn.com/cynthia, with her own books and loans, and you can browse it the same way you browse mine.',
  },
  {
    date: '2026-12-11',
    title: 'One copy of each book',
    body: 'The library won’t take the same book twice. If I scan or type a book that’s already on the shelf, it says so and links to the copy I have.',
  },
  {
    date: '2026-12-02',
    title: 'Scan a book’s barcode',
    body: 'Adding a book is faster now: I tap Scan barcode, point my phone at the back cover, and the title, author and the rest fill in from Open Library.',
  },
  {
    date: '2026-11-04',
    title: 'Faster pages and a calmer New Arrivals shelf',
    body: 'Pages load faster, the search box fits on every screen, and the New Arrivals shelf hides itself while every book is new.',
  },
  {
    date: '2026-10-27',
    title: 'Genre icons on every cover',
    body: 'Each cover now shows a little pixel icon for its genre, plus the title and the author’s last name. The Genre key bookmark explains the icons.',
  },
  {
    date: '2026-10-27',
    title: 'Borrowing and reading status',
    body: 'A new Borrowing tab keeps track of books lent to me and when they’re due back. Every book can be marked Read, Reading or To be read, and missing details fill in from Open Library.',
  },
  {
    date: '2026-10-20',
    title: 'Open to visitors',
    body: 'Anyone can browse the catalog now and see whether a book is on the shelf or checked out. Only I can add or lend books, and who has what stays private. The library also got its own icon: a pink book.',
  },
  {
    date: '2026-10-19',
    title: 'The library opens',
    body: 'My shelves became a book catalog: a pixel cover for every book, search and filters, and lending with a checked-out stamp and a date-due card. Typing an ISBN fills in the rest.',
  },
]

/** "Dec 2, 2026" (read as a calendar date, so it never shifts a day in another time zone). */
export const changeDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
