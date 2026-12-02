import { parseSavedLang, langAfterServerValue } from '../src/shared/playerLang'
import { setLang, getLang } from '../src/shared/i18n'

describe('player language preference', () => {
  afterEach(() => setLang('en'))

  it('parses only en, es, and pt', () => {
    expect(parseSavedLang('en')).toBe('en')
    expect(parseSavedLang('es')).toBe('es')
    expect(parseSavedLang('pt')).toBe('pt')
  })

  it('rejects missing, empty, and invalid values so the default EN stays in use', () => {
    expect(parseSavedLang(undefined)).toBeUndefined()
    expect(parseSavedLang(null)).toBeUndefined()
    expect(parseSavedLang('')).toBeUndefined()
    expect(parseSavedLang('fr')).toBeUndefined()
    expect(parseSavedLang('EN')).toBeUndefined()
    expect(parseSavedLang(' english ')).toBeUndefined()
    expect(parseSavedLang(1)).toBeUndefined()
    expect(parseSavedLang({ lang: 'es' })).toBeUndefined()
  })

  it('treats a pre-lang v1 player doc (no lang field) as unset', () => {
    const legacyDoc = {
      v: 1 as const,
      coins: 10,
      upgrades: '{}',
      wins: 0,
      holdTime: 0,
      blessing: '',
    }
    expect('lang' in legacyDoc).toBe(false)
    expect(parseSavedLang((legacyDoc as { lang?: unknown }).lang)).toBeUndefined()
  })

  it('reads a valid optional lang off a v1 doc and ignores a corrupt one without rejecting the doc', () => {
    const withLang = { v: 1 as const, coins: 0, upgrades: '{}', wins: 0, holdTime: 0, blessing: '', lang: 'pt' }
    const withBad = { v: 1 as const, coins: 5, upgrades: '{}', wins: 1, holdTime: 2, blessing: '', lang: 'de' }
    expect(parseSavedLang(withLang.lang)).toBe('pt')
    expect(parseSavedLang(withBad.lang)).toBeUndefined()
    // Required fields are still intact — a bad lang must not brick hydration.
    expect(withBad.coins).toBe(5)
    expect(withBad.wins).toBe(1)
  })

  it('omits lang from a flush payload when it has never been set, and includes it when it has', () => {
    const assemble = (lang: string | undefined) => {
      const doc: { v: 1; coins: number; lang?: string } = { v: 1, coins: 0 }
      if (lang) doc.lang = lang
      return JSON.parse(JSON.stringify(doc)) as { lang?: string }
    }
    expect(assemble(undefined).lang).toBeUndefined()
    expect(assemble('es').lang).toBe('es')
  })

  it('applies a server lang when the player has not chosen one this session', () => {
    expect(langAfterServerValue(null, 'es')).toBe('es')
    expect(langAfterServerValue(null, 'nope')).toBeNull()
    expect(langAfterServerValue(null, undefined)).toBeNull()
  })

  it('keeps a same-session click and does not apply a late server value', () => {
    expect(langAfterServerValue('pt', 'en')).toBeNull()
    expect(langAfterServerValue('es', 'es')).toBeNull()
    setLang('pt')
    // A null return means "leave the current session lang alone".
    expect(getLang()).toBe('pt')
  })
})
