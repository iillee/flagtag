/**
 * Persist the player's music mute preference. Defaults to unmuted when no
 * value has been saved yet. localStorage may be missing in some clients, in
 * which case the preference is session-only.
 */
export const MUSIC_MUTED_STORAGE_KEY = 'flagtag.musicMuted'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function defaultStorage(): StorageLike | undefined {
  try {
    const g = globalThis as unknown as { localStorage?: StorageLike }
    if (g.localStorage) return g.localStorage
  } catch {
    // Some scene runtimes throw on localStorage access.
  }
  return undefined
}

/** True only when a saved preference explicitly says muted. Missing or invalid values are unmuted. */
export function loadMusicMuted(storage?: StorageLike): boolean {
  try {
    const s = storage ?? defaultStorage()
    if (!s) return false
    const v = s.getItem(MUSIC_MUTED_STORAGE_KEY)
    if (v === '1' || v === 'true') return true
    return false
  } catch {
    return false
  }
}

export function saveMusicMuted(muted: boolean, storage?: StorageLike): void {
  try {
    const s = storage ?? defaultStorage()
    if (!s) return
    s.setItem(MUSIC_MUTED_STORAGE_KEY, muted ? '1' : '0')
  } catch {
    // Ignore quota / access errors; the in-session mute still applies.
  }
}
