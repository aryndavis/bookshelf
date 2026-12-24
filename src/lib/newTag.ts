// The "new!" tag on the Stats link: shown until someone opens the Stats page, and to nobody after it's been
// around a while. Remembered in this browser only.

export const STATS_TAG_KEY = 'bookshelf-stats-seen'
/** The last day anyone sees the tag (ISO date). */
export const STATS_TAG_UNTIL = '2027-01-31'

/** Whether to show the tag: not seen yet, and not past its last day. */
export const showStatsTag = (seen: boolean, today: string) => !seen && today <= STATS_TAG_UNTIL

/** Whether this browser has opened the Stats page. Blocked or broken storage counts as not seen. */
export function statsSeen(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage) {
  try {
    return storage?.getItem(STATS_TAG_KEY) === 'yes'
  } catch {
    return false
  }
}

/** Remembers that this browser opened the Stats page. Blocked storage just means the tag shows again next time. */
export function markStatsSeen(storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(STATS_TAG_KEY, 'yes')
  } catch {
    // Private browsing or full storage: nothing to do.
  }
}
