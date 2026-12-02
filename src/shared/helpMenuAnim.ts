/**
 * Help-menu motion, matching DUCK 0.2.7 easingFunctions (easeOutBack / easeInCubic
 * / easeOutCubic) so we can stay on the pinned kit and unit-test the curves
 * without pulling in the SDK tween engine.
 */

export const HELP_MENU_ENTER_SEC = 0.36
export const HELP_MENU_EXIT_SEC = 0.34
export const HELP_CARD_SLIDE_SEC = 0.28

export type HelpMenuAnimKind = 'enter' | 'exit' | 'idle'

export function clamp01(t: number): number {
  if (!(t > 0)) return 0
  if (t >= 1) return 1
  return t
}

/** Same curve as @stom66/dcl-ui-component-kit 0.2.7 easingFunctions.easeOutBack. */
export function easeOutBack(t: number): number {
  const c = 1.70158
  const x = clamp01(t)
  if (x === 0) return 0
  if (x === 1) return 1
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2)
}

/** Same curve as easingFunctions.easeInCubic. */
export function easeInCubic(t: number): number {
  const x = clamp01(t)
  return x * x * x
}

/** Same curve as easingFunctions.easeOutCubic. */
export function easeOutCubic(t: number): number {
  const x = clamp01(t)
  return 1 - Math.pow(1 - x, 3)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/**
 * Vertical offset in px. 0 is the resting slot; positive moves the menu down
 * (off the bottom of the screen). Open overshoots slightly above 0.
 */
export function helpMenuOffsetY(
  kind: HelpMenuAnimKind,
  elapsedSec: number,
  travel: number
): { y: number, done: boolean } {
  if (kind === 'enter') {
    const t = clamp01(elapsedSec / HELP_MENU_ENTER_SEC)
    return { y: lerp(travel, 0, easeOutBack(t)), done: t >= 1 }
  }
  if (kind === 'exit') {
    const t = clamp01(elapsedSec / HELP_MENU_EXIT_SEC)
    return { y: lerp(0, travel, easeInCubic(t)), done: t >= 1 }
  }
  return { y: 0, done: true }
}

export function cardSlideProgress(elapsedSec: number): number {
  return easeOutCubic(elapsedSec / HELP_CARD_SLIDE_SEC)
}

/**
 * Horizontal positions for a Next/Back card slide.
 * `dir` is +1 for Next (outgoing leaves left, incoming enters from the right)
 * and -1 for Back (the reverse).
 */
export function cardSlideX(
  progress: number,
  dir: 1 | -1,
  width: number
): { outX: number, inX: number, done: boolean } {
  const p = clamp01(progress)
  return {
    outX: lerp(0, -dir * width, p),
    inX: lerp(dir * width, 0, p),
    done: p >= 1
  }
}

/** Next-to-Start pill expansion on the last help card. */
export const START_NAV_SEC = 0.25
/** Keep this many canvas px between the expanded Start button and the screen edge. */
export const START_NAV_EDGE_PAD_PX = 8

/**
 * Animate the Start-button width factor from `from` to `to` (0 = Next chevron, 1 = square Start).
 * Uses easeOutCubic over START_NAV_SEC so expand and shrink feel the same.
 */
export function startNavProgress(from: number, to: number, elapsedSec: number): number {
  const p = easeOutCubic(elapsedSec / START_NAV_SEC)
  return lerp(from, to, p)
}

/**
 * Largest width the right nav can grow to, in design units: a square of the strip
 * height (`navH`), capped so the extra width still fits in the right-hand margin
 * of a centered strip (the left edge of the Next pill stays put).
 */
export function startNavTargetWidth(
  navW: number,
  navH: number,
  canvasW: number,
  stripWCanvas: number,
  scale: number,
  edgePadPx: number = START_NAV_EDGE_PAD_PX
): number {
  if (!(navW > 0)) return 0
  const margin = Math.max(0, (canvasW - stripWCanvas) / 2)
  const availExtra = Math.max(0, margin - Math.max(0, edgePadPx))
  const maxW = navW + availExtra / Math.max(scale, 0.0001)
  return Math.max(navW, Math.min(navH, maxW))
}

export function startNavWidth(navW: number, targetW: number, progress: number): number {
  return lerp(navW, targetW, clamp01(progress))
}

/** Interstate-bold-ish size that fits the longest Start label in the button. */
export function startNavFont(buttonW: number): number {
  const inner = Math.max(8, buttonW - 16)
  return Math.max(16, Math.min(44, Math.floor(inner / 4.15)))
}

/** Prefer the long Start word; fall back to the short one if it would overflow. */
export function startNavPickLabel(full: string, short: string, font: number, maxW: number, glyph = 0.62): string {
  if (full.length * font * glyph <= maxW) return full
  return short
}
