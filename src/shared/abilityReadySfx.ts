/**
 * Pure rising-edge helper for the E/F "ability ready" one-shot.
 * Plays when either ability transitions from not-ready to ready.
 * If both become ready in the same sample, this is still a single true.
 * The first sample of a session is handled by the caller (prime, do not play).
 */
export const ABILITY_READY_SOUND_SRC = 'assets/sounds/ability-ready.wav'

export function abilityReadySfxEdge(
  prevE: boolean,
  prevF: boolean,
  nowE: boolean,
  nowF: boolean
): boolean {
  return (!prevE && nowE) || (!prevF && nowF)
}
