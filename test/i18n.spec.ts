import * as fs from 'fs'
import * as path from 'path'
import { STRINGS, LANGS, getLang, setLang, t, isLang, type StringKey } from '../src/shared/i18n'
import { TUTORIAL_CARDS } from '../src/shared/tutorialCards'

const keys = Object.keys(STRINGS) as StringKey[]

function placeholders(s: string): string[] {
  return (s.match(/\{[a-zA-Z]+\}/g) ?? []).sort()
}

describe('i18n table', () => {
  afterEach(() => setLang('en'))

  it('has every key in every language, non-empty', () => {
    for (const key of keys) {
      for (const lang of LANGS) {
        const v = (STRINGS[key] as Record<string, string>)[lang]
        expect(typeof v).toBe('string')
        expect(v.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('uses the same {placeholders} in every language', () => {
    for (const key of keys) {
      const en = placeholders(STRINGS[key].en)
      expect(placeholders(STRINGS[key].es)).toEqual(en)
      expect(placeholders(STRINGS[key].pt)).toEqual(en)
    }
  })

  it('defaults to English and switches language', () => {
    expect(getLang()).toBe('en')
    expect(t('ui.next')).toBe('Next')
    setLang('es')
    expect(t('ui.next')).toBe('Siguiente')
    setLang('pt')
    expect(t('ui.next')).toBe('Próximo')
  })

  it('ignores unknown languages', () => {
    setLang('es')
    setLang('fr' as never)
    expect(getLang()).toBe('es')
    expect(isLang('fr')).toBe(false)
  })

  it('substitutes placeholders and falls back to the key when missing', () => {
    expect(t('hud.wins', { name: 'Ana' })).toBe('Ana Wins!')
    setLang('es')
    expect(t('hud.wins', { name: 'Ana' })).toBe('¡Ana gana!')
    expect(t('death.respawn', { n: 3 })).toBe('Reapareciendo en 3...')
    expect(t('nope.missing' as StringKey)).toBe('nope.missing')
  })

  it('covers every tutorial card (title, body, optional mobile body)', () => {
    expect(TUTORIAL_CARDS.length).toBe(4)
    for (const card of TUTORIAL_CARDS) {
      expect(keys).toContain(card.title)
      expect(keys).toContain(card.body)
      if (card.bodyMobile) expect(keys).toContain(card.bodyMobile)
    }
  })

  it('every t("...") literal used in src/ exists in the table', () => {
    const used = new Set<string>()
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name)
        if (e.isDirectory()) walk(p)
        else if (/\.tsx?$/.test(e.name)) {
          const src = fs.readFileSync(p, 'utf8')
          for (const m of src.matchAll(/\bt\(\s*'([a-z0-9]+\.[a-zA-Z0-9.]+)'/g)) used.add(m[1])
          for (const m of src.matchAll(/'((?:hud|death|lightning|title|flyover|ui|tutorial)\.[a-zA-Z0-9.]+)'/g)) used.add(m[1])
        }
      }
    }
    walk(path.join(__dirname, '..', 'src'))
    // StringKey literals in tutorialCards.ts and ternaries (hud.place1/2/3) are caught by the 2nd regex.
    expect(used.size).toBeGreaterThan(10)
    for (const k of used) expect(keys).toContain(k)
  })

  it('ability ready tooltips are short uppercase CTAs', () => {
    expect(STRINGS['ability.throw'].en).toBe('THROW')
    expect(STRINGS['ability.throw'].es).toBe('LANZAR')
    expect(STRINGS['ability.throw'].pt).toBe('LANÇAR')
    expect(STRINGS['ability.drop'].en).toBe('DROP')
    expect(STRINGS['ability.drop'].es).toBe('SOLTAR')
    expect(STRINGS['ability.drop'].pt).toBe('SOLTAR')
    expect(STRINGS['ability.throw.short'].en).toBe('THROW')
    expect(STRINGS['ability.throw.short'].es).toBe('LANZAR')
    expect(STRINGS['ability.throw.short'].pt).toBe('LANÇAR')
    expect(STRINGS['ability.drop.short'].en).toBe('DROP')
    expect(STRINGS['ability.drop.short'].es).toBe('SOLTAR')
    expect(STRINGS['ability.drop.short'].pt).toBe('SOLTAR')
  })
})