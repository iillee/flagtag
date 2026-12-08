/**
 * roundHistory.ts — Pure "Latest rounds" data for the in-world leaderboard (no SDK imports).
 *
 * The server keeps the last ROUND_HISTORY_MAX podiums (newest first), persists them and syncs
 * them to clients as one small JSON string. The board reads them back with parseRoundHistory().
 *
 * Wire format (compact, ~150 bytes per round):
 *   { id: "20261203-00-01",        // match_id (UTC, derived from the round START)
 *     end: 1796256300000,          // round end, epoch ms
 *     p: [["Ana", 123, 1], ["Bo", 109, 2], ["Cy", 16, 3]],   // [name, whole seconds, place]
 *     x?: 1 }                      // extra podium finishers that did not fit in `p` (ties)
 *
 * Places come from the shared competition ranking in server/podium.ts (1, 1, 3 for a tie).
 */

export const ROUND_HISTORY_MAX = 15
/** Tab the in-world leaderboard opens on. Language changes and CRDT refreshes must not override this. */
export const DEFAULT_BOARD_TAB: 'daily' | 'alltime' | 'latest' = 'latest'
/** The board shows 3 rounds per page (4 text lines each: header + 1st/2nd/3rd). */
export const ROUNDS_PER_PAGE = 3
export const ROUND_HISTORY_NAME_MAX = 20
const ROUND_MS = 5 * 60 * 1000

/** [display name, whole seconds, place] */
export type HistoryPlacement = [string, number, number]

export interface RoundHistoryEntry {
  id: string
  end: number
  p: HistoryPlacement[]
  x?: number
}

// ── Validation / parsing ──

function isPlacement(v: unknown): v is HistoryPlacement {
  return (
    Array.isArray(v) &&
    typeof v[0] === 'string' &&
    typeof v[1] === 'number' && Number.isFinite(v[1]) &&
    typeof v[2] === 'number' && Number.isInteger(v[2]) && v[2] >= 1
  )
}

/** Returns a clean copy of a raw entry, or null if it is not a usable round. */
export function sanitizeHistoryEntry(raw: unknown): RoundHistoryEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const e = raw as Record<string, unknown>
  if (typeof e.id !== 'string' || e.id.length === 0) return null
  if (typeof e.end !== 'number' || !Number.isFinite(e.end)) return null
  if (!Array.isArray(e.p)) return null
  const p = (e.p as unknown[]).filter(isPlacement).slice(0, 3).map((v): HistoryPlacement => [
    v[0].slice(0, ROUND_HISTORY_NAME_MAX),
    Math.floor(v[1]),
    v[2],
  ])
  if (p.length === 0) return null // a round nobody scored in is never listed
  const entry: RoundHistoryEntry = { id: e.id, end: e.end, p }
  if (typeof e.x === 'number' && Number.isInteger(e.x) && e.x > 0) entry.x = e.x
  return entry
}

/**
 * Parse a stored/synced JSON string. Returns null when the string is not a JSON array at all
 * (corrupt) so callers can refuse to overwrite it; unusable entries inside a valid array are dropped.
 * The result is newest first and has at most one entry per id.
 */
export function parseRoundHistoryStrict(json: string | null | undefined): RoundHistoryEntry[] | null {
  if (json === null || json === undefined || json === '') return []
  let raw: unknown
  try { raw = JSON.parse(json) } catch { return null }
  if (!Array.isArray(raw)) return null
  let list: RoundHistoryEntry[] = []
  for (const r of raw) {
    const e = sanitizeHistoryEntry(r)
    if (e) list = mergeRoundHistory(list, e, ROUND_HISTORY_MAX)
  }
  return list
}

/** Safe variant for the client: [] on any problem. */
export function parseRoundHistory(json: string | null | undefined): RoundHistoryEntry[] {
  return parseRoundHistoryStrict(json) ?? []
}

export function serializeRoundHistory(list: readonly RoundHistoryEntry[]): string {
  return JSON.stringify(list)
}

// ── Ring buffer ──

/** Best (first-place) whole seconds of a round, used to pick between duplicate ids. */
function topSeconds(e: RoundHistoryEntry): number {
  return e.p.length > 0 ? e.p[0][1] : 0
}

/**
 * Add a round to the history and return a NEW list: newest first (by end time), capped at `max`.
 *
 * Duplicate match_id (the round-end handler can fire twice a moment apart, or a restart can replay
 * a slot): there is only ever ONE entry per id. The fuller result wins — the one with the higher
 * first-place seconds; on an exact tie the entry already stored is kept.
 */
export function mergeRoundHistory(
  list: readonly RoundHistoryEntry[],
  entry: RoundHistoryEntry,
  max: number = ROUND_HISTORY_MAX
): RoundHistoryEntry[] {
  const next: RoundHistoryEntry[] = []
  let placed = false
  for (const existing of list) {
    if (existing.id !== entry.id) { next.push(existing); continue }
    if (!placed) {
      next.push(topSeconds(entry) > topSeconds(existing) ? entry : existing)
      placed = true
    }
    // any further copies of the same id are dropped
  }
  if (!placed) next.push(entry)
  // Newest first; Array.sort is stable so equal end times keep insertion order.
  next.sort((a, b) => b.end - a.end)
  return next.slice(0, Math.max(0, max))
}

