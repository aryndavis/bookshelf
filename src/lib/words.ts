/** "1 book", "3 books". Pass `many` when adding an s isn't enough: plural(2, 'person', 'people'). */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** A person's or place's name as the file name on its card: "Priya Rao" → "priya_rao.card". */
export const cardFile = (name: string) => `${name.toLowerCase().replace(/\s+/g, '_')}.card`
