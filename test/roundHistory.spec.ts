import {
  ROUND_HISTORY_MAX,
  ROUNDS_PER_PAGE,
  sanitizeHistoryEntry,
  parseRoundHistory,
  parseRoundHistoryStrict,
  serializeRoundHistory,
  mergeRoundHistory,
  easternOffsetHours,
  formatRoundWindowEt,
  buildLatestRows,
  latestPageCount,
  DEFAULT_BOARD_TAB,
  type RoundHistoryEntry,
  type LatestLabels,
} from '../src/shared/roundHistory'
import { rankRoundScores, buildRoundHistoryEntry } from '../src/server/podium'
import { STRINGS, LANGS } from '../src/shared/i18n'

const nameOf = (id: string): string => `name-${id.slice(2)}`
const entry = (id: string, end: number, top = 100): RoundHistoryEntry => ({
  id,
  end,
  p: [[`w-${id}`, top, 1]],
})
const T0 = Date.UTC(2026, 11, 3, 0, 5, 0) // 2026-12-03T00:05Z = 7:05 PM ET on Dec 2
const LABELS: LatestLabels = { round: 'ROUND', empty: 'No rounds yet', lang: 'en' }

describe('round history parsing', () => {
  describe('when the stored JSON is corrupt', () => {
    it('should report null from the strict parser so the store refuses to overwrite it', () => {
      expect(parseRoundHistoryStrict('{not json')).toBeNull()
      expect(parseRoundHistoryStrict('{"a":1}')).toBeNull()
    })

    it('should return an empty list from the safe parser used by clients', () => {
      expect(parseRoundHistory('{not json')).toEqual([])
    })
  })

  describe('when nothing is stored yet', () => {
    it('should treat null, undefined and empty string as an empty history', () => {
      expect([parseRoundHistoryStrict(null), parseRoundHistoryStrict(undefined), parseRoundHistoryStrict('')]).toEqual([[], [], []])
    })
  })

  describe('when the list contains unusable entries', () => {
    it('should drop entries with no id, no placements or bad shapes but keep the good ones', () => {
      const json = JSON.stringify([
        entry('a', 3),
        { id: '', end: 2, p: [['x', 1, 1]] },
        { id: 'b', end: 2, p: [] },
        { id: 'c', end: 'nope', p: [['x', 1, 1]] },
        { id: 'd', end: 1, p: [['x', 'NaN', 1]] },
        null,
        42,
      ])
      expect(parseRoundHistory(json).map((e) => e.id)).toEqual(['a'])
    })

    it('should keep at most 3 placements, floor seconds and trim long names', () => {
      const e = sanitizeHistoryEntry({ id: 'm', end: 1, p: [['n'.repeat(40), 12.9, 1], ['b', 5, 2], ['c', 4, 3], ['d', 3, 4]] })
      expect(e?.p).toEqual([['n'.repeat(20), 12, 1], ['b', 5, 2], ['c', 4, 3]])
    })
  })

  describe('when serialising and parsing a history', () => {
    it('should round-trip and come back newest first', () => {
      const list = [entry('old', 1000), entry('new', 2000)]
      expect(parseRoundHistory(serializeRoundHistory(list)).map((e) => e.id)).toEqual(['new', 'old'])
    })
  })
})

