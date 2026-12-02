import {
  IDLE_FOLLOW_DELAY_SEC, IDLE_MOVE_THRESHOLD_M,
  createIdleFollowState, tickIdleFollow, exceededIdleMove, type IdleFollowTick
} from '../src/shared/idleFollow'
import {
  FLAG_FOLLOW, HELP_ORBIT, IDLE_ORBIT, IDLE_ORBIT_SPEED, spectatorOpeningOrbit, lerpFollowLook, flagFollowCameraPos, flagFollowLookAt, clampFollowCam,
  advanceOrbitAngle, wallTarget, retainWallSamples, windowedWallTarget, applyWallHysteresis,
  createDampState, smoothDamp, dampScale, dampRaise
} from '../src/shared/flagFollowCam'

function watching(over: Partial<IdleFollowTick> = {}): IdleFollowTick {
  return { dt: 1, hasInput: false, moved: false, blocked: false, hasFlag: true, ...over }
}

describe('idle-follow delay constant', () => {
  it('is 30 seconds', () => {
    expect(IDLE_FOLLOW_DELAY_SEC).toBe(30)
  })
})

describe('idle displacement threshold', () => {
  it('ignores tiny bob and trips on a real step', () => {
    expect(exceededIdleMove(0.1, 0, 0.1)).toBe(false)
    expect(exceededIdleMove(0, IDLE_MOVE_THRESHOLD_M, 0)).toBe(false) // equal is still idle
    expect(exceededIdleMove(IDLE_MOVE_THRESHOLD_M + 0.01, 0, 0)).toBe(true)
    expect(exceededIdleMove(0.4, 0, 0.4)).toBe(true)
  })
})

describe('idle follow state machine', () => {
  it('does not enter before 30 s of idle', () => {
    const s = createIdleFollowState()
    expect(tickIdleFollow(s, watching({ dt: 29.9 }))).toBe('none')
    expect(s.phase).toBe('watching')
    expect(s.idleSec).toBeCloseTo(29.9)
    expect(tickIdleFollow(s, watching({ dt: 0.2 }))).toBe('enter')
    expect(s.phase).toBe('following')
  })

  it('waits for a known flag position instead of entering blindly', () => {
    const s = createIdleFollowState()
    expect(tickIdleFollow(s, watching({ dt: 100, hasFlag: false }))).toBe('none')
    expect(s.phase).toBe('watching')
    expect(s.idleSec).toBeGreaterThanOrEqual(IDLE_FOLLOW_DELAY_SEC)
    expect(tickIdleFollow(s, watching({ dt: 0.1, hasFlag: true }))).toBe('enter')
  })

  it('resets the timer on input or movement, so the 30 s must elapse again', () => {
    const s = createIdleFollowState()
    tickIdleFollow(s, watching({ dt: 20 }))
    expect(tickIdleFollow(s, watching({ hasInput: true }))).toBe('none')
    expect(s.idleSec).toBe(0)
    tickIdleFollow(s, watching({ dt: 20 }))
    expect(tickIdleFollow(s, watching({ moved: true }))).toBe('none')
    expect(s.idleSec).toBe(0)
    expect(tickIdleFollow(s, watching({ dt: IDLE_FOLLOW_DELAY_SEC }))).toBe('enter')
  })

  it('exits immediately on input or movement while following', () => {
    const s = createIdleFollowState()
    tickIdleFollow(s, watching({ dt: IDLE_FOLLOW_DELAY_SEC }))
    expect(s.phase).toBe('following')
    expect(tickIdleFollow(s, watching({ hasInput: true }))).toBe('exit-input')
    expect(s.phase).toBe('watching')
    expect(s.idleSec).toBe(0)

    tickIdleFollow(s, watching({ dt: IDLE_FOLLOW_DELAY_SEC }))
    expect(tickIdleFollow(s, watching({ moved: true }))).toBe('exit-input')
    expect(s.phase).toBe('watching')
  })

  it('does not start (and exits if running) when a blocking camera/UI is active', () => {
    const s = createIdleFollowState()
    expect(tickIdleFollow(s, watching({ dt: 100, blocked: true }))).toBe('none')
    expect(s.idleSec).toBe(0)

    tickIdleFollow(s, watching({ dt: IDLE_FOLLOW_DELAY_SEC }))
    expect(s.phase).toBe('following')
    expect(tickIdleFollow(s, watching({ blocked: true }))).toBe('exit-block')
    expect(s.phase).toBe('watching')
    expect(s.idleSec).toBe(0)
  })

  it('treats a block as higher priority than a simultaneous input while following', () => {
    const s = createIdleFollowState()
    tickIdleFollow(s, watching({ dt: IDLE_FOLLOW_DELAY_SEC }))
    expect(tickIdleFollow(s, watching({ blocked: true, hasInput: true, moved: true }))).toBe('exit-block')
  })

  it('keeps following if the flag position is briefly unknown', () => {
    const s = createIdleFollowState()
    tickIdleFollow(s, watching({ dt: IDLE_FOLLOW_DELAY_SEC }))
    expect(tickIdleFollow(s, watching({ hasFlag: false }))).toBe('none')
    expect(s.phase).toBe('following')
  })

  it('ignores a zero or negative dt and does not go backwards', () => {
    const s = createIdleFollowState()
    tickIdleFollow(s, watching({ dt: 10 }))
    expect(tickIdleFollow(s, watching({ dt: 0 }))).toBe('none')
    expect(tickIdleFollow(s, watching({ dt: -5 }))).toBe('none')
    expect(s.idleSec).toBe(10)
  })
})

