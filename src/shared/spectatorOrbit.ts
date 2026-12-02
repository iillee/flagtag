/**
 * Shared spectator-style orbit controls (no SDK imports).
 *
 * A/D yaw around the look point, W/S zoom (distance), E/F height — the same
 * scheme spectator mode uses. Help mode reuses this so WASD and the mobile
 * joystick (which maps to the same InputActions) move the flag camera the
 * same way. Click-and-drag still orbits (yaw + height) on top of this.
 */
import { FLAG_FOLLOW } from './flagFollowCam'
import { wrapAngle } from './tutorialOrbitDrag'

export const SPECTATOR_ORBIT = {
  /** Radians per second for A/D. Also the rate scale for W/S zoom and E/F height. */
  speed: 0.75,
  /** Spectator's floor for E/F height (help mode uses TUTORIAL_ORBIT_DRAG limits instead). */
  minHeight: 2
} as const

export interface SpectatorOrbitState {
  angle: number
  dist: number
  height: number
}

export interface SpectatorOrbitInput {
  left: boolean
  right: boolean
  forward: boolean
  backward: boolean
  primary: boolean
  secondary: boolean
}

export function spectatorOrbitActive(input: SpectatorOrbitInput): boolean {
  return !!(input.left || input.right || input.forward || input.backward || input.primary || input.secondary)
}

/**
 * Advance angle / distance / height by one frame of held keys.
 * Distance stays in [minDist, maxDist]; height in [minHeight, maxHeight].
 */
export function applySpectatorOrbit(
  s: SpectatorOrbitState,
  input: SpectatorOrbitInput,
  dt: number,
  limits?: { minDist?: number; maxDist?: number; minHeight?: number; maxHeight?: number }
): SpectatorOrbitState {
  const step = SPECTATOR_ORBIT.speed * (Number.isFinite(dt) ? Math.max(0, dt) : 0)
  const minDist = limits?.minDist ?? FLAG_FOLLOW.minDist
  const maxDist = limits?.maxDist ?? FLAG_FOLLOW.maxDist
  const minHeight = limits?.minHeight ?? SPECTATOR_ORBIT.minHeight
  const maxHeight = limits?.maxHeight ?? Number.POSITIVE_INFINITY
  let { angle, dist, height } = s
  if (input.left) angle += step
  if (input.right) angle -= step
  if (input.forward) dist = Math.max(minDist, dist - dist * step)
  if (input.backward) dist = Math.min(maxDist, dist + dist * step)
  if (input.primary) height = Math.min(maxHeight, height + height * step)
  if (input.secondary) height = Math.max(minHeight, height - height * step)
  return { angle: wrapAngle(angle), dist, height }
}
