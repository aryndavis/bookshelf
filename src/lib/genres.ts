// Picking one plain genre for a book from Open Library's subjects or Google Books' categories.

// Plain genres and the subjects that point to them, most specific first. Open Library's subjects are a
// mix of library headings, bookstore categories and tags, so these match loosely.
// An optional third pattern rules a subject out ("political science" isn't Science). Kept as separate
// patterns, not a lookbehind, which Safari before 16.4 can't parse.
//
// The order is also a ranking, for Google Books' detailed categories, where a novel carries a whole list
// ("Fiction / Literary", "Fiction / Fantasy / Paranormal", "Fiction / Women") and the most specific should win. So the
// kinds of fiction come before Literary Fiction, and Literary Fiction before the genre-fiction labels publishers add
// to literary novels.
const GENRES: [string, RegExp, RegExp?][] = [
  ['Graphic Novel', /graphic novel|comic/],
  ['Poetry', /poetry|poems/],
  // Plays: Google Books' "Drama", and library headings like "American drama" or "Plays". Not "melodrama".
  ['Drama', /\bdrama\b|^plays\b|\bplays$/],
  // Before Children's: Google files young adult books under "Juvenile" categories too.
  ['Young Adult', /young adult/],
  ['Children’s', /juvenile|children['’]s (fiction|stories|books|literature)/],
  ['Short Stories', /short stories|short fiction/],
  ['Humor & Satire', /humou?r|satire|satirical/],
  ['Dystopian', /dystopia/],
  ['Magical Realism', /magic(al)? realism/],
  ['Coming of Age', /coming of age|bildungsroman/],
  // "Fiction / Westerns" and "Western stories", not Western Europe or Western philosophy.
  ['Westerns', /fiction \/ westerns?\b|western stories|^westerns?$/],
  ['War Fiction', /fiction \/ war|war stories|war fiction/],
  ['Historical Fiction', /historical fiction|fiction, historical|fiction \/ historical/],
  ['Literary Fiction', /literary fiction|fiction \/ literary|fiction, literary/],
  ['Science Fiction', /science fiction|sci-fi/],
  ['Fantasy', /fantasy/],
  ['Horror', /horror/],
  ['Mystery', /mystery|detective/],
  ['Thriller', /thriller|suspense/],
  ['Romance', /romance(?! languages)|love stories/],
  ['Adventure', /action & adventure|adventure stories|adventure fiction/],
  // A novel with LGBTQ+ characters: "Fiction / LGBTQ+ / Lesbian", "Gay men, fiction". Not LGBTQ+ studies.
  ['LGBTQ+', /(fiction|novel).*(lgbt|lesbian|gay|queer|transgender)|(lgbt|lesbian|gay|queer|transgender).*(fiction|novel)/],
  // Google Books files every life story under "Biography & Autobiography", so that one means Biography, unless it
  // names a memoir ("Biography & Autobiography / Personal Memoirs"). A lookahead is fine in old Safari; a lookbehind isn't.
  ['Memoir', /memoir|autobiograph/, /^biography & autobiography(?!.*memoir)/],
  ['Biography', /biograph/],
  ['Cooking', /cooking|cookery|recipes/],
  ['Wine', /\bwine/],
  ['Education', /education|teaching/],
  ['Self-Help', /self-help|self-actualization/],
  ['Nature', /^nature\b|natural history|ecology|botany|^plants\b/],
  // "Internet fiction" is a novel, not Technology; "Technology, nonfiction" still is.
  ['Technology', /artificial intelligence|computer|technology|^internet\b/, /\bfiction/],
  ['Politics', /politic/],
  ['Science', /\bscience\b|physics|biology|astronomy|chemistry/, /(social|political) science/],
  ['Psychology', /psychology/],
  ['Philosophy', /philosophy/],
  ['Business', /business|economics|^management\b/],
  // "History and criticism" is a library heading for writing about a book or a medium, not history.
  ['History', /\bhistory\b/, /history and criticism/],
  ['Art', /\bart\b|photography/],
  ['Travel', /^travel\b|travel writing|description and travel/],
  ['Classic', /\bclassics?\b/],
]
const GENERAL: [string, RegExp, RegExp?][] = [
  ['Nonfiction', /nonfiction|non-fiction/],
  ['Fiction', /fiction|novel/],
]

const firstMatch = (subjects: string[], genres: [string, RegExp, RegExp?][]) => {
  for (const subject of subjects) {
    const found = genres.find(([, pattern, not]) => pattern.test(subject) && !not?.test(subject))
    if (found) return found[0]
  }
  return ''
}

/**
 * A plain genre from a list of categories that all apply at once, like Google Books' detailed ones: the highest-ranked
 * genre any of them names, and only then plain fiction or nonfiction.
 */
export function genreFromRanked(categories: string[]): string {
  const lower = categories.map((c) => c.toLowerCase())
  const ranked = (genres: [string, RegExp, RegExp?][]) => genres.find(([, pattern, not]) => lower.some((c) => pattern.test(c) && !not?.test(c)))?.[0] ?? ''
  return ranked(GENRES) || ranked(GENERAL)
}

/** "Fiction" and "Nonfiction" say almost nothing; a later lookup with something specific should replace them. */
export const isVagueGenre = (genre: string) => !genre.trim() || /^(fiction|nonfiction)$/i.test(genre.trim())

/**
 * A plain genre from Open Library's subjects: an explicit "genre:" tag if there is one, else the first subject
 * (they're roughly in order of relevance) naming a specific genre, and only then plain fiction or nonfiction.
 */
export function genreFrom(subjects: string[]): string {
  const lower = subjects.map((s) => s.toLowerCase())
  const tagged = lower.filter((s) => s.startsWith('genre:')).map((s) => s.slice('genre:'.length))
  return firstMatch(tagged, GENRES) || firstMatch(lower, GENRES) || firstMatch(lower, GENERAL)
}

/** Every genre a lookup can fill in. Each one has an icon in genreIcons.ts. */
export const GENRE_NAMES = [...GENRES, ...GENERAL].map(([name]) => name)