describe('round history ring buffer', () => {
  describe('when rounds are added in order', () => {
    it('should keep the newest round first', () => {
      let list: RoundHistoryEntry[] = []
      list = mergeRoundHistory(list, entry('r1', 1000))
      list = mergeRoundHistory(list, entry('r2', 2000))
      list = mergeRoundHistory(list, entry('r3', 3000))
      expect(list.map((e) => e.id)).toEqual(['r3', 'r2', 'r1'])
    })

    it('should not mutate the list it was given', () => {
      const list = [entry('r1', 1000)]
      mergeRoundHistory(list, entry('r2', 2000))
      expect(list.map((e) => e.id)).toEqual(['r1'])
    })
  })

  describe('when more than the maximum rounds are added', () => {
    it('should drop the oldest rounds and keep the newest ROUND_HISTORY_MAX', () => {
      let list: RoundHistoryEntry[] = []
      for (let i = 1; i <= ROUND_HISTORY_MAX + 5; i++) list = mergeRoundHistory(list, entry(`r${i}`, i * 1000))
      expect(list).toHaveLength(ROUND_HISTORY_MAX)
      expect([list[0].id, list[list.length - 1].id]).toEqual([`r${ROUND_HISTORY_MAX + 5}`, 'r6'])
    })
  })

  describe('when the same match_id is recorded twice', () => {
    it('should keep a single entry per id', () => {
      const list = mergeRoundHistory([entry('dup', 1000, 50)], entry('dup', 1000, 50))
      expect(list).toHaveLength(1)
    })

    it('should keep the fuller result (higher first-place seconds), whichever arrives first', () => {
      expect(mergeRoundHistory([entry('dup', 1000, 2)], entry('dup', 1001, 90))[0].p[0][1]).toBe(90)
      expect(mergeRoundHistory([entry('dup', 1000, 90)], entry('dup', 1001, 2))[0].p[0][1]).toBe(90)
    })

    it('should keep the stored entry on an exact tie', () => {
      const first = entry('dup', 1000, 50)
      const second = { ...entry('dup', 1001, 50), p: [['other', 50, 1]] as RoundHistoryEntry['p'] }
      expect(mergeRoundHistory([first], second)[0]).toBe(first)
    })

    it('should collapse duplicates already present in stored data when parsing', () => {
      const json = JSON.stringify([entry('dup', 1000, 5), entry('dup', 1001, 80), entry('x', 500)])
      const list = parseRoundHistory(json)
      expect(list.map((e) => [e.id, e.p[0][1]])).toEqual([['dup', 80], ['x', 100]])
    })
  })

  describe('when a round ends out of order (restart replay)', () => {
    it('should still sort by end time, newest first', () => {
      const list = mergeRoundHistory([entry('b', 2000), entry('a', 1000)], entry('c', 3000))
      expect(list.map((e) => e.id)).toEqual(['c', 'b', 'a'])
    })
  })
})

describe('buildRoundHistoryEntry (shared podium ranking)', () => {
  const build = (scores: { userId: string; seconds: number }[]) =>
    buildRoundHistoryEntry('20261203-00-01', T0, rankRoundScores(scores), nameOf)

  it('should list 1st, 2nd and 3rd with whole seconds and true places', () => {
    expect(build([{ userId: '0xaaa', seconds: 123.9 }, { userId: '0xbbb', seconds: 109 }, { userId: '0xccc', seconds: 16.2 }, { userId: '0xddd', seconds: 3 }])).toEqual({
      id: '20261203-00-01',
      end: T0,
      p: [['name-aaa', 123, 1], ['name-bbb', 109, 2], ['name-ccc', 16, 3]],
    })
  })

  it('should share a place on a tie and skip the next one (1, 1, 3)', () => {
    const e = build([{ userId: '0xaaa', seconds: 100 }, { userId: '0xbbb', seconds: 100.4 }, { userId: '0xccc', seconds: 40 }])
    expect(e?.p.map((p) => p[2])).toEqual([1, 1, 3])
  })

  it('should share second place (1, 2, 2) and leave a fourth player off', () => {
    const e = build([{ userId: '0xaaa', seconds: 100 }, { userId: '0xbbb', seconds: 60 }, { userId: '0xccc', seconds: 60 }, { userId: '0xddd', seconds: 10 }])
    expect(e?.p.map((p) => p[2])).toEqual([1, 2, 2])
    expect(e?.x).toBeUndefined()
  })

  it('should count extra podium finishers in x when more than three share podium places', () => {
    const e = build(['0xa', '0xb', '0xc', '0xd', '0xe'].map((userId) => ({ userId, seconds: 60 })))
    expect([e?.p.length, e?.x, e?.p.map((p) => p[2])]).toEqual([3, 2, [1, 1, 1]])
  })

  it('should return null when nobody scored so the round is not listed', () => {
    expect(build([{ userId: '0xa', seconds: 0 }])).toBeNull()
    expect(build([])).toBeNull()
  })

  it('should list a round with fewer than three scorers', () => {
    expect(build([{ userId: '0xaaa', seconds: 7 }])?.p).toEqual([['name-aaa', 7, 1]])
  })

  it('should trim very long names to the stored maximum', () => {
    const e = buildRoundHistoryEntry('m', 1, rankRoundScores([{ userId: '0xaaa', seconds: 5 }]), () => 'x'.repeat(60))
    expect(e?.p[0][0]).toHaveLength(20)
  })

  it('should keep 15 worst-case rounds well under the CRDT message limit', () => {
    let list: RoundHistoryEntry[] = []
    for (let i = 0; i < ROUND_HISTORY_MAX; i++) {
      const e = buildRoundHistoryEntry(`20261203-00-${String(i + 1).padStart(2, '0')}`, T0 + i * 300000, rankRoundScores(['0xa', '0xb', '0xc', '0xd'].map((u) => ({ userId: u, seconds: 299 }))), () => 'n'.repeat(60))
      list = mergeRoundHistory(list, e as RoundHistoryEntry)
    }
    expect(serializeRoundHistory(list).length).toBeLessThan(5000)
  })
})

