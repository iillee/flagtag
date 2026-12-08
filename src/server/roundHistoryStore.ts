/**
 * roundHistoryStore.ts — Server-side ring buffer of the last podiums for the "Latest" leaderboard tab.
 *
 * - Persisted in Storage under 'recentRounds' so it survives restarts.
 * - Synced to clients through RoundHistoryState (one small JSON string, newest round first).
 * - Pure ring-buffer / dedupe rules live in shared/roundHistory.ts (unit-tested).
 *
 * Safety (mirrors the daily leaderboard): a failed or corrupt Storage read never gets overwritten
 * with a false-empty list. Until a strict read succeeds, new rounds still show on the board
 * (in memory) but are NOT persisted; the next round-end retries the load and merges them in.
 */
import { engine, type Entity } from '@dcl/sdk/ecs'
import { syncEntity } from '@dcl/sdk/network'
import { RoundHistoryState, SyncIds } from '../shared/components'
import {
  ROUND_HISTORY_MAX,
  mergeRoundHistory,
  parseRoundHistoryStrict,
  serializeRoundHistory,
  type RoundHistoryEntry,
} from '../shared/roundHistory'
import { storageGet, storageSet } from './safeStorage'
import { AsyncSerialQueue } from './asyncSerialQueue'

const STORAGE_KEY = 'recentRounds'

let entity: Entity | null = null
let history: RoundHistoryEntry[] = []
let loaded = false
const queue = new AsyncSerialQueue()

function publish(): void {
  if (entity === null) return
  RoundHistoryState.getMutable(entity).json = serializeRoundHistory(history)
}

/** Strict read. Returns true when `history` now reflects Storage (or Storage has nothing yet). */
async function loadFromStorage(): Promise<boolean> {
  try {
    const raw = await storageGet<string>(STORAGE_KEY)
    const stored = parseRoundHistoryStrict(raw)
    if (stored === null) {
      console.error('[Server] ⚠️ Recent rounds in Storage are not a valid list — showing in-memory rounds only and refusing to overwrite them')
      return false
    }
    // Merge anything recorded in memory while Storage was unreachable.
    let merged = stored
    for (const e of [...history].reverse()) merged = mergeRoundHistory(merged, e, ROUND_HISTORY_MAX)
    history = merged
    loaded = true
    return true
  } catch (err) {
    console.error('[Server] ❌ Failed to load recent rounds (after retries):', err)
    return false
  }
}

/** Create + sync the history entity and seed it from Storage. Never throws (must not abort boot). */
export async function initRoundHistory(): Promise<void> {
  try {
    entity = engine.addEntity()
    RoundHistoryState.create(entity, { json: '[]' })
    syncEntity(entity, [RoundHistoryState.componentId], SyncIds.ROUND_HISTORY)
    await queue.run(async () => {
      await loadFromStorage()
      publish()
    })
    console.log('[Server] Recent rounds ready:', history.length, 'round(s)')
  } catch (err) {
    console.error('[Server] ❌ Recent rounds init failed — Latest tab will start empty:', err)
  }
}

/** Add one finished round (newest first, deduped by match_id, capped) and persist it. */
export function recordRoundHistory(entry: RoundHistoryEntry): Promise<void> {
  return queue.run(async () => {
    if (!loaded) await loadFromStorage()
    history = mergeRoundHistory(history, entry, ROUND_HISTORY_MAX)
    publish()
    if (!loaded) {
      console.error('[Server] ⚠️ Recent rounds not persisted this round (Storage unavailable); kept in memory')
      return
    }
    await storageSet(STORAGE_KEY, serializeRoundHistory(history))
  })
}
