import { describe, expect, it } from 'vitest'
import { genreFrom, genreFromRanked, isVagueGenre } from './genres'

describe('genreFrom (subject lists as Open Library returns them)', () => {
  it.each([
    ['an explicit genre tag wins', ['form:novel', 'genre:fantasy', 'English literature', 'Fiction'], 'Fantasy'],
    ['a genre tag beats an earlier subject', ['Cooking', 'genre:horror'], 'Horror'],
    ['the first specific subject, not plain "Fiction"', ['Fiction, general', 'Fiction, science fiction, general', 'Science fiction'], 'Science Fiction'],
    ['subjects are in order of relevance', ['Botany', 'Ecology', 'Philosophy', 'Biography'], 'Nature'],
    ['children’s books', ['juvenile fiction', 'Schools', 'Fiction', 'Humorous stories'], 'Children’s'],
    ['nonfiction about technology', ['Artificial intelligence', 'OpenAI', 'ChatGPT'], 'Technology'],
    ['plain fiction only when nothing else fits', ['Fiction', 'New York (N.Y.)'], 'Fiction'],
    ['nothing to go on', [], ''],
    // Subjects that only look like a genre
    ['time travel is not Travel', ['Fiction', 'Time travel', 'Science fiction'], 'Science Fiction'],
    ['political science is Politics', ['Political science', 'Democracy'], 'Politics'],
    ['social science is not Science', ['Social science', 'Ethnic studies', 'Physics'], 'Science'],
    ['human nature is not Nature', ['Human nature', 'Fiction'], 'Fiction'],
    ['Romance languages are not Romance', ['Romance languages', 'Grammar'], ''],
    ['time management is not Business', ['Time management', 'Self-help techniques'], 'Self-Help'],
    ['classical antiquity is not Classic', ['Classical antiquity', 'History'], 'History'],
    ['a curly apostrophe still counts', ['Children’s fiction'], 'Children’s'],
    // Google Books categories
    ['Google’s Biography & Autobiography is Biography', ['Biography & Autobiography'], 'Biography'],
    ['a memoir is still Memoir', ['Autobiography', 'Memoirs'], 'Memoir'],
    ['Google’s Young Adult Fiction', ['Young Adult Fiction'], 'Young Adult'],
    ['writing about a medium is not History', ['Reality television programs', 'History and criticism'], ''],
    ['history is still History', ['United States', 'History'], 'History'],
    ['the internet is Technology', ['Internet', 'Moral and ethical aspects'], 'Technology'],
    ['a memoir in Google’s category style is still Memoir', ['Biography & Autobiography / Personal Memoirs', 'Memoirs'], 'Memoir'],
    ['technology nonfiction is Technology', ['Technology, nonfiction'], 'Technology'],
    ['Google’s Drama is Drama', ['Drama'], 'Drama'],
    ['library headings for plays are Drama', ['American drama', 'Gay men', 'AIDS (Disease)'], 'Drama'],
    ['a collection of plays is Drama', ['Plays'], 'Drama'],
    ['melodrama is not Drama', ['Melodrama', 'Fiction'], 'Fiction'],
    ['a novel about the theater is not Drama', ['Theater', 'Fiction'], 'Fiction'],
    ['internet slang in a novel is still Fiction', ['Fiction', 'Internet fiction'], 'Fiction'],
  ])('%s', (_case, subjects, genre) => {
    expect(genreFrom(subjects)).toBe(genre)
  })
})

