// The New arrivals shelf can show its books face out (covers) or spine out, like a real shelf. The choice is
// remembered in this browser only.

export type ShelfView = 'covers' | 'spines'

export const SHELF_VIEW_KEY = 'bookshelf-arrivals-view'

/** How wide the covers on the shelf are. They're 42/32 as tall: 131px, the shelf's height in both views (set in src/styles.css). */
export const SHELF_COVER_SIZE = 100
/** The tallest a spine can be: no taller than the covers, so switching views doesn't move anything on the page. */
export const SPINE_MAX_HEIGHT = Math.floor((SHELF_COVER_SIZE * 42) / 32)

/** This browser's choice. Covers unless spines were picked; blocked or broken storage means covers. */
export function readShelfView(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): ShelfView {
  try {
    return storage?.getItem(SHELF_VIEW_KEY) === 'spines' ? 'spines' : 'covers'
  } catch {
    return 'covers'
  }
}

/** Remembers the choice. Blocked storage just means it starts on covers next time. */
export function saveShelfView(view: ShelfView, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(SHELF_VIEW_KEY, view)
  } catch {
    // Private browsing or full storage: nothing to do.
  }
}

/**
 * A spine's size in pixels: a steady, slightly different height for each book, so the shelf doesn't look
 * machine-made, never taller than the covers, and wide enough for the title and the author side by side (a little wider
 * for longer titles).
 */
export function spineSize(id: string, title: string): { height: number; width: number } {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return { height: SPINE_MAX_HEIGHT - 13 + (hash % 14), width: Math.min(72, 56 + Math.round([...title].length / 2)) }
}
