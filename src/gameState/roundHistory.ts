import { engine } from '@dcl/sdk/ecs'
import { RoundHistoryState } from '../shared/components'
import { parseRoundHistory, type RoundHistoryEntry } from '../shared/roundHistory'

let _cache: { json: string; result: RoundHistoryEntry[] } = { json: '', result: [] }

/** Recent rounds (newest first) from the synced RoundHistoryState; parsed only when the JSON changes. */
export function getRecentRounds(): RoundHistoryEntry[] {
  for (const [, state] of engine.getEntitiesWith(RoundHistoryState)) {
    if (state.json === _cache.json) return _cache.result
    _cache = { json: state.json, result: parseRoundHistory(state.json) }
    return _cache.result
  }
  return []
}
