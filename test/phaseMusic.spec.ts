import { DEFAULT_MUSIC_TAPE_ID, DEFAULT_MUSIC_LABEL, DEFAULT_MUSIC_SRC } from '../src/shared/music'

describe('background music', () => {
  it('defaults to the Sprite Sprint loop', () => {
    expect(DEFAULT_MUSIC_TAPE_ID).toBe('w')
    expect(DEFAULT_MUSIC_LABEL).toBe('Sprite Sprint')
    expect(DEFAULT_MUSIC_SRC).toBe('assets/sounds/SpriteSprint_Loop.mp3')
  })
})