// ── US Eastern time (no Intl in the scene runtime) ──

/** Epoch ms of the nth (1-based) Sunday of a UTC month, at the given UTC hour. */
function nthSundayUtc(year: number, month: number, nth: number, hourUtc: number): number {
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay() // 0 = Sunday
  const day = 1 + ((7 - firstDow) % 7) + (nth - 1) * 7
  return Date.UTC(year, month, day, hourUtc)
}

/** UTC offset of US Eastern time at an instant: -4 during daylight time, otherwise -5. */
export function easternOffsetHours(utcMs: number): number {
  const year = new Date(utcMs).getUTCFullYear()
  // DST starts 2nd Sunday of March 02:00 EST (07:00 UTC) and ends 1st Sunday of November 02:00 EDT (06:00 UTC).
  const start = nthSundayUtc(year, 2, 2, 7)
  const end = nthSundayUtc(year, 10, 1, 6)
  return utcMs >= start && utcMs < end ? -4 : -5
}

function clock(utcMs: number, use24h: boolean): { text: string; suffix: string } {
  const d = new Date(utcMs + easternOffsetHours(utcMs) * 3600000)
  const h = d.getUTCHours()
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  if (use24h) return { text: `${String(h).padStart(2, '0')}:${mm}`, suffix: '' }
  const h12 = h % 12 === 0 ? 12 : h % 12
  return { text: `${h12}:${mm}`, suffix: h < 12 ? ' AM' : ' PM' }
}

/**
 * Round time window in Eastern time, e.g. "7:00-7:05 PM ET" (English) or "19:00-19:05 ET" (Spanish /
 * Portuguese, 24-hour). The window is [end - 5 min, end], matching how the match_id is derived.
 */
export function formatRoundWindowEt(endMs: number, lang: 'en' | 'es' | 'pt'): string {
  const use24h = lang !== 'en'
  const a = clock(endMs - ROUND_MS, use24h)
  const b = clock(endMs, use24h)
  // English: "11:55 PM-12:00 AM ET" needs both suffixes; otherwise share the trailing one.
  if (!use24h && a.suffix !== b.suffix) return `${a.text}${a.suffix}-${b.text}${b.suffix} ET`
  return `${a.text}-${b.text}${b.suffix} ET`
}

// ── Board rows ──

export type LatestRowKind = 'header' | 'place' | 'blank' | 'empty'

export interface LatestRow {
  kind: LatestRowKind
  /** Left column ("1.", "1.", "3.") — the shared competition place. */
  rank: string
  /** Main text: "RONDA 20261203-00-01", a player name, or the empty-state message. */
  name: string
  /** Right column: ET time window on the header row, "123s" on place rows. */
  value: string
  /** Place for colouring (0 for non-place rows). */
  place: number
}

export const LATEST_LINES_PER_ROUND = 4
export const LATEST_ROWS_PER_PAGE = ROUNDS_PER_PAGE * LATEST_LINES_PER_ROUND
const BOARD_NAME_MAX = 18

export function boardName(name: string, suffix = ''): string {
  const room = BOARD_NAME_MAX - suffix.length
  const base = name.length > room ? name.slice(0, room - 2) + '..' : name
  return base + suffix
}

export function latestPageCount(entries: readonly RoundHistoryEntry[]): number {
  return Math.max(1, Math.ceil(entries.length / ROUNDS_PER_PAGE))
}

export interface LatestLabels {
  round: string
  empty: string
  lang: 'en' | 'es' | 'pt'
}

/** The 12 text rows (3 rounds × header + 3 places) for one page of the Latest tab. */
export function buildLatestRows(
  entries: readonly RoundHistoryEntry[],
  page: number,
  labels: LatestLabels
): LatestRow[] {
  const blank: LatestRow = { kind: 'blank', rank: '', name: '', value: '', place: 0 }
  if (entries.length === 0) {
    return [
      { kind: 'empty', rank: '', name: labels.empty, value: '', place: 0 },
      ...Array.from({ length: LATEST_ROWS_PER_PAGE - 1 }, () => blank),
    ]
  }
  const pageIndex = Math.min(Math.max(0, Math.floor(page)), latestPageCount(entries) - 1)
  const slice = entries.slice(pageIndex * ROUNDS_PER_PAGE, (pageIndex + 1) * ROUNDS_PER_PAGE)
  const rows: LatestRow[] = []
  for (let r = 0; r < ROUNDS_PER_PAGE; r++) {
    const e = slice[r]
    if (!e) {
      for (let i = 0; i < LATEST_LINES_PER_ROUND; i++) rows.push(blank)
      continue
    }
    rows.push({
      kind: 'header',
      rank: '',
      name: `${labels.round} ${e.id}`,
      value: formatRoundWindowEt(e.end, labels.lang),
      place: 0,
    })
    for (let i = 0; i < 3; i++) {
      const pl = e.p[i]
      if (!pl) { rows.push(blank); continue }
      // Ties beyond the 3 lines the board has: say how many more share the podium on the last line.
      const more = i === 2 && e.x && e.x > 0 ? ` +${e.x}` : ''
      rows.push({
        kind: 'place',
        rank: `${pl[2]}.`,
        name: boardName(pl[0], more),
        value: `${pl[1]}s`,
        place: pl[2],
      })
    }
  }
  return rows
}
