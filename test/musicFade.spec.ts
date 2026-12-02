import { approachVolume, mutedVolume, pianoBusWanted } from '../src/shared/musicFade'
import { MUSIC_FADE_SEC, MUSIC_VOLUME } from '../src/shared/music'

describe('music fade', () => {
  it('reaches full volume in about 2.5 seconds from silence', () => {
    let v = 0
    const dt = 0.1
    let t = 0
    while (t < MUSIC_FADE_SEC - 0.001) {
      v = approachVolume(v, MUSIC_VOLUME, dt)
      t += dt
    }
    expect(v).toBeGreaterThan(MUSIC_VOLUME * 0.95)
    expect(v).toBeLessThanOrEqual(MUSIC_VOLUME)
    v = approachVolume(v, MUSIC_VOLUME, dt)
    expect(v).toBe(MUSIC_VOLUME)
  })

  it('crossfades a falling bus to silence in the same window', () => {
    let v = MUSIC_VOLUME
    let t = 0
    const dt = 0.1
    while (t < MUSIC_FADE_SEC - 0.001) {
      v = approachVolume(v, 0, dt)
      t += dt
    }
    expect(v).toBeLessThan(MUSIC_VOLUME * 0.05)
    v = approachVolume(v, 0, dt)
    expect(v).toBe(0)
  })

  it('mute is immediate silence', () => {
    expect(mutedVolume()).toBe(0)
    expect(approachVolume(MUSIC_VOLUME, 0, 0)).toBe(0)
  })
})

describe('piano bus for help and idle', () => {
  it('plays piano while help or idle is active, and game music only when both are off', () => {
    expect(pianoBusWanted(false, false)).toBe(false)
    expect(pianoBusWanted(true, false)).toBe(true)
    expect(pianoBusWanted(false, true)).toBe(true)
    expect(pianoBusWanted(true, true)).toBe(true)
  })
})
