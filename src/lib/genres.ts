// Picking one plain genre for a book from Open Library's subjects or Google Books' categories.

// Plain genres and the subjects that point to them, most specific first. Open Library's subjects are a
// mix of library headings, bookstore categories and tags, so these match loosely.
// An optional third pattern rules a subject out ("political science" isn't Science). Kept as separate
// patterns, not a lookbehind, which Safari before 16.4 can't parse.
const GENRES: [string, RegExp, RegExp?][] = [
  ['Graphic Novel', /graphic novel|comic/],
  ['Poetry', /poetry|poems/],
  // Plays: Google Books' "Drama", and library headings like "American drama" or "Plays". Not "melodrama".
  ['Drama', /\bdrama\b|^plays\b|\bplays$/],
  ['Children’s', /juvenile|children['’]s (fiction|stories|books|literature)/],
  ['Young Adult', /young adult/],
  ['Science Fiction', /science fiction|sci-fi/],
  ['Fantasy', /fantasy/],
  ['Horror', /horror/],
  ['Mystery', /mystery|detective/],
  ['Thriller', /thriller|suspense/],
  ['Romance', /romance(?! languages)|love stories/],
  ['Historical Fiction', /historical fiction|fiction, historical/],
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
