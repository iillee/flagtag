import {
  TUTORIAL_CAM, createTutorialCamState, tickTutorialCam, isTutorialCamActive,
  glideProgress, blendPose, smoothstep, horizontalDistance, type TutorialCamTick, type TutorialCamState
} from '../src/shared/tutorialCam'

function tick(over: Partial<TutorialCamTick> = {}): TutorialCamTick {
  return { dt: 0.1, overlayVisible: true, blocked: false, hasFlag: true, stolen: false, ...over }
}

/** Run N ticks of dt and return the last event. */
function run(s: TutorialCamState, seconds: number, over: Partial<TutorialCamTick> = {}, dt = 0.1) {
  let ev = 'none'
  const n = Math.round(seconds / dt)
  for (let i = 0; i < n; i++) {
    const e = tickTutorialCam(s, tick({ dt, ...over }))
    if (e !== 'none') ev = e
  }
  return ev
}

describe('tutorial cam timings', () => {
  it('glides in, holds, and glides back quickly', () => {
    expect(TUTORIAL_CAM.glideInSec).toBeGreaterThanOrEqual(1.2)
    expect(TUTORIAL_CAM.glideInSec).toBeLessThanOrEqual(2.5)
    expect(TUTORIAL_CAM.glideOutSec).toBeLessThanOrEqual(1.2)
    expect(TUTORIAL_CAM.maxSec).toBeGreaterThanOrEqual(120)
    expect(TUTORIAL_CAM.maxSec).toBeLessThanOrEqual(300)
  })

})

describe('tutorial cam state machine', () => {
  it('stays off while the tutorial is closed', () => {
    const s = createTutorialCamState()
    expect(run(s, 2, { overlayVisible: false })).toBe('none')
    expect(s.phase).toBe('off')
  })

  it('starts when the tutorial opens, then in -> hold', () => {
    const s = createTutorialCamState()
    expect(tickTutorialCam(s, tick())).toBe('start')
    expect(s.phase).toBe('in')
    expect(isTutorialCamActive(s)).toBe(true)
    run(s, TUTORIAL_CAM.glideInSec + 0.3)
    expect(s.phase).toBe('hold')
  })

  it('stays on the flag for as long as the tutorial is open (up to the cap)', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    expect(run(s, 60)).toBe('none')
    expect(s.phase).toBe('hold')
  })

  it('glides back only when the tutorial closes, then ends', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    run(s, 5)
    expect(tickTutorialCam(s, tick({ overlayVisible: false }))).toBe('out')
    expect(s.phase).toBe('out')
    expect(run(s, TUTORIAL_CAM.glideOutSec + 0.3, { overlayVisible: false })).toBe('end-done')
    expect(s.phase).toBe('off')
    expect(s.latched).toBe(false)
  })

  it('reopening during the glide back sends the camera to the flag again', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    run(s, 3)
    tickTutorialCam(s, tick({ overlayVisible: false }))
    expect(tickTutorialCam(s, tick({ overlayVisible: true }))).toBe('restart')
    expect(s.phase).toBe('in')
  })

  it('reopening after it finished starts it again ("?" button)', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    run(s, 3)
    tickTutorialCam(s, tick({ overlayVisible: false }))
    run(s, 1.2, { overlayVisible: false })
    expect(s.phase).toBe('off')
    expect(tickTutorialCam(s, tick({ overlayVisible: true }))).toBe('start')
  })

  it('waits for the flag, then starts the camera as soon as it resolves', () => {
    const s = createTutorialCamState()
    expect(tickTutorialCam(s, tick({ hasFlag: false }))).toBe('none')
    expect(s.phase).toBe('off')
    expect(s.latched).toBe(false)
    expect(run(s, 2, { hasFlag: false })).toBe('none') // still waiting, UI stays up
    expect(s.phase).toBe('off')
    expect(tickTutorialCam(s, tick({ hasFlag: true }))).toBe('start')
    expect(s.phase).toBe('in')
  })

  it('does not start while something else owns the view', () => {
    const s = createTutorialCamState()
    expect(tickTutorialCam(s, tick({ blocked: true }))).toBe('none')
    expect(s.phase).toBe('off')
    expect(s.latched).toBe(true)
  })

  it('does not end on movement: WASD steers the camera, and a scene click is handled outside this machine', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    run(s, 3)
    expect(s.phase).toBe('hold')
    expect(tickTutorialCam(s, tick({ dt: 0.1 }))).toBe('none')
    expect(s.phase).toBe('hold')
  })

  it('ends cleanly for a cinematic, spectator, death or interior (blocked)', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    run(s, 2)
    expect(tickTutorialCam(s, tick({ blocked: true }))).toBe('end-block')
    expect(s.phase).toBe('off')
    // not restarted while that same tutorial is still open
    expect(run(s, 3)).toBe('none')
    expect(s.phase).toBe('off')
  })

  it('leaves the camera alone when someone else took it', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    run(s, 2)
    expect(tickTutorialCam(s, tick({ stolen: true }))).toBe('end-stolen')
    expect(s.phase).toBe('off')
  })

  it('a stolen camera wins over a simultaneous block or move', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    run(s, 2)
    expect(tickTutorialCam(s, tick({ stolen: true, blocked: true }))).toBe('end-stolen')
  })

  it('can never get stuck: returns after the max duration even if the overlay flag stays set', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    const ev = run(s, TUTORIAL_CAM.maxSec + 5, {}, 0.5)
    expect(['out', 'end-done']).toContain(ev)
    expect(s.phase).toBe('off')
    // and stays off for that same still-open tutorial
    expect(run(s, 5)).toBe('none')
    expect(s.phase).toBe('off')
    // a fresh open works again
    tickTutorialCam(s, tick({ overlayVisible: false }))
    expect(tickTutorialCam(s, tick())).toBe('start')
  })

  it('if the overlay flag goes false at any moment (even out of sync), the glide back starts', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    expect(tickTutorialCam(s, tick({ overlayVisible: false }))).toBe('out') // mid glide-in
  })

  it('ignores a zero or negative dt', () => {
    const s = createTutorialCamState()
    tickTutorialCam(s, tick())
    const t0 = s.totalSec
    tickTutorialCam(s, tick({ dt: 0 }))
    tickTutorialCam(s, tick({ dt: -3 }))
    expect(s.totalSec).toBe(t0)
  })
})

