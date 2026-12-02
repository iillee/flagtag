/**
 * Tutorial strip extras: hover/tap body reveal and the Next-pill pulse.
 * Pure (no SDK imports) so the timing can be unit-tested.
 */

/** Seconds for the body text to drop down or tuck away. */
export const TUTORIAL_BODY_REVEAL_SEC = 0.16

/** Grace period after leaving the card before the body hides, so the pointer can move onto the text. */
export const TUTORIAL_BODY_LEAVE_GRACE_MS = 120

export function stepBodyReveal(current: number, shown: boolean, dtSec: number): number {
  const from = Number.isFinite(current) ? Math.max(0, Math.min(1, current)) : 0
  if (!(dtSec > 0)) return from
  const step = dtSec / TUTORIAL_BODY_REVEAL_SEC
  return shown ? Math.min(1, from + step) : Math.max(0, from - step)
}

export const TUTORIAL_NAV_PULSE = {
  /** Seconds for one in-out cycle. */
  periodSec: 1,
  minScale: 1,
  /** Peak scale of the Next chevron pill. The hit box stays at the unscaled size. */
  maxScale: 1.15,
  /** Halo size at the peak, relative to the rest pill. */
  haloScale: 1.34,
  /** Peak alpha of the yellow/white glow behind the pill. */
  haloMaxAlpha: 0.55
} as const

/** 0..1 sine wave for one pulse period. */
export function tutorialNavPulseWave(nowSec: number): number {
  const period = TUTORIAL_NAV_PULSE.periodSec
  const t = Number.isFinite(nowSec) ? nowSec : 0
  const phase = ((t % period) + period) % period
  return 0.5 + 0.5 * Math.sin((phase / period) * Math.PI * 2)
}

/** Scale in [minScale, maxScale] for a continuous sine pulse. */
export function tutorialNavPulseScale(nowSec: number): number {
  const { minScale, maxScale } = TUTORIAL_NAV_PULSE
  return minScale + (maxScale - minScale) * tutorialNavPulseWave(nowSec)
}

/** Top-left of a box so it stays centered in its parent as it scales. */
export function centeredPulseBox(
  parentW: number,
  parentH: number,
  boxW: number,
  boxH: number
): { left: number, top: number } {
  return { left: (parentW - boxW) / 2, top: (parentH - boxH) / 2 }
}
