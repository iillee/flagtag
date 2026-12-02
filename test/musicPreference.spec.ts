import { loadMusicMuted, saveMusicMuted, MUSIC_MUTED_STORAGE_KEY } from '../src/shared/musicPreference'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    getItem(key: string): string | null {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null
    },
    setItem(key: string, value: string): void {
      data[key] = value
    },
    data
  }
}

describe('music mute preference', () => {
  it('defaults to unmuted when nothing is saved', () => {
    expect(loadMusicMuted(memoryStorage())).toBe(false)
  })

  it('restores a saved mute', () => {
    const s = memoryStorage({ [MUSIC_MUTED_STORAGE_KEY]: '1' })
    expect(loadMusicMuted(s)).toBe(true)
  })

  it('restores an explicit unmute', () => {
    const s = memoryStorage()
    saveMusicMuted(true, s)
    expect(s.data[MUSIC_MUTED_STORAGE_KEY]).toBe('1')
    saveMusicMuted(false, s)
    expect(s.data[MUSIC_MUTED_STORAGE_KEY]).toBe('0')
    expect(loadMusicMuted(s)).toBe(false)
  })

  it('treats unknown values as unmuted', () => {
    expect(loadMusicMuted(memoryStorage({ [MUSIC_MUTED_STORAGE_KEY]: 'maybe' }))).toBe(false)
  })
})