describe('flag-follow camera math (shared with spectator)', () => {
  it('lerps the look-at point toward the target and clamps the camera to the scene', () => {
    const mid = lerpFollowLook({ x: 0, y: 0, z: 0 }, { x: 10, y: 10, z: 10 }, 1 / FLAG_FOLLOW.lerp)
    expect(mid.x).toBeCloseTo(10)
    const cam = flagFollowCameraPos({ x: 100, y: 60, z: 100 }, 0, FLAG_FOLLOW.defaultDist, FLAG_FOLLOW.defaultHeight)
    expect(cam.x).toBeCloseTo(100)
    expect(cam.z).toBeCloseTo(100 + FLAG_FOLLOW.defaultDist)
    expect(cam.y).toBeCloseTo(60 + FLAG_FOLLOW.defaultHeight)
    const aim = flagFollowLookAt({ x: 100, y: 60, z: 100 })
    expect(aim.y).toBeCloseTo(60 + FLAG_FOLLOW.lookLift)
    const clamped = clampFollowCam(-50, 0, 999)
    expect(clamped.x).toBe(FLAG_FOLLOW.margin)
    expect(clamped.y).toBe(FLAG_FOLLOW.camMinY)
    expect(clamped.z).toBe(FLAG_FOLLOW.sceneD - FLAG_FOLLOW.margin)
  })
  it('starts the help camera about 35% further out than the shared flag-follow defaults', () => {
    expect(HELP_ORBIT.defaultDist / FLAG_FOLLOW.defaultDist).toBeCloseTo(1.35, 5)
    expect(HELP_ORBIT.defaultHeight / FLAG_FOLLOW.defaultHeight).toBeCloseTo(1.35, 5)
    expect(HELP_ORBIT.defaultDist).toBeGreaterThan(FLAG_FOLLOW.defaultDist * 1.3)
    expect(HELP_ORBIT.defaultDist).toBeLessThanOrEqual(FLAG_FOLLOW.defaultDist * 1.4)
    expect(HELP_ORBIT.defaultHeight).toBeGreaterThan(FLAG_FOLLOW.defaultHeight * 1.3)
    expect(HELP_ORBIT.defaultHeight).toBeLessThanOrEqual(FLAG_FOLLOW.defaultHeight * 1.4)
    expect(HELP_ORBIT.defaultDist).toBeCloseTo(47.25, 5)
    expect(HELP_ORBIT.defaultHeight).toBeCloseTo(33.75, 5)
  })

  it('starts idle spectator on the same further-out orbit as help, and leaves manual spectator unchanged', () => {
    expect(spectatorOpeningOrbit(true)).toEqual({ dist: HELP_ORBIT.defaultDist, height: HELP_ORBIT.defaultHeight })
    expect(spectatorOpeningOrbit(false)).toEqual({ dist: FLAG_FOLLOW.defaultDist, height: FLAG_FOLLOW.defaultHeight })
  })
})
describe('idle orbit', () => {
  it('goes around once per period (40–60 s) and wraps to [0, 2π)', () => {
    expect(IDLE_ORBIT.periodSec).toBeGreaterThanOrEqual(40)
    expect(IDLE_ORBIT.periodSec).toBeLessThanOrEqual(60)
    expect(IDLE_ORBIT_SPEED).toBeCloseTo((Math.PI * 2) / IDLE_ORBIT.periodSec)
    // one full period (in 60 fps frames) returns to the start angle
    let a = FLAG_FOLLOW.defaultAngle
    const frames = Math.round(IDLE_ORBIT.periodSec * 60)
    for (let i = 0; i < frames; i++) a = advanceOrbitAngle(a, 1 / 60)
    expect(a).toBeCloseTo(FLAG_FOLLOW.defaultAngle, 5)
    // wraps and never goes negative or past 2π
    const w = advanceOrbitAngle(Math.PI * 2 - 0.01, 1)
    expect(w).toBeGreaterThanOrEqual(0)
    expect(w).toBeLessThan(Math.PI * 2)
  })

  it('ignores a zero or negative dt', () => {
    expect(advanceOrbitAngle(1.5, 0)).toBe(1.5)
    expect(advanceOrbitAngle(1.5, -2)).toBe(1.5)
  })

  it('keeps a constant distance and height as the angle changes', () => {
    const look = { x: 256, y: 60, z: 256 }
    for (const ang of [0, 1, 2.5, 4, 5.5]) {
      const c = flagFollowCameraPos(look, ang, FLAG_FOLLOW.defaultDist, FLAG_FOLLOW.defaultHeight)
      expect(Math.hypot(c.x - look.x, c.z - look.z)).toBeCloseTo(FLAG_FOLLOW.defaultDist)
      expect(c.y).toBeCloseTo(look.y + FLAG_FOLLOW.defaultHeight)
    }
  })
})

