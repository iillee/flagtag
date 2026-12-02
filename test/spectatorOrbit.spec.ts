import { FLAG_FOLLOW } from '../src/shared/flagFollowCam'
import { TUTORIAL_ORBIT_DRAG } from '../src/shared/tutorialOrbitDrag'
import {
  SPECTATOR_ORBIT, applySpectatorOrbit, spectatorOrbitActive, type SpectatorOrbitInput
} from '../src/shared/spectatorOrbit'

const rest: SpectatorOrbitInput = {
  left: false, right: false, forward: false, backward: false, primary: false, secondary: false
}

function start() {
  return {
    angle: FLAG_FOLLOW.defaultAngle,
    dist: FLAG_FOLLOW.defaultDist,
    height: FLAG_FOLLOW.defaultHeight
  }
}

describe('spectator orbit controls (shared with help mode)', () => {
  it('A/D yaw, W/S zoom, and E/F height at the spectator rate', () => {
    const dt = 0.5
    const left = applySpectatorOrbit(start(), { ...rest, left: true }, dt)
    expect(left.angle).toBeCloseTo(FLAG_FOLLOW.defaultAngle + SPECTATOR_ORBIT.speed * dt)
    const right = applySpectatorOrbit(start(), { ...rest, right: true }, dt)
    expect(right.angle).toBeCloseTo(FLAG_FOLLOW.defaultAngle - SPECTATOR_ORBIT.speed * dt)

    const zoomIn = applySpectatorOrbit(start(), { ...rest, forward: true }, dt)
    expect(zoomIn.dist).toBeCloseTo(FLAG_FOLLOW.defaultDist - FLAG_FOLLOW.defaultDist * SPECTATOR_ORBIT.speed * dt)
    const zoomOut = applySpectatorOrbit(start(), { ...rest, backward: true }, dt)
    expect(zoomOut.dist).toBeCloseTo(FLAG_FOLLOW.defaultDist + FLAG_FOLLOW.defaultDist * SPECTATOR_ORBIT.speed * dt)

    const up = applySpectatorOrbit(start(), { ...rest, primary: true }, dt)
    expect(up.height).toBeCloseTo(FLAG_FOLLOW.defaultHeight + FLAG_FOLLOW.defaultHeight * SPECTATOR_ORBIT.speed * dt)
    const down = applySpectatorOrbit(start(), { ...rest, secondary: true }, dt)
    expect(down.height).toBeCloseTo(FLAG_FOLLOW.defaultHeight - FLAG_FOLLOW.defaultHeight * SPECTATOR_ORBIT.speed * dt)
  })

  it('clamps zoom and height, and treats opposite keys as cancelling', () => {
    const hi = applySpectatorOrbit(
      { angle: 0, dist: FLAG_FOLLOW.maxDist, height: TUTORIAL_ORBIT_DRAG.maxHeight },
      { ...rest, backward: true, primary: true },
      1,
      { minHeight: TUTORIAL_ORBIT_DRAG.minHeight, maxHeight: TUTORIAL_ORBIT_DRAG.maxHeight }
    )
    expect(hi.dist).toBe(FLAG_FOLLOW.maxDist)
    expect(hi.height).toBe(TUTORIAL_ORBIT_DRAG.maxHeight)

    const lo = applySpectatorOrbit(
      { angle: 0, dist: FLAG_FOLLOW.minDist, height: TUTORIAL_ORBIT_DRAG.minHeight },
      { ...rest, forward: true, secondary: true },
      1,
      { minHeight: TUTORIAL_ORBIT_DRAG.minHeight, maxHeight: TUTORIAL_ORBIT_DRAG.maxHeight }
    )
    expect(lo.dist).toBe(FLAG_FOLLOW.minDist)
    expect(lo.height).toBe(TUTORIAL_ORBIT_DRAG.minHeight)

    const both = applySpectatorOrbit(start(), { ...rest, left: true, right: true }, 0.4)
    expect(both.angle).toBeCloseTo(FLAG_FOLLOW.defaultAngle)
    expect(spectatorOrbitActive(rest)).toBe(false)
    expect(spectatorOrbitActive({ ...rest, forward: true })).toBe(true)
  })

  it('ignores a zero or negative dt', () => {
    const a = applySpectatorOrbit(start(), { ...rest, left: true, forward: true }, 0)
    const b = applySpectatorOrbit(start(), { ...rest, left: true, forward: true }, -1)
    expect(a).toEqual(start())
    expect(b).toEqual(start())
  })
})
