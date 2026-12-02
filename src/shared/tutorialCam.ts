/**
 * Pure logic for the tutorial flag-cam (no SDK imports, unit-tested).
 *
 * While the tutorial carousel is open the camera glides from the player's view to the flag
 * (or its carrier), stays there on the same slow wall-avoiding orbit as the idle flag-follow
 * (systems/idleFollowSystem.ts), and glides back to the player only when the tutorial closes.
 *
 * The camera state is DERIVED from the overlay state every frame, so it can't get stuck if the
 * overlay flag changes by some other path. On top of that: a blocking system, a stolen camera or
 * the max duration all end it, and the system only ever releases a camera that is ours.
 * WASD steers the orbit (like spectator) and does not close help; a short click on the scene
 * (not a drag, not a tutorial or HUD button) closes it.
 *
 *   off --start--> in (glide to flag) --> hold (orbit) --overlay closed--> out (glide back) --> off
 *                    any phase: moved / blocked / stolen / max time ends it
 */
import type { V3 } from './flagFollowCam'

export interface CamPose {
  cam: V3
  look: V3
}

export const TUTORIAL_CAM = {
  /** Glide from the player's view to the flag orbit. */
  glideInSec: 1.8,
  /** Glide from the flag back to the player's view once the tutorial is finished. */
  glideOutSec: 0.8,
  /** Hard cap: after this the camera returns even if the overlay flag is still set. */
  maxSec: 180,
  /** Ignore movement this long after start, and re-baseline the player position meanwhile. */
  inputGraceSec: 0.75,
  /** Horizontal metres the player may drift from the baseline before it counts as moving. */
  moveDistM: 1.0
} as const

export type TutorialCamPhase = 'off' | 'in' | 'hold' | 'out'

export interface TutorialCamState {
  phase: TutorialCamPhase
  /** Seconds in the current phase. */
  phaseSec: number
  /** Seconds since the camera started. */
  totalSec: number
  /**
   * True from the moment this overlay-open could not (or should no longer) start/run the camera
   * until the overlay closes: stops a second start while the same tutorial is still open.
   */
  latched: boolean
}

export function createTutorialCamState(): TutorialCamState {
  return { phase: 'off', phaseSec: 0, totalSec: 0, latched: false }
}

export interface TutorialCamTick {
  dt: number
  /** The tutorial carousel is open. */
  overlayVisible: boolean
  /** Spectator, cinematic, death, interior ... owns the view. */
  blocked: boolean
  /** A flag/carrier position is known (the local player may be the carrier). */
  hasFlag: boolean
  /** MainCamera no longer points at our virtual camera (only meaningful while active). */
  stolen: boolean
}

export type TutorialCamEvent =
  | 'none'
  | 'start'        // begin gliding to the flag
  | 'restart'      // overlay reopened during the glide back: glide to the flag again
  | 'out'          // overlay closed (or max time): glide back to the player
  | 'end-done'     // glide back finished
  | 'end-block'    // a blocking system took over: release (if ours)
  | 'end-stolen'   // someone else owns the camera: don't touch it

function endActive(s: TutorialCamState, overlayVisible: boolean): void {
  s.phase = 'off'
  s.phaseSec = 0
  s.totalSec = 0
  // Don't restart for the tutorial that is still open (the player moved / something took over).
  s.latched = overlayVisible
}

export function tickTutorialCam(s: TutorialCamState, t: TutorialCamTick): TutorialCamEvent {
  const dt = t.dt > 0 ? t.dt : 0
  if (!t.overlayVisible) s.latched = false

  if (s.phase === 'off') {
    if (!t.overlayVisible || s.latched) return 'none'
    if (t.blocked) {
      // Something else owns the view (spectator, cinematic, death, interior).
      // Don't steal it for this open; a later close + reopen can start the cam.
      s.latched = true
      return 'none'
    }
    if (!t.hasFlag) {
      // Flag (or the player pose we glide from) is not ready yet: keep the
      // tutorial UI up and start the camera as soon as the target resolves.
      return 'none'
    }
    s.phase = 'in'
    s.phaseSec = 0
    s.totalSec = 0
    return 'start'
  }

  s.phaseSec += dt
  s.totalSec += dt

  if (t.stolen) {
    endActive(s, t.overlayVisible)
    return 'end-stolen'
  }
  if (t.blocked) {
    endActive(s, t.overlayVisible)
    return 'end-block'
  }

  if (s.phase === 'out') {
    if (t.overlayVisible && !s.latched) {
      s.phase = 'in'
      s.phaseSec = 0
      return 'restart'
    }
    if (s.phaseSec >= TUTORIAL_CAM.glideOutSec) {
      endActive(s, t.overlayVisible)
      return 'end-done'
    }
    return 'none'
  }

  // 'in' or 'hold'
  if (!t.overlayVisible) {
    s.phase = 'out'
    s.phaseSec = 0
    return 'out'
  }
  if (s.totalSec >= TUTORIAL_CAM.maxSec) {
    s.latched = true
    s.phase = 'out'
    s.phaseSec = 0
    return 'out'
  }
  if (s.phase === 'in' && s.phaseSec >= TUTORIAL_CAM.glideInSec) {
    s.phase = 'hold'
    s.phaseSec = 0
  }
  return 'none'
}

export function isTutorialCamActive(s: TutorialCamState): boolean {
  return s.phase !== 'off'
}

export function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

export function lerpV3(a: V3, b: V3, t: number): V3 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
}

export function blendPose(a: CamPose, b: CamPose, t: number): CamPose {
  return { cam: lerpV3(a.cam, b.cam, t), look: lerpV3(a.look, b.look, t) }
}

/** Glide progress (0..1, eased) for the 'in' / 'out' phases; 1 for 'hold', 0 for 'off'. */
export function glideProgress(s: Pick<TutorialCamState, 'phase' | 'phaseSec'>): number {
  if (s.phase === 'in') return smoothstep(s.phaseSec / TUTORIAL_CAM.glideInSec)
  if (s.phase === 'out') return smoothstep(s.phaseSec / TUTORIAL_CAM.glideOutSec)
  return s.phase === 'hold' ? 1 : 0
}

/** Horizontal distance (ignores height) between two points. */
export function horizontalDistance(a: V3, b: V3): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}
