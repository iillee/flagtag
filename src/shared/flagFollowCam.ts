/**
 * Shared flag-follow camera math used by spectator mode and the idle flag-follow
 * camera (which also uses the orbit/wall-avoidance helpers at the bottom). Pure (no SDK imports) so the orbit/lerp can be unit-tested.
 *
 * The look-at point smoothly chases the flag (or its carrier); the camera sits on
 * a fixed orbit around that point. Numbers match the existing spectator follow
 * view (src/systems/spectatorSystem.ts).
 */
export interface V3 {
  x: number
  y: number
  z: number
}

export const FLAG_FOLLOW = {
  defaultAngle: Math.PI,
  defaultDist: 35,
  defaultHeight: 25,
  minDist: 8,
  maxDist: 80,
  lerp: 3,
  lookLift: 1.5,
  camMinY: 58,
  camMaxY: 198,
  sceneW: 512,
  sceneD: 512,
  margin: 5
} as const

/** Help-mode opening orbit: about 35% further out than FLAG_FOLLOW, still inside the legal range so wall avoidance can pull in. */
export const HELP_ORBIT = {
  defaultDist: FLAG_FOLLOW.defaultDist * 1.35,
  defaultHeight: FLAG_FOLLOW.defaultHeight * 1.35
} as const

/** Opening orbit for spectator mode. Idle auto-orbit matches help's further-out start; manual spectator keeps the original follow distance. */
export function spectatorOpeningOrbit(fromIdle: boolean): { dist: number, height: number } {
  return fromIdle
    ? { dist: HELP_ORBIT.defaultDist, height: HELP_ORBIT.defaultHeight }
    : { dist: FLAG_FOLLOW.defaultDist, height: FLAG_FOLLOW.defaultHeight }
}

export function lerpFollowLook(current: V3, target: V3, dt: number, lerp: number = FLAG_FOLLOW.lerp): V3 {
  const f = Math.min(1, Math.max(0, lerp * dt))
  return {
    x: current.x + (target.x - current.x) * f,
    y: current.y + (target.y - current.y) * f,
    z: current.z + (target.z - current.z) * f
  }
}

export function clampFollowCam(x: number, y: number, z: number): V3 {
  return {
    x: Math.max(FLAG_FOLLOW.margin, Math.min(FLAG_FOLLOW.sceneW - FLAG_FOLLOW.margin, x)),
    y: Math.max(FLAG_FOLLOW.camMinY, Math.min(FLAG_FOLLOW.camMaxY, y)),
    z: Math.max(FLAG_FOLLOW.margin, Math.min(FLAG_FOLLOW.sceneD - FLAG_FOLLOW.margin, z))
  }
}

/** World position of the orbiting camera, looking at `look`. */
export function flagFollowCameraPos(look: V3, angle: number, dist: number, height: number): V3 {
  return clampFollowCam(
    look.x + Math.sin(angle) * dist,
    look.y + height,
    look.z + Math.cos(angle) * dist
  )
}

export function flagFollowLookAt(look: V3): V3 {
  return { x: look.x, y: look.y + FLAG_FOLLOW.lookLift, z: look.z }
}
// ── Idle flag-follow orbit + wall avoidance (used by idleFollowSystem only) ──
// The spectator view keeps its own player-controlled angle/zoom and does not use these.

