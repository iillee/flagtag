/**
 * Pure click-and-drag orbit math for the tutorial flag-cam (no SDK imports).
 *
 * Horizontal drag changes yaw around the flag. Vertical drag changes camera height,
 * clamped. Auto-orbit pauses while dragging and for a short moment after release,
 * then resumes from the angle the player left it at.
 */
import { FLAG_FOLLOW } from './flagFollowCam'

export const TUTORIAL_ORBIT_DRAG = {
  /**
   * Full-width horizontal drag, in revolutions. 1 = 360 degrees.
   * Independent of resolution. Raised so a swipe across the screen is about one full turn.
   */
  yawTurnsPerWidth: 1,
  /**
   * How many times a full-height vertical drag covers the legal height range (minHeight–maxHeight).
   * 2.75 means a modest drag of about 36% of the screen covers the whole 8–55 m band.
   * Screen-up (negative dy if y grows downward) raises the camera.
   */
  heightRangePerHeight: 2.75,
  minHeight: 8,
  maxHeight: 55,
  /** Pixels of movement before a press counts as a drag, so a click does not nudge the camera. */
  slopPx: 6,
  /** Seconds after release before the slow auto-orbit resumes. */
  resumeSec: 0.55,
  /**
   * A press released under slopPx, and held no longer than this, counts as a
   * click-to-exit (idle spectator only). Help does not close on a short click.
   */
  clickMaxSec: 0.45,
  /**
   * VirtualCamera transition time (seconds) while the pointer is dragging, so the
   * view tracks the pointer tightly. Auto-orbit and wall avoidance keep
   * IDLE_ORBIT.camTransitionSpeed.
   */
  dragTransitionSec: 0.06
} as const

export interface TutorialOrbitDragState {
  /** Pointer was pressed on the drag layer (not a tutorial button). */
  held: boolean
  /** Held and past the slop, so deltas are applied. */
  dragging: boolean
  lastX: number
  lastY: number
  /** Pixel distance traveled while held, for the slop check. */
  traveled: number
  /** True once we have a real pointer sample, so coordinate fallback is not a jump from (0,0). */
  sampled: boolean
  /** Seconds since the last applied drag (or since release). */
  idleSec: number
  /** Orbit height in metres (added to the look point, then wall-avoidance may still raise). */
  height: number
  /** Seconds the current press has been held (for the short-click check). */
  holdSec: number
  /** Latched until consumed: the last release was a short click, not a drag. */
  releasedAsClick: boolean
}

export function createTutorialOrbitDragState(height: number = FLAG_FOLLOW.defaultHeight): TutorialOrbitDragState {
  return {
    held: false,
    dragging: false,
    lastX: 0,
    lastY: 0,
    traveled: 0,
    sampled: false,
    idleSec: TUTORIAL_ORBIT_DRAG.resumeSec,
    height: clampOrbitHeight(height),
    holdSec: 0,
    releasedAsClick: false
  }
}

export function clampOrbitHeight(height: number): number {
  const { minHeight, maxHeight } = TUTORIAL_ORBIT_DRAG
  if (!Number.isFinite(height)) return FLAG_FOLLOW.defaultHeight
  return Math.max(minHeight, Math.min(maxHeight, height))
}

export function wrapAngle(angle: number): number {
  const TWO_PI = Math.PI * 2
  if (!Number.isFinite(angle)) return 0
  const a = angle % TWO_PI
  return a < 0 ? a + TWO_PI : a
}

/** True when the slow auto-orbit should advance (not dragging, and the post-release pause is over). */
export function shouldAutoOrbit(s: TutorialOrbitDragState): boolean {
  return !s.held && !s.dragging && s.idleSec >= TUTORIAL_ORBIT_DRAG.resumeSec
}

export function beginOrbitDrag(s: TutorialOrbitDragState, x: number, y: number): void {
  s.held = true
  s.dragging = false
  s.lastX = x
  s.lastY = y
  s.traveled = 0
  s.sampled = Number.isFinite(x) && Number.isFinite(y) && (x !== 0 || y !== 0)
  s.idleSec = 0
  s.holdSec = 0
  s.releasedAsClick = false
}

/** True when a held press should count as a click-to-exit (not a drag). */
export function isClickRelease(s: TutorialOrbitDragState): boolean {
  return s.held && !s.dragging && s.holdSec <= TUTORIAL_ORBIT_DRAG.clickMaxSec
}

