import { FLAG_FOLLOW } from '../src/shared/flagFollowCam'
import {
  TUTORIAL_ORBIT_DRAG, createTutorialOrbitDragState, beginOrbitDrag, endOrbitDrag,
  tickOrbitDrag, shouldAutoOrbit, clampOrbitHeight, wrapAngle, consumeClickClose, cancelOrbitDrag
} from '../src/shared/tutorialOrbitDrag'

function frame(
  s: ReturnType<typeof createTutorialOrbitDragState>,
  over: Partial<Parameters<typeof tickOrbitDrag>[1]> = {}
) {
  return tickOrbitDrag(s, {
    dt: 0.016,
    pointerDown: true,
    canvasW: 1000,
    canvasH: 1000,
    dx: 0,
    dy: 0,
    ...over
  })
}

describe('tutorial orbit drag', () => {
  it('does not nudge the camera until the press travels past the slop', () => {
    const s = createTutorialOrbitDragState()
    beginOrbitDrag(s, 100, 100)
    const r = frame(s, { dx: 2, dy: 0 })
    expect(r.dragged).toBe(false)
    expect(r.yawDelta).toBe(0)
    expect(r.autoOrbit).toBe(false)
    expect(s.dragging).toBe(false)
  })

  it('a horizontal drag across half the canvas yaws 90 degrees', () => {
    const s = createTutorialOrbitDragState()
    beginOrbitDrag(s, 0, 0)
    // Get past slop first
    frame(s, { dx: 8, dy: 0 })
    const r = frame(s, { dx: 500, dy: 0 })
    expect(r.dragged).toBe(true)
    // yawTurnsPerWidth 1: 500/1000 * 2π * 1 = π (half a screen = 180°, a full screen = 360°)
    expect(Math.abs(r.yawDelta)).toBeCloseTo(Math.PI, 5)
  })

  it('a full-width drag is one full turn and a modest vertical drag covers most of the height range', () => {
    const s = createTutorialOrbitDragState(25)
    beginOrbitDrag(s, 0, 0)
    frame(s, { dx: 8, dy: 0 })
    const yaw = frame(s, { dx: 1000, dy: 0 })
    expect(Math.abs(yaw.yawDelta)).toBeCloseTo(Math.PI * 2 * TUTORIAL_ORBIT_DRAG.yawTurnsPerWidth, 5)

    const s2 = createTutorialOrbitDragState(TUTORIAL_ORBIT_DRAG.minHeight)
    beginOrbitDrag(s2, 0, 0)
    frame(s2, { dx: 0, dy: -8 })
    // ~36% of the screen height should reach (or nearly reach) max height
    const up = frame(s2, { dx: 0, dy: -360 })
    const span = TUTORIAL_ORBIT_DRAG.maxHeight - TUTORIAL_ORBIT_DRAG.minHeight
    expect(up.height).toBeGreaterThan(TUTORIAL_ORBIT_DRAG.minHeight + span * 0.8)
  })

  it('dragging up raises the camera and down lowers it, clamped', () => {
    const s = createTutorialOrbitDragState(25)
    beginOrbitDrag(s, 0, 0)
    frame(s, { dx: 0, dy: -8 })
    const up = frame(s, { dx: 0, dy: -500 })
    expect(up.height).toBeGreaterThan(25)
    const down = frame(s, { dx: 0, dy: 5000 })
    expect(down.height).toBe(TUTORIAL_ORBIT_DRAG.minHeight)
    s.height = 25
    const upFar = frame(s, { dx: 0, dy: -5000 })
    expect(upFar.height).toBe(TUTORIAL_ORBIT_DRAG.maxHeight)
  })

  it('pauses auto-orbit while dragging and for a short time after release', () => {
    const s = createTutorialOrbitDragState()
    expect(shouldAutoOrbit(s)).toBe(true)
    beginOrbitDrag(s, 0, 0)
    frame(s, { dx: 10, dy: 0 })
    expect(shouldAutoOrbit(s)).toBe(false)
    endOrbitDrag(s)
    expect(shouldAutoOrbit(s)).toBe(false)
    const mid = frame(s, { pointerDown: false, dt: TUTORIAL_ORBIT_DRAG.resumeSec / 2 })
    expect(mid.autoOrbit).toBe(false)
    const after = frame(s, { pointerDown: false, dt: TUTORIAL_ORBIT_DRAG.resumeSec })
    expect(after.autoOrbit).toBe(true)
    expect(shouldAutoOrbit(s)).toBe(true)
  })

  it('ends the drag if the pointer is released (missed mouse-up)', () => {
    const s = createTutorialOrbitDragState()
    beginOrbitDrag(s, 0, 0)
    frame(s, { dx: 20, dy: 0 })
    expect(s.held).toBe(true)
    const r = frame(s, { pointerDown: false, dx: 20, dy: 0 })
    expect(s.held).toBe(false)
    expect(s.dragging).toBe(false)
    expect(r.dragged).toBe(false)
  })

  it('wraps angles and clamps a non-finite height to the default', () => {
    expect(wrapAngle(-Math.PI / 2)).toBeCloseTo(1.5 * Math.PI, 5)
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI, 5)
    expect(clampOrbitHeight(Number.NaN)).toBe(FLAG_FOLLOW.defaultHeight)
    expect(clampOrbitHeight(0)).toBe(TUTORIAL_ORBIT_DRAG.minHeight)
  })

  it('a short click with little or no movement is a click-to-exit, and a drag past slop is not', () => {
    const s = createTutorialOrbitDragState()
    beginOrbitDrag(s, 100, 100)
    frame(s, { dx: 2, dy: 1, dt: 0.05 })
    const click = frame(s, { pointerDown: false, dx: 0, dy: 0, dt: 0.016 })
    expect(click.clickClose).toBe(true)
    expect(click.dragged).toBe(false)
    expect(consumeClickClose(s)).toBe(true)
    expect(consumeClickClose(s)).toBe(false)

    const d = createTutorialOrbitDragState()
    beginOrbitDrag(d, 0, 0)
    frame(d, { dx: 10, dy: 0 })
    const released = frame(d, { pointerDown: false })
    expect(released.clickClose).toBe(false)
    expect(consumeClickClose(d)).toBe(false)
  })

  it('a long press without movement is not a click-to-exit', () => {
    const s = createTutorialOrbitDragState()
    beginOrbitDrag(s, 100, 100)
    frame(s, { dx: 0, dy: 0, dt: TUTORIAL_ORBIT_DRAG.clickMaxSec + 0.1 })
    const r = frame(s, { pointerDown: false, dt: 0.016 })
    expect(r.clickClose).toBe(false)
  })
})

describe('cancelOrbitDrag', () => {
  it('drops a press without latching a click-to-exit', () => {
    const s = createTutorialOrbitDragState()
    beginOrbitDrag(s, 10, 10)
    cancelOrbitDrag(s)
    expect(s.held).toBe(false)
    expect(s.dragging).toBe(false)
    expect(s.releasedAsClick).toBe(false)
    expect(consumeClickClose(s)).toBe(false)
    expect(shouldAutoOrbit(s)).toBe(true)
  })
})