export const IDLE_ORBIT = {
  /** Seconds for one full revolution around the flag. */
  periodSec: 50,
  /** Seconds between raycast bursts (each burst = a few async rays). */
  rayIntervalSec: 0.25,
  /** A ray with no result after this long is dropped. */
  rayTimeoutSec: 1.5,
  /** Furthest look-ahead along the orbit (seconds) so the camera starts pulling in early. */
  lookAheadSec: 2.5,
  /** Extra rays equally spaced across lookAheadSec (plus one at the current angle). */
  lookAheadSamples: 3,
  /** Metres kept between the camera and the wall it was pulled back from. */
  wallPadding: 3,
  /** Never pull in closer than this fraction of the full camera offset (the rest becomes a raise). */
  minScale: 0.3,
  /** Metres to raise the camera when even the minimum offset is blocked. */
  blockedRaise: 15,
  /**
   * Seconds for a zoom to mostly settle (~90%). Converted to a shorter SmoothDamp
   * time constant inside dampScale / dampRaise (Unity's smoothTime is ~half of this).
   */
  pullInSmoothSec: 2.0,
  releaseSmoothSec: 3.5,
  /** Keep recent ray results this long and use the most conservative (closest wall) of them. */
  sampleWindowSec: 0.8,
  /** Scale units: ignore smaller tightening / loosening so hits don't breathe the camera. */
  tightenHysteresis: 0.02,
  loosenHysteresis: 0.08,
  /** Metres: go up fairly readily, but don't drop for small clear-ray blips. */
  raiseTightenHysteresis: 0.5,
  raiseLoosenHysteresis: 2.0,
  /** Caps on SmoothDamp speed (scale units / s, and metres / s of extra height). */
  maxScaleSpeed: 0.7,
  maxRaiseSpeed: 16,
  /**
   * VirtualCamera blend speed (m/s). High enough to track the already-smoothed pose
   * (peak zoom is ~15 m/s, orbit ~4 m/s), low enough that a leftover hitch eases.
   */
  camTransitionSpeed: 40,
  /** If no ray result ever arrives this long after entering, use the fallback pose. */
  noResultFallbackSec: 3,
  fallbackScale: 0.7,
  fallbackRaise: 10
} as const

/** Radians per second for the slow orbit. */
export const IDLE_ORBIT_SPEED = (Math.PI * 2) / IDLE_ORBIT.periodSec

/** Advance the orbit angle, wrapped to [0, 2π). Ignores a non-positive dt. */
export function advanceOrbitAngle(angle: number, dt: number, speed: number = IDLE_ORBIT_SPEED): number {
  if (!(dt > 0)) return angle
  const TWO_PI = Math.PI * 2
  const a = (angle + speed * dt) % TWO_PI
  return a < 0 ? a + TWO_PI : a
}

export interface WallTarget {
  /** 0..1 multiplier on the camera's horizontal distance and height (1 = unobstructed). */
  scale: number
  /** Extra metres of camera height, used when the minimum scale is still blocked. */
  raise: number
}

/**
 * Turn raycast hit distances into a target camera offset.
 * @param fullLen length of the ray (origin to the desired camera position)
 * @param hits    hit distance along each ray, or null for a clear ray; the closest wall wins
 */
export function wallTarget(fullLen: number, hits: Array<number | null>): WallTarget {
  if (!(fullLen > 0)) return { scale: 1, raise: 0 }
  let nearest = Infinity
  for (const h of hits) {
    if (h !== null && Number.isFinite(h) && h < nearest) nearest = h
  }
  if (nearest === Infinity) return { scale: 1, raise: 0 }
  const raw = (nearest - IDLE_ORBIT.wallPadding) / fullLen
  if (raw >= 1) return { scale: 1, raise: 0 }
  if (raw >= IDLE_ORBIT.minScale) return { scale: Math.max(IDLE_ORBIT.minScale, raw), raise: 0 }
  return { scale: IDLE_ORBIT.minScale, raise: IDLE_ORBIT.blockedRaise }
}

export interface WallSample {
  scale: number
  raise: number
  at: number
}

/** Drop samples older than the window. */
export function retainWallSamples(
  samples: WallSample[],
  now: number,
  windowSec: number = IDLE_ORBIT.sampleWindowSec
): WallSample[] {
  return samples.filter((s) => now - s.at <= windowSec)
}