describe('Eastern time helpers', () => {
  it('should be UTC-5 in winter and UTC-4 in summer', () => {
    expect(easternOffsetHours(Date.UTC(2026, 11, 3))).toBe(-5)
    expect(easternOffsetHours(Date.UTC(2026, 6, 1))).toBe(-4)
  })

  it('should switch exactly at the 2026 daylight-time boundaries (Mar 8 07:00Z, Nov 1 06:00Z)', () => {
    expect(easternOffsetHours(Date.UTC(2026, 2, 8, 6, 59, 59))).toBe(-5)
    expect(easternOffsetHours(Date.UTC(2026, 2, 8, 7, 0, 0))).toBe(-4)
    expect(easternOffsetHours(Date.UTC(2026, 10, 1, 5, 59, 59))).toBe(-4)
    expect(easternOffsetHours(Date.UTC(2026, 10, 1, 6, 0, 0))).toBe(-5)
  })

  describe('when formatting a round window', () => {
    it('should read the event round 20261203-00-01 as 7:00-7:05 PM ET in English', () => {
      expect(formatRoundWindowEt(T0, 'en')).toBe('7:00-7:05 PM ET')
    })

    it('should use 24-hour time in Spanish and Portuguese', () => {
      expect([formatRoundWindowEt(T0, 'es'), formatRoundWindowEt(T0, 'pt')]).toEqual(['19:00-19:05 ET', '19:00-19:05 ET'])
    })

    it('should apply daylight time in summer', () => {
      expect(formatRoundWindowEt(Date.UTC(2026, 6, 1, 0, 5), 'en')).toBe('8:00-8:05 PM ET')
    })

    it('should show both AM/PM when the window crosses noon or midnight', () => {
      expect(formatRoundWindowEt(Date.UTC(2026, 11, 2, 17, 0), 'en')).toBe('11:55 AM-12:00 PM ET')
      expect(formatRoundWindowEt(Date.UTC(2026, 11, 3, 5, 0), 'en')).toBe('11:55 PM-12:00 AM ET')
      expect(formatRoundWindowEt(Date.UTC(2026, 11, 3, 5, 0), 'es')).toBe('23:55-00:00 ET')
    })
  })
})