/**
 * End a press. Returns true when it was a short click (never passed slop).
 * Latches releasedAsClick so the camera system can consume it once.
 */
export function endOrbitDrag(s: TutorialOrbitDragState): boolean {
  const clickClose = isClickRelease(s)
  if (s.held) {
    s.held = false
    s.dragging = false
    s.traveled = 0
    s.idleSec = 0
    s.holdSec = 0
    if (clickClose) s.releasedAsClick = true
  }
  return clickClose
}

/** Read and clear a latched click-to-exit from the last release. */
export function consumeClickClose(s: TutorialOrbitDragState): boolean {
  if (!s.releasedAsClick) return false
  s.releasedAsClick = false
  return true
}

/** Drop a press without treating it as a click-to-exit (pointer was on UI or Explorer chrome). */
export function cancelOrbitDrag(s: TutorialOrbitDragState): void {
  s.held = false
  s.dragging = false
  s.traveled = 0
  s.holdSec = 0
  s.releasedAsClick = false
  s.idleSec = TUTORIAL_ORBIT_DRAG.resumeSec
}

export interface OrbitDragTick {
  dt: number
  /** Pointer still down (IA_POINTER). If false while held, the drag ends. */
  pointerDown: boolean
  canvasW: number
  canvasH: number
  /**
   * Movement this frame in screen pixels (y grows downward). Prefer
   * PrimaryPointerInfo.screenDelta; otherwise (current - last) coordinates.
   */
  dx: number
  dy: number
  /** Current pointer coordinates, if known (updates lastX/lastY). */
  x?: number
  y?: number
}

export interface OrbitDragResult {
  /** Radians to add to the orbit angle this frame (0 if not dragging). */
  yawDelta: number
  height: number
  /** True when this frame applied a real drag (past slop). */
  dragged: boolean
  /** Auto-orbit may advance this frame. */
  autoOrbit: boolean
  /** True on the frame a short click (no drag) was released. */
  clickClose: boolean
}

/**
 * Advance the drag state one frame. When the pointer is up, counts toward the
 * auto-orbit resume pause. When held, accumulates slop and then applies yaw/height.
 */
export function tickOrbitDrag(s: TutorialOrbitDragState, t: OrbitDragTick): OrbitDragResult {
  const dt = t.dt > 0 ? t.dt : 0

  let clickClose = false
  if (s.held && !t.pointerDown) clickClose = endOrbitDrag(s)

  if (!s.held) {
    s.idleSec += dt
    return { yawDelta: 0, height: s.height, dragged: false, autoOrbit: shouldAutoOrbit(s), clickClose }
  }

  s.holdSec += dt

  if (Number.isFinite(t.x as number) && Number.isFinite(t.y as number)) {
    s.lastX = t.x as number
    s.lastY = t.y as number
    s.sampled = true
  }

  const dx = Number.isFinite(t.dx) ? t.dx : 0
  const dy = Number.isFinite(t.dy) ? t.dy : 0
  const move = Math.hypot(dx, dy)
  s.traveled += move

  if (!s.dragging) {
    if (s.traveled < TUTORIAL_ORBIT_DRAG.slopPx) {
      s.idleSec = 0
      return { yawDelta: 0, height: s.height, dragged: false, autoOrbit: false, clickClose: false }
    }
    s.dragging = true
  }

  const w = t.canvasW > 0 ? t.canvasW : 1920
  const h = t.canvasH > 0 ? t.canvasH : 1080
  const yawDelta = wrapSigned(-(dx / w) * Math.PI * 2 * TUTORIAL_ORBIT_DRAG.yawTurnsPerWidth)
  // Screen-up (negative dy) raises the camera.
  const span = TUTORIAL_ORBIT_DRAG.maxHeight - TUTORIAL_ORBIT_DRAG.minHeight
  s.height = clampOrbitHeight(s.height + (-dy / h) * span * TUTORIAL_ORBIT_DRAG.heightRangePerHeight)
  s.idleSec = 0
  return { yawDelta, height: s.height, dragged: true, autoOrbit: false, clickClose: false }
}

function wrapSigned(a: number): number {
  if (!Number.isFinite(a)) return 0
  return a
}
