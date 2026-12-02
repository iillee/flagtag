import { abilityReadySfxEdge, ABILITY_READY_SOUND_SRC } from '../src/shared/abilityReadySfx'

describe('ability ready SFX edge', () => {
  it('points at the ability-ready clip', () => {
    expect(ABILITY_READY_SOUND_SRC).toBe('assets/sounds/ability-ready.wav')
  })

  it('plays when E becomes ready', () => {
    expect(abilityReadySfxEdge(false, false, true, false)).toBe(true)
    expect(abilityReadySfxEdge(false, true, true, true)).toBe(true)
  })

  it('plays when F becomes ready', () => {
    expect(abilityReadySfxEdge(false, false, false, true)).toBe(true)
    expect(abilityReadySfxEdge(true, false, true, true)).toBe(true)
  })

  it('plays once if E and F become ready in the same sample', () => {
    expect(abilityReadySfxEdge(false, false, true, true)).toBe(true)
  })

  it('is silent while already ready, and when one goes off', () => {
    expect(abilityReadySfxEdge(true, true, true, true)).toBe(false)
    expect(abilityReadySfxEdge(true, false, true, false)).toBe(false)
    expect(abilityReadySfxEdge(false, false, false, false)).toBe(false)
    expect(abilityReadySfxEdge(true, true, false, true)).toBe(false)
    expect(abilityReadySfxEdge(true, true, false, false)).toBe(false)
  })
})