describe('Latest tab rows', () => {
  const podium = (id: string, end: number, places: Array<[string, number, number]>, x?: number): RoundHistoryEntry => ({
    id,
    end,
    p: places,
    ...(x ? { x } : {}),
  })

  describe('when there are no rounds yet', () => {
    it('should show the empty message on the first row and blank rows after it', () => {
      const rows = buildLatestRows([], 0, LABELS)
      expect(rows).toHaveLength(12)
      expect([rows[0].kind, rows[0].name]).toEqual(['empty', 'No rounds yet'])
      expect(rows.slice(1).every((r) => r.kind === 'blank')).toBe(true)
    })
  })

  describe('when a round has three different places', () => {
    let rows: ReturnType<typeof buildLatestRows>

    beforeEach(() => {
      rows = buildLatestRows([podium('20261203-00-01', T0, [['DairSS', 123, 1], ['ArgoSoulOLA', 109, 2], ['ile', 16, 3]])], 0, LABELS)
    })

    afterEach(() => {
      rows = []
    })

    it('should start with a header holding the round ID and its ET window', () => {
      expect(rows[0]).toMatchObject({ kind: 'header', name: 'ROUND 20261203-00-01', value: '7:00-7:05 PM ET' })
    })

    it('should list 1st, 2nd and 3rd with name and seconds', () => {
      expect(rows.slice(1, 4).map((r) => [r.rank, r.name, r.value])).toEqual([
        ['1.', 'DairSS', '123s'],
        ['2.', 'ArgoSoulOLA', '109s'],
        ['3.', 'ile', '16s'],
      ])
    })

    it('should pad the unused rounds with blank rows', () => {
      expect(rows.slice(4).every((r) => r.kind === 'blank')).toBe(true)
    })
  })

  describe('when two players tie for first', () => {
    it('should show 1., 1., 3.', () => {
      const rows = buildLatestRows([podium('m', T0, [['A', 90, 1], ['B', 90, 1], ['C', 10, 3]])], 0, LABELS)
      expect(rows.slice(1, 4).map((r) => r.rank)).toEqual(['1.', '1.', '3.'])
    })
  })

  describe('when only one player scored', () => {
    it('should leave the 2nd and 3rd lines blank', () => {
      const rows = buildLatestRows([podium('m', T0, [['Solo', 7, 1]])], 0, LABELS)
      expect([rows[2].kind, rows[3].kind]).toEqual(['blank', 'blank'])
    })
  })

  describe('when more players share the podium than fit on three lines', () => {
    it('should note the extra count on the last line', () => {
      const rows = buildLatestRows([podium('m', T0, [['A', 60, 1], ['B', 60, 1], ['C', 60, 1]], 2)], 0, LABELS)
      expect(rows[3].name).toBe('C +2')
    })
  })

  describe('when a name is long', () => {
    it('should shorten it the same way the other tabs do', () => {
      const rows = buildLatestRows([podium('m', T0, [['abcdefghijklmnopqrst', 5, 1]])], 0, LABELS)
      expect(rows[1].name).toBe('abcdefghijklmnop..')
    })
  })

  describe('when there are many rounds', () => {
    let entries: RoundHistoryEntry[]

    beforeEach(() => {
      entries = Array.from({ length: ROUND_HISTORY_MAX }, (_, i) => podium(`id-${i}`, T0 - i * 300000, [[`w${i}`, 100 - i, 1]]))
    })

    afterEach(() => {
      entries = []
    })

    it('should show three rounds per page, newest on the first page', () => {
      const rows = buildLatestRows(entries, 0, LABELS)
      expect(rows.filter((r) => r.kind === 'header').map((r) => r.name)).toEqual(['ROUND id-0', 'ROUND id-1', 'ROUND id-2'])
    })

    it('should page through older rounds', () => {
      expect(buildLatestRows(entries, 1, LABELS)[0].name).toBe('ROUND id-3')
      expect(latestPageCount(entries)).toBe(Math.ceil(ROUND_HISTORY_MAX / ROUNDS_PER_PAGE))
    })

    it('should clamp an out-of-range page to the last page', () => {
      expect(buildLatestRows(entries, 99, LABELS)[0].name).toBe(`ROUND id-${ROUND_HISTORY_MAX - ROUNDS_PER_PAGE}`)
    })
  })

  describe('when the player language is Spanish or Portuguese', () => {
    it('should use the localized round word and 24-hour time', () => {
      const rows = buildLatestRows([podium('m', T0, [['A', 1, 1]])], 0, { round: 'RONDA', empty: 'x', lang: 'es' })
      expect([rows[0].name, rows[0].value]).toEqual(['RONDA m', '19:00-19:05 ET'])
    })
  })
})

describe('board strings', () => {
  it('should define every board label in English, Spanish and Portuguese', () => {
    const keys = Object.keys(STRINGS).filter((k) => k.startsWith('board.'))
    expect(keys).toEqual(expect.arrayContaining(['board.tab.latest', 'board.round', 'board.latest.empty', 'board.hover.latest']))
    for (const k of keys) for (const lang of LANGS) expect((STRINGS as Record<string, Record<string, string>>)[k][lang].length).toBeGreaterThan(0)
  })
})

describe('default board tab', () => {
  it('should open on Latest, not Daily or All Time', () => {
    expect(DEFAULT_BOARD_TAB).toBe('latest')
  })
})

describe('hidden accounts stay on Latest', () => {
  it('should keep ile and Tester names when parsing recent rounds', () => {
    const json = JSON.stringify([
      { id: 'r1', end: 1, p: [['ile', 50, 1], ['Tester', 40, 2], ['Ana', 10, 3]] },
    ])
    expect(parseRoundHistory(json)[0].p.map((x) => x[0])).toEqual(['ile', 'Tester', 'Ana'])
  })
})