describe('tutorial cam pose helpers', () => {
  const a = { cam: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 10 } }
  const b = { cam: { x: 100, y: 40, z: 100 }, look: { x: 100, y: 10, z: 110 } }

  it('eases from 0 to 1 over the glide, and holds at 1', () => {
    expect(glideProgress({ phase: 'in', phaseSec: 0 })).toBe(0)
    expect(glideProgress({ phase: 'in', phaseSec: TUTORIAL_CAM.glideInSec / 2 })).toBeCloseTo(0.5)
    expect(glideProgress({ phase: 'in', phaseSec: TUTORIAL_CAM.glideInSec + 1 })).toBe(1)
    expect(glideProgress({ phase: 'out', phaseSec: TUTORIAL_CAM.glideOutSec })).toBe(1)
    expect(glideProgress({ phase: 'hold', phaseSec: 5 })).toBe(1)
    expect(glideProgress({ phase: 'off', phaseSec: 5 })).toBe(0)
  })

  it('starts exactly at the player view and ends exactly on the target', () => {
    expect(blendPose(a, b, 0)).toEqual(a)
    expect(blendPose(a, b, 1)).toEqual(b)
    expect(blendPose(a, b, smoothstep(0.5)).cam.x).toBeCloseTo(50)
  })

  it('keeps per-frame camera moves small during the glide', () => {
    // 150 m glide at 60 fps: the biggest step should stay a modest fraction of the distance.
    const dist = Math.hypot(b.cam.x - a.cam.x, b.cam.z - a.cam.z)
    let prev = blendPose(a, b, 0).cam
    let maxStep = 0
    const frames = Math.round(TUTORIAL_CAM.glideInSec * 60)
    for (let i = 1; i <= frames; i++) {
      const k = smoothstep(i / frames)
      const c = blendPose(a, b, k).cam
      maxStep = Math.max(maxStep, Math.hypot(c.x - prev.x, c.y - prev.y, c.z - prev.z))
      prev = c
    }
    expect(maxStep).toBeLessThan(dist * 0.03)
  })

  it('measures horizontal drift only', () => {
    expect(horizontalDistance({ x: 0, y: 0, z: 0 }, { x: 3, y: 50, z: 4 })).toBe(5)
  })
})
