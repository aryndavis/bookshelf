import { describe, expect, it } from 'vitest'
import { markStatsSeen, showStatsTag, STATS_TAG_KEY, STATS_TAG_UNTIL, statsSeen } from './newTag'

describe('the Stats link’s new! tag', () => {
  it('shows until the Stats page is opened, through its last day', () => {
    expect(showStatsTag(false, '2026-12-24')).toBe(true)
    expect(showStatsTag(false, STATS_TAG_UNTIL)).toBe(true)
    expect(showStatsTag(true, '2026-12-24')).toBe(false)
    expect(showStatsTag(false, '2027-02-01')).toBe(false)
  })

  it('remembers that the Stats page was opened', () => {
    const data = new Map<string, string>()
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
    expect(statsSeen(storage)).toBe(false)
    markStatsSeen(storage)
    expect(data.get(STATS_TAG_KEY)).toBe('yes')
    expect(statsSeen(storage)).toBe(true)
  })

  it('treats blocked storage as not seen, without breaking the page', () => {
    const blocked = {
      getItem: () => {
        throw new DOMException('denied', 'SecurityError')
      },
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    }
    expect(statsSeen(blocked)).toBe(false)
    expect(() => markStatsSeen(blocked)).not.toThrow()
    expect(statsSeen(undefined)).toBe(false)
  })
})
