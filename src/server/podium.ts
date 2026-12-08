/**
 * podium.ts — Pure round-end placement logic (no SDK imports, unit-tested).
 *
 * ONE ranking is shared by every consumer: the podium / winnersJson sent to clients,
 * the splash ranks, coin placement bonuses, win credit on the leaderboards, the Discord
 * announcement and the PostHog events. They must never rank independently.
 *
 * RULES
 *  - Only players with seconds > 0 are ranked (holding the flag is what scores).
 *  - Ranking is by WHOLE seconds (floor) — the number every player sees on the scoreboard and
 *    in PostHog. Players with the same whole seconds are tied and SHARE a place.
 *  - Competition ranking: after a tie the next place is skipped (1, 1, 3 — never 1, 1, 2).
 *  - Podium = every player whose place is 1, 2 or 3. If several players share a podium place
 *    the podium can hold more than three people (e.g. 4 players tied for 1st are all 1st).
 *    Coins, leaderboard credit, Discord and PostHog include ALL of them.
 *  - The physical stage / splash only has STAGE_SLOTS (3) spots: the first three finishers in
 *    stable order (place, then raw seconds desc, then wallet) appear there, each carrying
 *    their true `place`. Extra tied finishers still get their place everywhere else.
 */

import { ROUND_HISTORY_NAME_MAX, type RoundHistoryEntry } from '../shared/roundHistory'

export const PODIUM_PLACES = 3
export const STAGE_SLOTS = 3

export interface ScoreInput {
  userId: string
  seconds: number
}

export interface RankedScore {
  /** Lower-cased wallet address. */
  userId: string
  /** Raw (fractional) seconds held. */
  seconds: number
  /** Whole seconds — what is displayed and what the ranking is based on. */
  wholeSeconds: number
  /** Competition rank: 1, 1, 3 … */
  place: number
  /** How many players share this place (1 = not tied). */
  tiedCount: number
}

/** Rank every scorer. Input order does not matter; output is sorted best-first and deterministic. */
export function rankRoundScores(scores: Iterable<ScoreInput>): RankedScore[] {
  // One entry per wallet (max score), mirroring the round-end aggregation.
  const best = new Map<string, number>()
  for (const s of scores) {
    if (!s || typeof s.userId !== 'string' || s.userId.length === 0) continue
    if (!Number.isFinite(s.seconds) || s.seconds <= 0) continue
    const key = s.userId.toLowerCase()
    const prev = best.get(key)
    if (prev === undefined || s.seconds > prev) best.set(key, s.seconds)
  }

  const sorted = Array.from(best, ([userId, seconds]) => ({ userId, seconds, wholeSeconds: Math.floor(seconds) })).sort(
    (a, b) => b.wholeSeconds - a.wholeSeconds || b.seconds - a.seconds || (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0)
  )

  const placeByWhole = new Map<number, number>()
  const countByPlace = new Map<number, number>()
  sorted.forEach((p, index) => {
    // sorted is by whole seconds desc, so the first index seen for a value is 1 + (players strictly ahead).
    if (!placeByWhole.has(p.wholeSeconds)) placeByWhole.set(p.wholeSeconds, index + 1)
    const place = placeByWhole.get(p.wholeSeconds) as number
    countByPlace.set(place, (countByPlace.get(place) ?? 0) + 1)
  })

  return sorted.map((p) => {
    const place = placeByWhole.get(p.wholeSeconds) as number
    return { ...p, place, tiedCount: countByPlace.get(place) as number }
  })
}

/** Everyone on places 1–3 (may exceed three people when places are shared). */
export function podiumFinishers(ranked: readonly RankedScore[]): RankedScore[] {
  return ranked.filter((p) => p.place <= PODIUM_PLACES)
}

/** Players who share first place (the round's winner(s)). */
export function firstPlaceFinishers(ranked: readonly RankedScore[]): RankedScore[] {
  return ranked.filter((p) => p.place === 1)
}

/** The (up to) three people shown on the physical podium / splash. */
export function stageFinishers(ranked: readonly RankedScore[]): RankedScore[] {
  return podiumFinishers(ranked).slice(0, STAGE_SLOTS)
}

/** Placement bonus coins for a place (0 when off the podium or not ranked). */
export function placementBonusFor(place: number, bonuses: readonly number[]): number {
  if (!Number.isInteger(place) || place < 1 || place > bonuses.length) return 0
  return bonuses[place - 1]
}

export interface RoundAward {
  userId: string
  seconds: number
  /** Competition rank among scorers; 0 for players who did not score. */
  place: number
  holdTimeCoins: number
  placementBonus: number
  participation: number
  total: number
}

export interface AwardConfig {
  participationCoins: number
  placementBonus: readonly number[]
  coinsPerHoldSecond: number
}

/**
 * Coin awards for everyone who took part. Placement bonus follows the shared place, so tied
 * players get the same bonus and the player after a tie skips a bonus (1,1,3 → 5,5,1).
 */
export function computeRoundAwards(players: readonly ScoreInput[], config: AwardConfig): RoundAward[] {
  const ranked = rankRoundScores(players)
  const placeByUser = new Map(ranked.map((r) => [r.userId, r.place]))
  const seen = new Set<string>()
  const awards: RoundAward[] = []
  for (const p of players) {
    const userId = p.userId.toLowerCase()
    if (seen.has(userId)) continue
    seen.add(userId)
    const place = placeByUser.get(userId) ?? 0
    // Same as the ranking: duplicates collapse to the best score.
    const seconds = Math.max(0, ...players.filter((q) => q.userId.toLowerCase() === userId).map((q) => q.seconds))
    const holdTimeCoins = Math.floor(seconds * config.coinsPerHoldSecond)
    const placementBonus = place > 0 ? placementBonusFor(place, config.placementBonus) : 0
    awards.push({
      userId,
      seconds,
      place,
      holdTimeCoins,
      placementBonus,
      participation: config.participationCoins,
      total: config.participationCoins + holdTimeCoins + placementBonus
    })
  }
  // Best placed first (scorers by place, then everyone else) — stable and handy for logs.
  return awards.sort((a, b) => (a.place || Infinity) - (b.place || Infinity) || b.seconds - a.seconds)
}

