/**
 * Boombox state — tape definitions, equipped tape tracking, and music toggle.
 * Owned tapes come from playerUpgradeState; this file manages playback state.
 * 
 * toggleMusic() is the single source of truth for mute/unmute — called from
 * boomboxSystem (click), uiSystems (key), and StatsRow (UI click).
 */
import { AudioSource } from '@dcl/sdk/ecs'
import { MUSIC_STORE, type MusicStoreItem } from '../../shared/upgrades'
import { DEFAULT_MUSIC_TAPE_ID, DEFAULT_MUSIC_SRC } from '../../shared/music'
import { getLocalUpgrades } from '../../gameState/playerUpgradeState'
import { musicEntity, muteMusicImmediate, unmuteMusicFade, setGameMusicBusHooks } from '../../systems/musicSetup'
import { saveMusicMuted } from '../../shared/musicPreference'

export type { MusicStoreItem as TapeItem }

// ── Tape queries ──

/** Get the list of tapes the player owns (from upgrade data) */
export function getOwnedTapes(): MusicStoreItem[] {
  const owned = getLocalUpgrades().tapes
  return MUSIC_STORE.filter(t => owned.includes(t.id))
}

/** Get all available tapes (for store display) */
export function getAllTapes(): MusicStoreItem[] {
  return MUSIC_STORE
}

// ── Equipped state ──

let equippedTapeId: string | null = DEFAULT_MUSIC_TAPE_ID
let lastTapeId: string = DEFAULT_MUSIC_TAPE_ID

export function getEquippedTape(): string | null {
  return equippedTapeId
}

export function setEquippedTape(id: string | null): void {
  if (id !== null) lastTapeId = id
  equippedTapeId = id
}

/**
 * Reset the pause-position tracker to 0. Call when swapping to a different tape
 * (fresh track → fresh position). Toggle pause/resume within the SAME tape does
 * NOT reset — that's the whole point of the tracker.
 */
export function resetMusicPosition(): void {
  pausedPositionSec = 0
  playStartMs = Date.now()
}

export function getLastTapeId(): string {
  return lastTapeId
}

// ── Toggle (single source of truth for pause/resume) ──

// Playback position tracking. AudioSource.currentTime is WRITE-ONLY from the
// scene's side — the DCL client uses it as a seek target but never syncs the
// true playback cursor back into the CRDT. Reading `audio.currentTime` always
// returns whatever we last wrote (default 0), so the previous attempt to
// read-and-restore always resumed at 0 (restart, same symptom as before).
//
// Instead we track the position ourselves in wall-clock time:
//   - playStartMs = Date.now() when the CURRENT playing period started
//   - pausedPositionSec = cumulative seconds played before this current period
// The whole scheme runs only inside toggleMusic() — zero per-frame cost, zero
// added CRDT/network traffic.
let playStartMs: number = Date.now()
let pausedPositionSec: number = 0


export function captureMusicPosition(): void {
  if (equippedTapeId !== null) {
    pausedPositionSec += (Date.now() - playStartMs) / 1000
  }
}

export function beginMusicResumeClock(): void {
  playStartMs = Date.now()
}

export function getMusicResumePosition(): number {
  return pausedPositionSec
}

/** Toggle music pause/resume. Call from boombox click, key press, or UI button. */
export function toggleMusic(): void {
  if (equippedTapeId !== null) {
    // Mute immediately — no fade. Snapshot the game-tape position first.
    captureMusicPosition()
    setEquippedTape(null)
    saveMusicMuted(true)
    try { muteMusicImmediate() } catch (e) { console.error('[Music] Failed to mute:', e) }
  } else {
    // Unmute — fade the help or game bus in from 0 over a couple of seconds.
    const tape = MUSIC_STORE.find(t => t.id === lastTapeId)
    if (tape) {
      setEquippedTape(tape.id)
      saveMusicMuted(false)
      try {
        const audio = AudioSource.getMutable(musicEntity) as {
          volume: number; playing: boolean; currentTime?: number
        }
        // Seek BEFORE playing so the game tape resumes where it left off.
        audio.currentTime = pausedPositionSec
        beginMusicResumeClock()
        unmuteMusicFade()
      } catch (e) { console.error('[Music] Failed to unmute:', e) }
    }
  }
}

// One looping default track: Sprite Sprint ('w'). Day/night no longer switches
// music. Players can still equip other tapes from the chest; that choice sticks
// until they pick another or mute.
/**
 * Call once before setupMusic(). Sets Sprite Sprint as the ready tape and
 * returns its clip URL. If startMuted, the HUD/boombox show muted and the
 * first unmute plays Sprite Sprint from the start.
 */
export function initMusic(startMuted: boolean): string {
  const tape = MUSIC_STORE.find(t => t.id === DEFAULT_MUSIC_TAPE_ID)
  setEquippedTape(DEFAULT_MUSIC_TAPE_ID)
  if (startMuted) setEquippedTape(null)
  resetMusicPosition()
  setGameMusicBusHooks({
    onPause: () => { captureMusicPosition() },
    onResume: () => {
      try {
        const audio = AudioSource.getMutable(musicEntity) as { currentTime?: number }
        audio.currentTime = getMusicResumePosition()
        beginMusicResumeClock()
      } catch (e) { console.error('[Music] Failed to resume seek:', e) }
    }
  })
  return tape ? tape.audioSrc : DEFAULT_MUSIC_SRC
}
