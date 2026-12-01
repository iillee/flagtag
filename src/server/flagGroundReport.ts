/**
 * flagGroundReport.ts — Pure rules for settling a dropped flag onto ground
 * and for deciding when a drop has actually landed in water.
 *
 * `computeGravityTarget` starts every fall toward a stub at
 * max(FLAG_MIN_Y, SCENE_FLOOR_Y) (49.5) so a later client raycast can
 * retarget mid-air. That stub sits just below the water line
 * (WATER_SURFACE.baseY, 49.58). For a voluntary drop the recorded dropper
 * may raise the target to real ground. Server-initiated drops (lightning,
 * carrier disconnect, stale carrier) used to accept LOWER-only reports
 * compared against the stub, which rejected every honest land report and
 * then drowned the flag as it fell through 49.58.
 *
 * Pure module: no engine imports, so it stays unit-testable under jest.
 */

/** Server-side padding applied to a client-reported ground Y. Matches flagLogic. */
export const FLAG_GROUND_REPORT_PADDING = 0.5

export type GroundReportDecision =
  | { accept: true; newTarget: number }
  | { accept: false; reason: 'no-improvement' }

/**
 * Resolve a ground raycast for a server-initiated drop.
 *
 * Honest reports may replace the gravity stub with real ground, as long as
 * the result does not raise the flag above the drop baseline. A hit at or
 * below the water surface (the scene floor under the moat, or the seafloor)
 * is left on the stub so the water-respawn path still runs. After the stub
 * has been replaced, further reports may only lower the target.
 */
export function resolveServerInitiatedGroundTarget(opts: {
  reportedY: number
  dropBaselineY: number
  currentTargetY: number
  stubTargetY: number
  minY: number
  waterSurfaceY: number
  padding?: number
}): GroundReportDecision {
  const padding = opts.padding ?? FLAG_GROUND_REPORT_PADDING
  // The client reports hitY + a small rest offset. A hit on the invisible
  // collider floor under the moat is ~48.2 and must not be treated as land.
  if (opts.reportedY <= opts.waterSurfaceY) {
    return { accept: false, reason: 'no-improvement' }
  }
  const newTarget = Math.min(
    opts.dropBaselineY,
    Math.max(opts.minY, opts.reportedY + padding)
  )
  const currentIsStub = opts.currentTargetY <= opts.stubTargetY + 1e-6
  if (!currentIsStub && newTarget >= opts.currentTargetY - 1e-6) {
    return { accept: false, reason: 'no-improvement' }
  }
  if (currentIsStub && newTarget <= opts.stubTargetY + 1e-6) {
    return { accept: false, reason: 'no-improvement' }
  }
  return { accept: true, newTarget }
}

/**
 * True when a dropped flag should start the blink-and-respawn-at-base
 * water sequence.
 *
 * Mid-fall positions at or below the water line do not count while the
 * target is still the gravity stub: that stub is itself below the water
 * line, and the flag is only passing through on the way to a pending
 * land report (or, if none arrives, to a landing on the stub, which
 * does count).
 */
export function shouldTriggerWaterRespawn(opts: {
  currentAnchorY: number
  waterSurfaceY: number
  fallActive: boolean
  targetY: number
  stubTargetY: number
}): boolean {
  if (opts.currentAnchorY > opts.waterSurfaceY) return false
  const targetIsStub = opts.targetY <= opts.stubTargetY + 1e-6
  if (opts.fallActive && targetIsStub) return false
  return true
}