describe('genreFrom: the kinds of fiction in library headings', () => {
  it.each([
    ['satire', ['Satire', 'Fiction'], 'Humor & Satire'],
    ['humorous fiction', ['Humorous fiction'], 'Humor & Satire'],
    ['short stories', ['Short stories', 'American fiction'], 'Short Stories'],
    ['dystopias', ['Dystopias', 'Fiction'], 'Dystopian'],
    ['magic realism', ['Magic realism (Literature)'], 'Magical Realism'],
    ['a bildungsroman', ['Bildungsromans'], 'Coming of Age'],
    ['western stories', ['Western stories'], 'Westerns'],
    ['war stories', ['War stories', 'World War, 1939-1945, fiction'], 'War Fiction'],
    ['adventure stories', ['Adventure stories'], 'Adventure'],
    ['lesbian fiction', ['Lesbians, fiction'], 'LGBTQ+'],
    ['literary fiction', ['Literary fiction'], 'Literary Fiction'],
    ['Western Europe is not a western', ['Europe, Western', 'Western Europe, history'], 'History'],
    ['LGBTQ+ studies are not a novel', ['Social Science / LGBTQ+ Studies / General'], ''],
  ])('%s', (_case, subjects, genre) => {
    expect(genreFrom(subjects)).toBe(genre)
  })
})

describe('genreFromRanked (Google Books’ detailed categories, all at once)', () => {
  // Each list is what Google Books gives for a real book in one of the libraries.
  it.each([
    ['Cult Classic: Literary beats the Paranormal tag', ['Fiction / Fantasy / Paranormal', 'Fiction / Literary', 'Fiction / Psychological', 'Fiction / Women', 'Fiction / Family Life / General', 'Fiction / City Life', 'Fiction / Feminist'], 'Literary Fiction'],
    ['Yellowface: Satire beats Literary and Thrillers', ['Fiction / Literary', 'Fiction / Psychological', 'Fiction / Thrillers / General', 'Fiction / Women', 'Fiction / Crime', 'Fiction / Satire', 'Fiction / Asian American'], 'Humor & Satire'],
    ['Big Swiss', ['Fiction / Humorous / General', 'Fiction / Literary', 'Fiction / Women'], 'Humor & Satire'],
    ['Catalina: Coming of Age beats Literary', ['Fiction / Coming of Age', 'Fiction / Hispanic & Latino / General', 'Fiction / Literary'], 'Coming of Age'],
    ['God Help the Child', ['Fiction / Literary', 'Fiction / African American & Black / Women', 'Fiction / Magical Realism'], 'Magical Realism'],
    ['The Other Mother', ['Fiction / Women', 'Fiction / African American & Black / General', 'Fiction / LGBTQ+ / Lesbian'], 'LGBTQ+'],
    ['The Healing Season of Pottery: Romance, with no Literary tag', ['Art / Ceramics', 'Fiction / General', 'Fiction / Romance / Contemporary', 'Fiction / Women', 'Fiction / World Literature / Korea'], 'Romance'],
    ['Cartographers: Young Adult beats Juvenile', ['Juvenile Nonfiction / Social Topics / General', 'JUVENILE FICTION / General', 'Young Adult Fiction / Coming of Age', 'Young Adult Fiction / Literary'], 'Young Adult'],
    ['Everything Was Beautiful and Nothing Hurt: nothing specific', ['Fiction / Visionary & Metaphysical', 'Fiction / Family Life / General', 'Fiction / Death, Grief, Bereavement'], 'Fiction'],
    ['a historical war novel', ['Fiction / Historical / World War II', 'Fiction / War & Military', 'Fiction / Literary'], 'War Fiction'],
    ['a western', ['Fiction / Westerns', 'Fiction / Literary'], 'Westerns'],
    ['plain nonfiction', ['Social Science / General'], ''],
    ['nothing', [], ''],
  ])('%s', (_case, categories, genre) => {
    expect(genreFromRanked(categories)).toBe(genre)
  })
})

describe('isVagueGenre', () => {
  it('counts blank, Fiction and Nonfiction as still worth looking up, and nothing else', () => {
    expect(['', '  ', 'Fiction', 'fiction ', 'Nonfiction'].map(isVagueGenre)).toEqual([true, true, true, true, true])
    expect(['Literary Fiction', 'Science Fiction', 'Mystery', 'Non-fiction essays'].map(isVagueGenre)).toEqual([false, false, false, false])
  })
})
