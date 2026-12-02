import { DEFAULT_MUSIC_TAPE_ID, DEFAULT_MUSIC_LABEL, DEFAULT_MUSIC_SRC, HELP_MUSIC_SRC, MUSIC_FADE_SEC, MUSIC_VOLUME } from '../src/shared/music'

describe('background music', () => {
  it('defaults to the Sprite Sprint loop', () => {
    expect(DEFAULT_MUSIC_TAPE_ID).toBe('w')
    expect(DEFAULT_MUSIC_LABEL).toBe('Sprite Sprint')
    expect(DEFAULT_MUSIC_SRC).toBe('assets/sounds/SpriteSprint_Loop.mp3')
  })

  it('uses the blips piano track while help is open', () => {
    expect(HELP_MUSIC_SRC).toBe('assets/sounds/blipspiano153 - AuthrAudio.mp3')
    expect(MUSIC_FADE_SEC).toBeGreaterThanOrEqual(2)
    expect(MUSIC_FADE_SEC).toBeLessThanOrEqual(3)
    expect(MUSIC_VOLUME).toBeGreaterThan(0)
  })
})
