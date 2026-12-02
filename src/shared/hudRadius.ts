/**
 * Shared corner radius for HUD chrome (top-right mute / ? / coins / scoreboard /
 * timer, and matching tutorial language buttons and banner).
 * 18 design pixels, scaled by the HUD UI scale (see S() / getUIScale()).
 * Capsules (nav chevrons, the body text pill) keep a fully rounded end instead.
 */
export const HUD_RADIUS = 18

/** Scale the shared HUD corner radius, optionally capped (e.g. half the shorter side). */
export function scaleHudRadius(scale: number, maxRadius?: number): number {
  const s = Number.isFinite(scale) ? scale : 1
  const r = Math.round(HUD_RADIUS * s)
  if (maxRadius === undefined || !Number.isFinite(maxRadius)) return Math.max(0, r)
  return Math.max(0, Math.min(r, maxRadius))
}
