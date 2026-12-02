/**
 * Pure cooldown-bar math and charge colors for the E/F ability buttons (no SDK imports).
 * readyFill: 0 = just used or unavailable, 1 = ready.
 * Charge fill is the in-world glow blue from the first frame; gold only after CHARGE_PEAK.
 * White is the plain recharge / cooldown state, never the start of a charge.
 */

export interface LoadColor { r: number; g: number; b: number; a: number }

/** Matches getChargeFraction() peak (1.25s of the 1.5s charge window). */
export const CHARGE_PEAK = 1.25 / 1.5
/** Same blue as the in-world charge glow before the gold peak (handVisual phase 0). */
export const LOAD_CHARGE: LoadColor = { r: 0.3, g: 0.6, b: 1, a: 0.75 }
export const LOAD_CHARGE_PEAK: LoadColor = { r: 1, g: 0.84, b: 0, a: 0.85 }
export const LOAD_RECHARGE: LoadColor = { r: 1, g: 1, b: 1, a: 0.75 }
export const LOAD_BURNOUT: LoadColor = { r: 1, g: 0.15, b: 0.1, a: 0.9 }

/** Blue from fraction 0; gold only at or past the peak. */
export function chargeLoadColor(fraction: number): LoadColor {
  return fraction >= CHARGE_PEAK ? LOAD_CHARGE_PEAK : LOAD_CHARGE
}

/** Ready = yellow. While a fill is present (charge or cooldown), match that fill. Otherwise white. */
export function slotBorderColor(opts: { ready: boolean, fillColor?: LoadColor }): LoadColor {
  if (opts.ready) return { r: 1, g: 212 / 255, b: 0, a: 1 }
  if (opts.fillColor) return { r: opts.fillColor.r, g: opts.fillColor.g, b: opts.fillColor.b, a: 1 }
  return { r: 1, g: 1, b: 1, a: 1 }
}

export function readyFill(opts: {
  lastFireMs: number
  totalMs: number
  nowMs: number
  unavailable?: boolean
}): number {
  if (opts.unavailable) return 0
  if (!(opts.lastFireMs > 0) || !(opts.totalMs > 0)) return 1
  return Math.max(0, Math.min(1, (opts.nowMs - opts.lastFireMs) / opts.totalMs))
}