/** Most conservative (closest wall / highest raise) of the samples still in the window. */
export function windowedWallTarget(
  samples: WallSample[],
  now: number,
  windowSec: number = IDLE_ORBIT.sampleWindowSec
): WallTarget | null {
  let any = false
  let scale = 1
  let raise = 0
  for (const s of samples) {
    if (now - s.at > windowSec) continue
    any = true
    if (s.scale < scale) scale = s.scale
    if (s.raise > raise) raise = s.raise
  }
  return any ? { scale, raise } : null
}

/**
 * Only adopt a new filtered target if it moved enough. Tightening (closer / higher) uses a
 * small threshold so walls are respected; loosening uses a larger one so noisy clear rays
 * don't start a push-out.
 */
export function applyWallHysteresis(held: WallTarget, incoming: WallTarget): WallTarget {
  let { scale, raise } = held
  if (incoming.scale < held.scale - IDLE_ORBIT.tightenHysteresis) scale = incoming.scale
  else if (incoming.scale > held.scale + IDLE_ORBIT.loosenHysteresis) scale = incoming.scale
  if (incoming.raise > held.raise + IDLE_ORBIT.raiseTightenHysteresis) raise = incoming.raise
  else if (incoming.raise < held.raise - IDLE_ORBIT.raiseLoosenHysteresis) raise = incoming.raise
  return { scale, raise }
}

/** Mutable state for a SmoothDamp-style critically damped spring. */
export interface DampState {
  value: number
  velocity: number
}

export function createDampState(value: number = 0): DampState {
  return { value, velocity: 0 }
}

/**
 * Unity-style SmoothDamp (Game Programming Gems 4). Critically damped: no overshoot,
 * and velocity is carried across frames so a moving target doesn't produce a velocity jump.
 * `smoothTime` is roughly the seconds to arrive. A non-positive dt leaves the state unchanged.
 */
export function smoothDamp(
  state: DampState,
  target: number,
  dt: number,
  smoothTime: number,
  maxSpeed: number = Infinity
): number {
  if (!(dt > 0)) return state.value
  const st = Math.max(0.0001, smoothTime)
  const h = Math.min(dt, 0.1) // keep the spring stable on a hitch
  const omega = 2 / st
  const x = omega * h
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  let change = state.value - target
  if (Number.isFinite(maxSpeed) && maxSpeed > 0) {
    const maxChange = maxSpeed * st
    change = Math.max(-maxChange, Math.min(maxChange, change))
  }
  const adjusted = state.value - change
  const temp = (state.velocity + omega * change) * h
  let vel = (state.velocity - omega * temp) * exp
  let output = adjusted + (change + temp) * exp
  // Don't overshoot the real target (and kill leftover velocity if we would have).
  if ((target - state.value > 0) === (output > target)) {
    output = target
    vel = 0
  }
  state.velocity = vel
  state.value = output
  return output
}

/** Unity SmoothDamp time that reaches ~90% of the travel in `settleSec`. */
export function smoothTimeForSettle(settleSec: number): number {
  return Math.max(0.0001, settleSec / 2)
}

/** Zoom the orbit scale in (1.5–2.5 s) or out (3–4 s). Smaller scale = tighter. */
export function dampScale(state: DampState, target: number, dt: number): number {
  const tightening = target < state.value
  return smoothDamp(
    state,
    target,
    dt,
    smoothTimeForSettle(tightening ? IDLE_ORBIT.pullInSmoothSec : IDLE_ORBIT.releaseSmoothSec),
    IDLE_ORBIT.maxScaleSpeed
  )
}

/** Raise toward a wall in the pull-in time, then settle back down in the release time. */
export function dampRaise(state: DampState, target: number, dt: number): number {
  const tightening = target > state.value
  return smoothDamp(
    state,
    target,
    dt,
    smoothTimeForSettle(tightening ? IDLE_ORBIT.pullInSmoothSec : IDLE_ORBIT.releaseSmoothSec),
    IDLE_ORBIT.maxRaiseSpeed
  )
}
