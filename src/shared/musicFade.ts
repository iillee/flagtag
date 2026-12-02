import { MUSIC_FADE_SEC, MUSIC_VOLUME } from './music'

/**
 * Move `current` toward `target` at a constant rate so a full 0 → MUSIC_VOLUME
 * (or the reverse) takes `fadeSec` seconds. Clamps to the target.
 */
export function approachVolume(
  current: number,
  target: number,
  dt: number,
  fadeSec: number = MUSIC_FADE_SEC,
  peak: number = MUSIC_VOLUME
): number {
  if (!(dt > 0) || current === target) return target
  const duration = fadeSec > 0 ? fadeSec : 0
  if (duration === 0 || !(peak > 0)) return target
  const step = (peak / duration) * dt
  if (current < target) return Math.min(target, current + step)
  return Math.max(target, current - step)
}

/** Immediate silence — mute does not fade. */
export function mutedVolume(): number {
  return 0
}

/** Piano bus is on while help OR idle spectator is active. Mute is handled separately. */
export function pianoBusWanted(helpActive: boolean, idleActive: boolean): boolean {
  return !!helpActive || !!idleActive
}