describe('idle wall avoidance', () => {
  const FULL = 43

  it('leaves the camera alone when no ray hits or the hit is beyond the camera', () => {
    expect(wallTarget(FULL, [null, null])).toEqual({ scale: 1, raise: 0 })
    expect(wallTarget(FULL, [])).toEqual({ scale: 1, raise: 0 })
    expect(wallTarget(FULL, [FULL + IDLE_ORBIT.wallPadding + 1])).toEqual({ scale: 1, raise: 0 })
  })

  it('pulls in to just before the wall', () => {
    const t = wallTarget(FULL, [30])
    expect(t.raise).toBe(0)
    expect(t.scale).toBeCloseTo((30 - IDLE_ORBIT.wallPadding) / FULL)
    expect(t.scale).toBeLessThan(1)
  })

  it('uses the closest wall of several rays', () => {
    const t = wallTarget(FULL, [null, 35, 20])
    expect(t.scale).toBeCloseTo((20 - IDLE_ORBIT.wallPadding) / FULL)
  })

  it('never pulls in past the minimum and raises the camera instead', () => {
    const t = wallTarget(FULL, [2])
    expect(t.scale).toBe(IDLE_ORBIT.minScale)
    expect(t.raise).toBe(IDLE_ORBIT.blockedRaise)
  })

  it('is safe with a bad ray length or non-finite hit', () => {
    expect(wallTarget(0, [5])).toEqual({ scale: 1, raise: 0 })
    expect(wallTarget(FULL, [NaN])).toEqual({ scale: 1, raise: 0 })
  })

  it('looks 2–3 s ahead with several samples so the pull-in starts early', () => {
    expect(IDLE_ORBIT.lookAheadSec).toBeGreaterThanOrEqual(2)
    expect(IDLE_ORBIT.lookAheadSec).toBeLessThanOrEqual(3)
    expect(IDLE_ORBIT.lookAheadSamples).toBeGreaterThanOrEqual(2)
  })
})

function runFor(seconds: number, step: (dt: number) => void, fps: number = 60): void {
  const n = Math.round(seconds * fps)
  for (let i = 0; i < n; i++) step(1 / fps)
}

describe('idle wall target filter', () => {
  it('keeps the closest wall (and highest raise) over a short window, dropping stale samples', () => {
    const samples = [
      { scale: 0.9, raise: 0, at: 1.0 },
      { scale: 0.5, raise: 2, at: 1.4 },
      { scale: 0.7, raise: 8, at: 1.5 }
    ]
    const now = 1.5
    const w = windowedWallTarget(samples, now, 0.8)
    expect(w).toEqual({ scale: 0.5, raise: 8 })
    expect(windowedWallTarget(samples, 3.0, 0.8)).toBeNull()
    expect(retainWallSamples(samples, 2.0, 0.8).map((s) => s.scale)).toEqual([0.5, 0.7])
  })

  it('ignores small hit fluctuations and only moves the held target past the hysteresis', () => {
    const held = { scale: 0.70, raise: 4 }
    // tiny loosen / tighten: stay put
    expect(applyWallHysteresis(held, { scale: 0.74, raise: 4 })).toEqual(held)
    expect(applyWallHysteresis(held, { scale: 0.69, raise: 4 })).toEqual(held)
    expect(applyWallHysteresis(held, { scale: 0.70, raise: 3.6 })).toEqual(held)
    expect(applyWallHysteresis(held, { scale: 0.70, raise: 4.3 })).toEqual(held)
    // past the thresholds: adopt
    expect(applyWallHysteresis(held, { scale: 0.70 - IDLE_ORBIT.tightenHysteresis - 0.001, raise: 4 }).scale)
      .toBeCloseTo(0.70 - IDLE_ORBIT.tightenHysteresis - 0.001)
    expect(applyWallHysteresis(held, { scale: 0.70 + IDLE_ORBIT.loosenHysteresis + 0.001, raise: 4 }).scale)
      .toBeCloseTo(0.70 + IDLE_ORBIT.loosenHysteresis + 0.001)
    expect(applyWallHysteresis(held, { scale: 0.70, raise: 4 + IDLE_ORBIT.raiseTightenHysteresis + 0.1 }).raise)
      .toBeCloseTo(4 + IDLE_ORBIT.raiseTightenHysteresis + 0.1)
    expect(applyWallHysteresis(held, { scale: 0.70, raise: 4 - IDLE_ORBIT.raiseLoosenHysteresis - 0.1 }).raise)
      .toBeCloseTo(4 - IDLE_ORBIT.raiseLoosenHysteresis - 0.1)
  })
})

