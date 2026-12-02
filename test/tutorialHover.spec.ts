import { stepBodyReveal, TUTORIAL_BODY_REVEAL_SEC, tutorialNavPulseScale, tutorialNavPulseWave, TUTORIAL_NAV_PULSE, centeredPulseBox } from '../src/shared/tutorialHover'

describe('tutorial body reveal', () => {
  it('eases from hidden to shown in the reveal window', () => {
    expect(stepBodyReveal(0, true, 0)).toBe(0)
    const mid = stepBodyReveal(0, true, TUTORIAL_BODY_REVEAL_SEC / 2)
    expect(mid).toBeCloseTo(0.5, 5)
    expect(stepBodyReveal(mid, true, TUTORIAL_BODY_REVEAL_SEC)).toBe(1)
    expect(stepBodyReveal(1, true, 1)).toBe(1)
  })

  it('tucks away at the same speed and clamps', () => {
    expect(stepBodyReveal(1, false, TUTORIAL_BODY_REVEAL_SEC / 2)).toBeCloseTo(0.5, 5)
    expect(stepBodyReveal(0.1, false, TUTORIAL_BODY_REVEAL_SEC)).toBe(0)
    expect(stepBodyReveal(2, false, 0)).toBe(1)
  })
})

describe('tutorial Next-pill pulse', () => {
  it('stays between 1 and about 1.15 over a 1 second period', () => {
    expect(TUTORIAL_NAV_PULSE.periodSec).toBeCloseTo(1, 5)
    expect(TUTORIAL_NAV_PULSE.maxScale).toBeCloseTo(1.15, 5)
    expect(TUTORIAL_NAV_PULSE.haloScale).toBeGreaterThan(TUTORIAL_NAV_PULSE.maxScale)
    expect(TUTORIAL_NAV_PULSE.haloMaxAlpha).toBeGreaterThan(0.3)
    const scales = []
    const waves = []
    for (let i = 0; i <= 24; i++) {
      const t = (TUTORIAL_NAV_PULSE.periodSec * i) / 24
      scales.push(tutorialNavPulseScale(t))
      waves.push(tutorialNavPulseWave(t))
    }
    expect(Math.min(...scales)).toBeCloseTo(TUTORIAL_NAV_PULSE.minScale, 5)
    expect(Math.max(...scales)).toBeCloseTo(TUTORIAL_NAV_PULSE.maxScale, 5)
    expect(Math.min(...waves)).toBeCloseTo(0, 5)
    expect(Math.max(...waves)).toBeCloseTo(1, 5)
    expect(tutorialNavPulseScale(0)).toBeCloseTo(tutorialNavPulseScale(TUTORIAL_NAV_PULSE.periodSec), 8)
  })

  it('centers the glow and the pill on the same origin at every scale', () => {
    const parentW = 80
    const parentH = 200
    for (const scale of [1, 1.07, 1.15, 1.34]) {
      const boxW = Math.round(parentW * scale)
      const boxH = Math.round(parentH * scale)
      const pos = centeredPulseBox(parentW, parentH, boxW, boxH)
      expect(pos.left + boxW / 2).toBeCloseTo(parentW / 2, 10)
      expect(pos.top + boxH / 2).toBeCloseTo(parentH / 2, 10)
    }
    const halo = centeredPulseBox(80, 200, 108, 268)
    expect(halo.left).toBeCloseTo(80 - 108 - halo.left, 10)
    expect(halo.top).toBeCloseTo(200 - 268 - halo.top, 10)
  })
})
