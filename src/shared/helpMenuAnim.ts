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
