import { describe, expect, it } from 'vitest'
import { genreFrom } from './genres'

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
