import { engine, AudioSource, Transform } from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'
import { DEFAULT_MUSIC_SRC, HELP_MUSIC_SRC, MUSIC_FADE_SEC, MUSIC_VOLUME } from '../shared/music'
import { approachVolume, mutedVolume, pianoBusWanted } from '../shared/musicFade'
import { registerSystem } from './systemManager'

/**
 * Background music entities. The game tape stays on engine.PlayerEntity (the
 * existing pattern: `global: true` still attenuates by distance, and a child
 * entity once failed to stop when playing was set false). The help-mode piano
 * lives on a sibling entity whose transform is copied onto the player each
 * frame, so mute can still cut both buses immediately by volume and playing.
 *
 * Exported so boombox / UI can toggle mute and seek the game tape.
 */
export const musicEntity = engine.PlayerEntity
export const helpMusicEntity = engine.addEntity()

let muted = false
let helpActive = false
let idleActive = false
let gameVol = 0
let helpVol = 0
let gameTarget = 0
let helpTarget = 0
let fadeSystemRegistered = false
let helpTransformReady = false
let gameWasAudible = false

type GameMusicBusHooks = { onPause: () => void, onResume: () => void }
let gameBusHooks: GameMusicBusHooks | null = null

/** Let boomboxState snapshot / seek the game tape when this bus pauses or resumes. */
export function setGameMusicBusHooks(hooks: GameMusicBusHooks): void {
  gameBusHooks = hooks
}

function audioOf(entity: typeof musicEntity) {
  return AudioSource.getMutable(entity) as {
    volume: number
    playing: boolean
    currentTime?: number
    audioClipUrl?: string
  }
}

function tryAudio(entity: typeof musicEntity) {
  try {
    return audioOf(entity)
  } catch {
    return null
  }
}

function applyVolume(entity: typeof musicEntity, volume: number, playing: boolean): void {
  const audio = tryAudio(entity)
  if (!audio) return
  audio.volume = volume
  audio.playing = playing
}

function followPlayer(): void {
  try {
    const src = Transform.getOrNull(engine.PlayerEntity)
    if (!src) return
    if (!helpTransformReady) {
      Transform.createOrReplace(helpMusicEntity, {
        position: Vector3.create(src.position.x, src.position.y, src.position.z)
      })
      helpTransformReady = true
      return
    }
    const dst = Transform.getMutable(helpMusicEntity)
    dst.position.x = src.position.x
    dst.position.y = src.position.y
    dst.position.z = src.position.z
  } catch {
    // Player transform may be missing on the first tick.
  }
}

function retargetBuses(): void {
  if (muted) {
    gameTarget = 0
    helpTarget = 0
    return
  }
  if (pianoBusWanted(helpActive, idleActive)) {
    helpTarget = MUSIC_VOLUME
    gameTarget = 0
  } else {
    gameTarget = MUSIC_VOLUME
    helpTarget = 0
  }
}

function tickFade(dt: number): void {
  followPlayer()
  if (muted) {
    gameVol = mutedVolume()
    helpVol = mutedVolume()
    applyVolume(musicEntity, 0, false)
    applyVolume(helpMusicEntity, 0, false)
    return
  }
  gameVol = approachVolume(gameVol, gameTarget, dt, MUSIC_FADE_SEC, MUSIC_VOLUME)
  helpVol = approachVolume(helpVol, helpTarget, dt, MUSIC_FADE_SEC, MUSIC_VOLUME)
  const gameAudible = gameVol > 0 || gameTarget > 0
  if (gameWasAudible && !gameAudible) {
    try { gameBusHooks?.onPause() } catch (e) { console.error('[Music] pause hook:', e) }
  }
  if (!gameWasAudible && gameAudible) {
    try { gameBusHooks?.onResume() } catch (e) { console.error('[Music] resume hook:', e) }
  }
  gameWasAudible = gameAudible
  applyVolume(musicEntity, gameVol, gameAudible)
  applyVolume(helpMusicEntity, helpVol, helpVol > 0 || helpTarget > 0)
}

/** Cut both buses immediately. Used by the mute button / key. */
export function muteMusicImmediate(): void {
  muted = true
  gameVol = 0
  helpVol = 0
  gameTarget = 0
  helpTarget = 0
  gameWasAudible = false
  applyVolume(musicEntity, 0, false)
  applyVolume(helpMusicEntity, 0, false)
}

/** Start a 2–3 s fade-in of the bus that matches the current help/game context. */
export function unmuteMusicFade(): void {
  muted = false
  gameVol = 0
  helpVol = 0
  retargetBuses()
  applyVolume(musicEntity, 0, gameTarget > 0)
  applyVolume(helpMusicEntity, 0, helpTarget > 0)
}

function applyBusTargets(): void {
  if (muted) {
    muteMusicImmediate()
    return
  }
  retargetBuses()
  // Kick the incoming bus so it can fade up from 0 if it was stopped.
  // Already-playing buses are left alone so help ↔ idle handoff does not restart the piano.
  if (helpTarget > 0) {
    const help = tryAudio(helpMusicEntity)
    if (help && !help.playing) {
      help.volume = helpVol
      help.playing = true
    }
  }
  if (gameTarget > 0) {
    const game = tryAudio(musicEntity)
    if (game && !game.playing) {
      game.volume = gameVol
      game.playing = true
    }
  }
}

/** While help is open, fade to the piano; when it closes, fade back to game music unless idle still wants the piano. */
export function setHelpMusicActive(active: boolean): void {
  helpActive = !!active
  applyBusTargets()
}

/** While idle spectator is on, play the same piano as help, with the same 2–3 s crossfade. */
export function setIdleMusicActive(active: boolean): void {
  idleActive = !!active
  applyBusTargets()
}

export function isMusicPlaybackMuted(): boolean {
  return muted
}

/**
 * @param startMuted When true both buses stay silent (volume 0, not playing).
 *   The caller must also clear the equipped tape (boomboxState) so the HUD matches.
 */
export function setupMusic(startMuted = false, clipUrl = DEFAULT_MUSIC_SRC) {
  muted = !!startMuted
  helpActive = false
  idleActive = false
  gameVol = 0
  helpVol = 0
  gameTarget = 0
  helpTarget = 0

  AudioSource.createOrReplace(musicEntity, {
    audioClipUrl: clipUrl,
    playing: false,
    loop: true,
    volume: 0,
    global: true
  })

  Transform.createOrReplace(helpMusicEntity, { position: Vector3.create(0, 0, 0) })
  helpTransformReady = true
  AudioSource.createOrReplace(helpMusicEntity, {
    audioClipUrl: HELP_MUSIC_SRC,
    playing: false,
    loop: true,
    volume: 0,
    global: true
  })

  if (!fadeSystemRegistered) {
    registerSystem(tickFade)
    fadeSystemRegistered = true
  }
}
