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
  ])('%s', (_case, subjects, genre) => {
    expect(genreFrom(subjects)).toBe(genre)
  })
})