// ── Client payload ────────────────────────────────────────────────────────────

export interface StageEntry {
  userId: string
  name: string
  seconds: number
  place: number
}

/** winnersJson / roundWinnerJson payload: stage finishers only, each with its true place. */
export function buildWinnersPayload(ranked: readonly RankedScore[], nameOf: (userId: string) => string): StageEntry[] {
  return stageFinishers(ranked).map((p) => ({
    userId: p.userId,
    name: nameOf(p.userId),
    seconds: p.wholeSeconds,
    place: p.place
  }))
}

// ── In-world "Latest rounds" history ──────────────────────────────────────────

/**
 * One entry for the Latest tab of the in-world leaderboard, from the SAME ranking as every other
 * consumer. Holds up to 3 finishers (each with its true shared place); `x` counts further podium
 * finishers that did not fit (4+ players tied). Returns null when nobody scored — such rounds are
 * not listed.
 */
export function buildRoundHistoryEntry(
  matchId: string,
  roundEndMs: number,
  ranked: readonly RankedScore[],
  nameOf: (userId: string) => string
): RoundHistoryEntry | null {
  const podium = podiumFinishers(ranked)
  if (podium.length === 0) return null
  const stage = stageFinishers(ranked)
  const entry: RoundHistoryEntry = {
    id: matchId,
    end: roundEndMs,
    p: stage.map((f) => [nameOf(f.userId).slice(0, ROUND_HISTORY_NAME_MAX), f.wholeSeconds, f.place])
  }
  if (podium.length > stage.length) entry.x = podium.length - stage.length
  return entry
}

// ── PostHog payloads ──────────────────────────────────────────────────────────

export interface PlacementEvent {
  distinctId: string
  properties: Record<string, unknown>
}

export interface RoundAnalyticsInput {
  matchId: string
  roundEndUtc: string
  ranked: readonly RankedScore[]
  nameOf: (userId: string) => string
  /** Everyone who took part (scorers + players who joined but never held the flag), if known. */
  participantCount?: number
}

const PLACE_KEYS = ['first', 'second', 'third'] as const
const PLACE_LABELS = ['1st', '2nd', '3rd'] as const

/**
 * Flat placement properties for the round_ended event. For each of first/second/third:
 *   <place>_name, <place>_wallet, <place>_seconds, <place>_tied, <place>_count
 * Tied players are joined with " + " (names and wallets in the same order); `_seconds` is the
 * shared whole-second value; a place nobody finished in (no 2nd after a tie for 1st, or too few
 * players) is null. `scorer_count` = ranked players, `participant_count` = everyone who took part.
 */
export function buildRoundPlacementProps(input: RoundAnalyticsInput): Record<string, unknown> {
  const { ranked, nameOf } = input
  const props: Record<string, unknown> = {}
  PLACE_KEYS.forEach((key, i) => {
    const at = ranked.filter((p) => p.place === i + 1)
    props[`${key}_name`] = at.length > 0 ? at.map((p) => nameOf(p.userId)).join(' + ') : null
    props[`${key}_wallet`] = at.length > 0 ? at.map((p) => p.userId).join(' + ') : null
    props[`${key}_seconds`] = at.length > 0 ? at[0].wholeSeconds : null
    props[`${key}_tied`] = at.length > 1
    props[`${key}_count`] = at.length
  })
  props.scorer_count = ranked.length
  if (typeof input.participantCount === 'number') props.participant_count = input.participantCount
  props.any_tie = ranked.some((p) => p.place <= PODIUM_PLACES && p.tiedCount > 1)
  return props
}

/** One round_placement event per podium finisher (distinct_id = wallet). */
export function buildPlacementEvents(input: RoundAnalyticsInput): PlacementEvent[] {
  const { ranked, nameOf, matchId, roundEndUtc } = input
  return podiumFinishers(ranked).map((p) => ({
    distinctId: p.userId,
    properties: {
      match_id: matchId,
      round_end_utc: roundEndUtc,
      placement: p.place,
      placement_label: PLACE_LABELS[p.place - 1],
      display_name: nameOf(p.userId),
      wallet: p.userId,
      seconds: p.wholeSeconds,
      tied: p.tiedCount > 1,
      tied_count: p.tiedCount,
      scorer_count: ranked.length
    }
  }))
}

/** Legacy `top_players` shape ({name, seconds}) plus wallet and place; every podium finisher. */
export function buildTopPlayersProp(ranked: readonly RankedScore[], nameOf: (userId: string) => string) {
  return podiumFinishers(ranked).map((p) => ({
    name: nameOf(p.userId),
    seconds: p.wholeSeconds,
    place: p.place,
    wallet: p.userId
  }))
}

// ── Discord ───────────────────────────────────────────────────────────────────

/** Discord announcement text for the round's winner(s). Null when nobody scored. */
export function buildDiscordWinnerMessage(
  matchId: string,
  ranked: readonly RankedScore[],
  nameOf: (userId: string) => string
): string | null {
  const winners = firstPlaceFinishers(ranked)
  if (winners.length === 0) return null
  const label = winners.length > 1 ? '🏆 Tie between' : '🏆 Winner:'
  return `\`[${matchId}]\` ${label} ${winners.map((w) => `**${nameOf(w.userId)}** (${w.userId})`).join(' & ')}`
}
