// Finding a book's genre, year and page count, trying each source in turn until nothing is left blank.
import { isVagueGenre } from './genres'
import { lookupGoogle } from './googleBooks'
import { editionsGenre, hasBlanks, lookupDetails, type LookupResult } from './openLibrary'

/** A specific genre beats a vague one ("Fiction"), which beats none. */
const betterGenre = (first: string, then: string) => (isVagueGenre(first) && !isVagueGenre(then) ? then : first || then)

/** Each blank in `first` filled from `then`, and a vague genre made specific; the title and author stay `first`'s. */
export function mergeBlanks(first: LookupResult | null, then: LookupResult | null): LookupResult | null {
  if (!first || !then) return first ?? then
  return { ...first, genre: betterGenre(first.genre, then.genre), year: first.year ?? then.year, pages: first.pages ?? then.pages }
}

/** A later source failing (no answer, timed out) leaves what the earlier ones found. */
const orNothing = <T>(lookup: Promise<T>) => lookup.catch(() => null)

/**
 * Looks a book up on Open Library (by ISBN, then title), then on the other editions there for a genre, then on
 * Google Books for whatever's still blank. A genre of plain "Fiction" or "Nonfiction" keeps looking too, and is
 * replaced if a later source names something specific. Open Library comes first because its genres are more specific: Google
 * files most novels under plain "Fiction". Throws only if Open Library failed and Google Books found nothing.
 * `known` is an Open Library answer already in hand (the form's Look up), so that search isn't repeated.
 */
export async function findDetails(
  book: { isbn: string | null; title: string; author: string },
  signal?: AbortSignal,
  known?: LookupResult,
): Promise<LookupResult | null> {
  let found: LookupResult | null = known ?? null
  let failure: unknown = null
  if (!known) {
    try {
      found = await lookupDetails(book, signal)
    } catch (e) {
      failure = e
    }
  }
  // Plain "Fiction" or "Nonfiction" counts as still looking: another edition or Google Books may be more specific.
  if (found && isVagueGenre(found.genre)) found = { ...found, genre: betterGenre(found.genre, (await orNothing(editionsGenre(book, signal))) ?? '') }
  if (!found || hasBlanks(found) || isVagueGenre(found.genre)) found = mergeBlanks(found, await orNothing(lookupGoogle(book, signal)))
  if (!found && failure) throw failure
  return found
}
