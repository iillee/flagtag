import { HUD_RADIUS, scaleHudRadius } from '../src/shared/hudRadius'

describe('shared HUD corner radius', () => {
  it('is 18 design pixels, the same value the top HUD panels use', () => {
    expect(HUD_RADIUS).toBe(18)
    expect(scaleHudRadius(1)).toBe(18)
  })

  it('scales with the HUD UI scale and can cap at half a button side', () => {
    expect(scaleHudRadius(0.5)).toBe(9)
    expect(scaleHudRadius(1.2)).toBe(22)
    expect(scaleHudRadius(1, 12)).toBe(12)
    expect(scaleHudRadius(1, 40)).toBe(18)
    expect(scaleHudRadius(1, 17)).toBe(17)
  })
})