describe('idle zoom SmoothDamp', () => {
  it('uses a 1.5–2.5 s pull-in and a 3–4 s push-out', () => {
    expect(IDLE_ORBIT.pullInSmoothSec).toBeGreaterThanOrEqual(1.5)
    expect(IDLE_ORBIT.pullInSmoothSec).toBeLessThanOrEqual(2.5)
    expect(IDLE_ORBIT.releaseSmoothSec).toBeGreaterThanOrEqual(3)
    expect(IDLE_ORBIT.releaseSmoothSec).toBeLessThanOrEqual(4)
    expect(IDLE_ORBIT.releaseSmoothSec).toBeGreaterThan(IDLE_ORBIT.pullInSmoothSec)
  })

  it('starts slowly from rest (no snap) and does not overshoot', () => {
    const s = createDampState(1)
    const first = dampScale(s, 0.4, 1 / 60)
    expect(1 - first).toBeLessThan(0.03) // first frame is a crawl, not a jump
    runFor(10, (dt) => dampScale(s, 0.4, dt))
    expect(s.value).toBeGreaterThanOrEqual(0.4)
    expect(s.value).toBeCloseTo(0.4, 2)
    expect(smoothDamp(createDampState(1), 0.4, 0, 2)).toBe(1)
    const frozen = createDampState(1)
    frozen.velocity = -2
    expect(smoothDamp(frozen, 0.4, -1, 2)).toBe(1)
    expect(frozen.velocity).toBe(-2)
  })

  it('settles a pull-in in about 2 s and a push-out in about 3.5 s, with no velocity jump', () => {
    const early = createDampState(1)
    runFor(0.4, (dt) => dampScale(early, 0.4, dt))
    expect(early.value).toBeGreaterThan(0.75) // most of the travel is still ahead

    const a = createDampState(1)
    const b = createDampState(0.4)
    runFor(IDLE_ORBIT.pullInSmoothSec, (dt) => { dampScale(a, 0.4, dt); dampScale(b, 1, dt) })
    expect(a.value).toBeLessThan(0.5)          // ~90% of the way in at the settle time
    expect(a.value).toBeGreaterThan(0.4)
    expect(1 - a.value).toBeGreaterThan(b.value - 0.4) // more progress inward than outward in the same time
    const later = createDampState(0.4)
    runFor(IDLE_ORBIT.releaseSmoothSec, (dt) => dampScale(later, 1, dt))
    expect(later.value).toBeGreaterThan(0.9)

    // Carried velocity: after pulling in, flipping the target does not instantly reverse.
    const c = createDampState(1)
    runFor(0.6, (dt) => dampScale(c, 0.4, dt))
    const velIn = c.velocity
    expect(velIn).toBeLessThan(0)
    dampScale(c, 1, 1 / 60)
    expect(c.velocity).toBeLessThan(0) // still inward for a moment
    expect(c.velocity).toBeGreaterThan(velIn - 0.05) // didn't jump to a large new speed
  })

  it('raises toward a wall in the pull-in time and eases back in the release time', () => {
    const r = createDampState(0)
    runFor(IDLE_ORBIT.pullInSmoothSec, (dt) => dampRaise(r, IDLE_ORBIT.blockedRaise, dt))
    expect(r.value).toBeGreaterThan(IDLE_ORBIT.blockedRaise * 0.8)
    expect(r.value).toBeLessThan(IDLE_ORBIT.blockedRaise)
    runFor(IDLE_ORBIT.releaseSmoothSec, (dt) => dampRaise(r, 0, dt))
    expect(r.value).toBeLessThan(IDLE_ORBIT.blockedRaise * 0.2)
  })
})
