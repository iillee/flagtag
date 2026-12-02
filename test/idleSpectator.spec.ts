import { canEnterIdleSpectator, idleSpectatorShouldAutoOrbit, idleSpectatorKeyExit, idleSpectatorShouldExit } from '../src/shared/idleSpectator'
import { IDLE_FOLLOW_DELAY_SEC } from '../src/shared/idleFollow'
import { IDLE_ORBIT, IDLE_ORBIT_SPEED, advanceOrbitAngle } from '../src/shared/flagFollowCam'
import { TUTORIAL_ORBIT_DRAG, createTutorialOrbitDragState, beginOrbitDrag, endOrbitDrag, shouldAutoOrbit, tickOrbitDrag } from '../src/shared/tutorialOrbitDrag'

describe('idle-entered spectator', () => {
  it('keeps the 30 second idle delay', () => {
    expect(IDLE_FOLLOW_DELAY_SEC).toBe(30)
  })

  it('uses the old idle orbit period of 50 seconds', () => {
    expect(IDLE_ORBIT.periodSec).toBe(50)
    expect(IDLE_ORBIT_SPEED).toBeCloseTo((Math.PI * 2) / 50, 10)
    const turned = advanceOrbitAngle(0, 50)
    const wrap = Math.min(Math.abs(turned), Math.abs(turned - Math.PI * 2))
    expect(wrap).toBeLessThan(1e-6)
  })

  it('does not enter if already spectating, the camera is owned, or a blocker is up', () => {
    expect(canEnterIdleSpectator({ alreadySpectating: false, cameraOwned: false, blocked: false })).toBe(true)
    expect(canEnterIdleSpectator({ alreadySpectating: true, cameraOwned: false, blocked: false })).toBe(false)
    expect(canEnterIdleSpectator({ alreadySpectating: false, cameraOwned: true, blocked: false })).toBe(false)
    expect(canEnterIdleSpectator({ alreadySpectating: false, cameraOwned: false, blocked: true })).toBe(false)
  })

  it('auto-orbits for the whole idle-entered flag mode, with no drag or steer gate', () => {
    expect(idleSpectatorShouldAutoOrbit({ fromIdle: true, mode: 'flag' })).toBe(true)
    expect(idleSpectatorShouldAutoOrbit({ fromIdle: false, mode: 'flag' })).toBe(false)
    expect(idleSpectatorShouldAutoOrbit({ fromIdle: true, mode: 'player' })).toBe(false)
  })

  it('keeps help-mode drag resume constants (idle itself no longer drags)', () => {
    expect(TUTORIAL_ORBIT_DRAG.resumeSec).toBeCloseTo(0.55, 5)
    const s = createTutorialOrbitDragState()
    beginOrbitDrag(s, 10, 10)
    tickOrbitDrag(s, { dt: 0.1, pointerDown: true, canvasW: 1920, canvasH: 1080, dx: 20, dy: 0, x: 30, y: 10 })
    endOrbitDrag(s)
    expect(shouldAutoOrbit(s)).toBe(false)
    tickOrbitDrag(s, { dt: 0.4, pointerDown: false, canvasW: 1920, canvasH: 1080, dx: 0, dy: 0, x: 30, y: 10 })
    expect(shouldAutoOrbit(s)).toBe(false)
    tickOrbitDrag(s, { dt: 0.2, pointerDown: false, canvasW: 1920, canvasH: 1080, dx: 0, dy: 0, x: 30, y: 10 })
    expect(shouldAutoOrbit(s)).toBe(true)
  })

  it('exits idle spectator on any click or any key, but leaves manual spectator alone', () => {
    expect(idleSpectatorShouldExit({ fromIdle: true, clickClose: true, keyPressed: false })).toBe(true)
    expect(idleSpectatorShouldExit({ fromIdle: true, clickClose: false, keyPressed: true })).toBe(true)
    expect(idleSpectatorShouldExit({ fromIdle: true, clickClose: false, keyPressed: false, moved: true })).toBe(true)
    expect(idleSpectatorShouldExit({ fromIdle: true, clickClose: false, keyPressed: false })).toBe(false)
    expect(idleSpectatorShouldExit({ fromIdle: false, clickClose: true, keyPressed: true, moved: true })).toBe(false)
  })

  it('treats WASD, E/F, jump and other action keys as idle-exit', () => {
    const none = { left: false, right: false, forward: false, backward: false, primary: false, secondary: false, jump: false, walk: false }
    expect(idleSpectatorKeyExit(none)).toBe(false)
    expect(idleSpectatorKeyExit({ ...none, left: true })).toBe(true)
    expect(idleSpectatorKeyExit({ ...none, primary: true })).toBe(true)
    expect(idleSpectatorKeyExit({ ...none, jump: true })).toBe(true)
    expect(idleSpectatorKeyExit({ ...none, action3: true })).toBe(true)
  })

  it('treats any click as an idle exit, including what used to count as a drag', () => {
    expect(idleSpectatorShouldExit({ fromIdle: true, clickClose: true, keyPressed: false })).toBe(true)
    expect(idleSpectatorShouldExit({ fromIdle: false, clickClose: true, keyPressed: false })).toBe(false)
  })
})
