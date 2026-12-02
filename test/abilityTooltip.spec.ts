import { abilityTipGeom, CRYO_SLOT_DT, CRYO_SLOT_MB } from '../src/shared/abilityTooltip'

describe('abilityTipGeom', () => {
  it('matches Cryocene desktop values at the 72px slot', () => {
    expect(abilityTipGeom(CRYO_SLOT_DT, false)).toEqual({
      tipH: 71,
      borderW: 3,
      padX: 14,
      fontPx: 20,
      labelH: 32,
      radius: 18,
      overlap: 24,
      bridgeW: 50,
    })
  })

  it('matches Cryocene mobile values at the 112px slot', () => {
    expect(abilityTipGeom(CRYO_SLOT_MB, true)).toEqual({
      tipH: 112,
      borderW: 4,
      padX: 20,
      fontPx: 32,
      labelH: 51,
      radius: 18,
      overlap: 38,
      bridgeW: 80,
    })
  })

  it('scales the same ratios to a different slot size', () => {
    const g = abilityTipGeom(144, false)
    expect(g.tipH).toBe(142)
    expect(g.overlap).toBe(48)
    expect(g.bridgeW).toBe(100)
    expect(g.fontPx).toBe(40)
  })
})
