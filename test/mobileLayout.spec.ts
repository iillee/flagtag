import * as fs from 'fs'
import * as path from 'path'
import { STRINGS, LANGS } from '../src/shared/i18n'
import { MOBILE_NATIVE, mobileNativeBox, mobileActionStack, mobileHelpDock } from '../src/shared/mobileLayout'
import { glyphAdvance, textWidthEm, textWidthPx, fitTextBox } from '../src/shared/textMetrics'
import { tutorialMetrics } from '../src/shared/tutorialLayout'

/** Canvas sizes a landscape phone can report (the scene canvas is ~1.5 screen px per canvas px). */
const PHONES = [
  { name: 'Luke Android 1616x720', w: 1616, h: 720 },
  { name: 'phone 2367x1042 -> ~1578x695', w: 1578, h: 695 },
  { name: '16:9 phone 1280x720', w: 1280, h: 720 },
  { name: 'phone landscape 844x390', w: 844, h: 390 },
  { name: 'short wide 1600x480', w: 1600, h: 480 },
  { name: 'tablet landscape 1366x1024', w: 1366, h: 1024 }
]
const HUD_T = 1.2 * 0.8
const HUD_BOTTOM = (45 + 68) * HUD_T
const AB_REQUESTED = 68 * 2.142 * 0.82

describe('mobile action stack (boomerang + banana above jump)', () => {
  test.each(PHONES)('$name: centred on the jump button, boomerang under banana, jump unobstructed', ({ h }) => {
    const n = mobileNativeBox(h)
    const s = mobileActionStack(h, AB_REQUESTED, HUD_BOTTOM)
    // centre of each slot sits on the jump centre line (jump is the anchor)
    expect(Math.abs(s.right + s.size / 2 - n.jumpCenterRight)).toBeLessThanOrEqual(1)
    // boomerang directly above jump, banana above the boomerang, with a gap each time
    expect(s.boomerangBottom).toBeGreaterThanOrEqual(n.jumpTop + s.gap - 1)
    expect(s.trapBottom).toBeGreaterThanOrEqual(s.boomerangBottom + s.size + s.gap - 1)
    // banana stays under the top HUD
    expect(h - (s.trapBottom + s.size)).toBeGreaterThanOrEqual(HUD_BOTTOM)
    expect(s.topClearance).toBeGreaterThanOrEqual(HUD_BOTTOM)
    expect(s.size).toBeGreaterThanOrEqual(AB_REQUESTED * 0.5 - 1)
  })

  test('keeps full-size buttons on a normal 720-high phone, shrinks only when short', () => {
    expect(mobileActionStack(720, AB_REQUESTED, HUD_BOTTOM).size).toBe(Math.round(AB_REQUESTED))
    expect(mobileActionStack(390, AB_REQUESTED, HUD_BOTTOM).size).toBeLessThan(Math.round(AB_REQUESTED))
  })

  test('Luke screenshot numbers: jump centre ~186 right / ~123 up at canvas height 720', () => {
    const n = mobileNativeBox(720)
    expect(Math.round(n.jumpCenterRight)).toBeGreaterThanOrEqual(184)
    expect(Math.round(n.jumpCenterRight)).toBeLessThanOrEqual(188)
    expect(Math.round(n.jumpCenterBottom)).toBeGreaterThanOrEqual(121)
    expect(Math.round(n.jumpCenterBottom)).toBeLessThanOrEqual(125)
    expect(n.bottomGap).toBe(45)
  })
})

describe('mobile help strip dock (between emote and jump, at the bottom)', () => {
  test.each(PHONES)('$name: strip fits the free band with a bottom gap', ({ w, h }) => {
    const dock = mobileHelpDock(w, h)
    const n = mobileNativeBox(h)
    const m = tutorialMetrics(w, h, { mobile: true, maxStripW: dock.maxStripW })
    if (m.stacked) return // portrait-like canvases keep the stacked layout
    const stripPx = m.stripW * m.scale
    expect(stripPx).toBeLessThanOrEqual(dock.maxStripW + 0.5)
    // left edge clear of the emote button, right edge clear of the jump button
    expect(dock.padLeft).toBeGreaterThanOrEqual(n.emoteRight)
    expect(dock.padRight).toBeGreaterThanOrEqual(n.jumpLeft)
    // centred in that band
    const left = dock.padLeft + (dock.maxStripW - stripPx) / 2
    expect(left + stripPx).toBeLessThanOrEqual(w - n.jumpLeft + 0.5)
    expect(left).toBeGreaterThanOrEqual(n.emoteRight - 0.5)
    expect(dock.bottomGap).toBe(n.bottomGap)
    // still readable: body text >= 13 canvas px on a normal phone canvas (720 high), >= 10 on tiny ones
    expect(m.bodyFont * m.scale).toBeGreaterThanOrEqual(h >= 600 && h <= 800 ? 13 : 10)
  })

  test('strip is only scaled down enough to fit (slightly smaller than the old 90%-of-width strip)', () => {
    const dock = mobileHelpDock(1616, 720)
    const before = tutorialMetrics(1616, 720, { mobile: true })
    const after = tutorialMetrics(1616, 720, { mobile: true, maxStripW: dock.maxStripW })
    expect(after.scale).toBeLessThan(before.scale)
    expect(after.scale / before.scale).toBeGreaterThan(0.7)
  })

  test('desktop and the stacked layout ignore maxStripW', () => {
    for (const [w, h] of [[1920, 1080], [2560, 1440], [3440, 1440], [1024, 626]]) {
      const base = tutorialMetrics(w, h, { mobile: false })
      const capped = tutorialMetrics(w, h, { mobile: false, maxStripW: 50 })
      expect(capped.scale).toBe(base.scale)
    }
    const base = tutorialMetrics(390, 844, { mobile: true })
    expect(tutorialMetrics(390, 844, { mobile: true, maxStripW: 50 }).scale).toBe(base.scale)
  })
})

describe('Interstate text metrics', () => {
  test('known widths from the TTF', () => {
    // Sum of advances, no kerning (PIL with kerning reads 3.568 / 2.954 / 1.99), so never narrower than the real text.
    expect(textWidthEm('Pontos:')).toBeGreaterThanOrEqual(3.568)
    expect(textWidthEm('Pontos:')).toBeLessThan(3.7)
    expect(textWidthEm('Score:')).toBeGreaterThanOrEqual(2.954)
    expect(textWidthEm('Score:')).toBeLessThan(3.1)
    expect(textWidthEm('3:01')).toBeGreaterThanOrEqual(1.99)
    expect(textWidthEm('3:01')).toBeLessThan(2.1)
    expect(glyphAdvance('Ç'.charCodeAt(0), true)).toBeGreaterThan(500)
  })

  test('HUD score label box is wide enough for the real text in every language', () => {
    const font = 32 * HUD_T
    for (const lang of LANGS) {
      const label = STRINGS['hud.score'][lang]
      expect(textWidthPx(label, font)).toBeGreaterThan(textWidthEm(label) * font)
    }
    // the clipped case from the Android screenshot: Pontos: at 30.7px is ~110px of text
    expect(textWidthPx('Pontos:', font)).toBeGreaterThanOrEqual(Math.ceil(3.568 * font))
  })
})

describe('mobile text audit (Interstate, canvas 1616x720 and 1280x720)', () => {
  const fill = (s: string, vars: Record<string, string | number>) => Object.keys(vars).reduce((acc, k) => acc.split('{' + k + '}').join(String(vars[k])), s)
  const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8')

  test('fitTextBox is one line tall and never narrower than the glyphs', () => {
    const b = fitTextBox('Pontos:', 30.72, true)
    expect(b.width).toBeGreaterThanOrEqual(Math.ceil(3.568 * 30.72))
    expect(b.height).toBe(Math.ceil(30.72 * 1.25))
    expect(fitTextBox('0', 30.72, true, 38).width).toBe(38)
  })

  test('the old fixed 420px earned panel was too narrow in ES/PT (why it now grows)', () => {
    const rows = [
      ...LANGS.map((l) => fill(STRINGS['hud.holdTime'][l], { n: 25 })),
      ...LANGS.map((l) => fill(STRINGS['hud.place3'][l], { n: 25 }))
    ]
    const widest = Math.max(...rows.map((r) => fitTextBox(r, 34, false).width))
    expect(widest).toBeGreaterThan(420 - 48)
    // ...and the new panel formula in ui.tsx covers it
    const earnedPanelW = Math.max(420, widest + 48 + 12)
    expect(widest + 48).toBeLessThanOrEqual(earnedPanelW)
    expect(read('src/ui.tsx')).toContain('width: mobile ? earnedPanelW : S(320)')
    expect(read('src/ui.tsx')).toContain('Math.round(earnedPanelW / 2)')
  })

  test.each([1616, 1280])('round-end title fits the splash panel at canvas width %i (15-char name, all languages)', (cw) => {
    for (const l of LANGS) {
      const title = fill(STRINGS['hud.wins'][l], { name: 'AdventureLand12' })
      const panel = Math.min(Math.round(cw * 0.92), Math.max(Math.round(cw * 0.4), fitTextBox(title, 42, true).width + 48 + 16))
      expect(fitTextBox(title, 42, true).width + 48).toBeLessThanOrEqual(panel)
    }
  })

  test('chest cards: every item name and music author fits one line in the mobile card', () => {
    const MS = 1.5 * 0.85
    const m = (v: number) => Math.round(v * MS)
    const panel = m(600)
    const card = Math.floor((panel - (m(8) * 3 + m(20) * 2)) / 4)
    const inner = card - 2 * m(8)
    const up = read('src/shared/upgrades.ts')
    const labels = [...up.matchAll(/label: '([^']+)'/g)].map((x) => x[1])
    const authors = [...up.matchAll(/author: '([^']+)'/g)].map((x) => x[1]).filter((a) => a !== 'string')
    expect(labels.length).toBeGreaterThan(6)
    for (const label of labels) expect(textWidthEm(label, true) * m(18)).toBeLessThanOrEqual(inner)
    for (const a of authors) expect(textWidthEm(a, false) * m(14)).toBeLessThanOrEqual(inner)
    expect(read('src/ui/screens/ChestPopup.tsx')).toContain('const panelWidth = mobile ? m(600) : S(620)')
  })

  test('ability tooltips (LANÇAR / SOLTAR / THROW / DROP) get a fitted single-line label on mobile only', () => {
    const src = read('src/ui/components/AbilitySlot.tsx')
    expect(src).toContain("textWrap={mobile ? 'nowrap' : undefined}")
    expect(src).toContain("{ width: 'auto', height: g.labelH }")
  })
})

describe('wiring', () => {
  const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8')
  test('MobileLayout uses the stack helper and fixed-width HUD labels', () => {
    const src = read('src/ui/layouts/MobileLayout.tsx')
    expect(src).toContain('mobileActionStack(')
    expect(src).toContain('fitLabel(scoreLabelText')
    expect(src).not.toContain('right: 250')
    expect(src).not.toContain('bottom: 195')
  })
  test('HowToPlay only docks on mobile', () => {
    const src = read('src/ui/screens/HowToPlay.tsx')
    expect(src).toContain('const dock = mobile ? mobileHelpDock(cw, ch) : null')
    expect(src).toContain('const docked = dock !== null && !m.stacked')
  })
  test('native-control fractions are sane', () => {
    expect(MOBILE_NATIVE.jumpCenterRightFrac).toBeGreaterThan(MOBILE_NATIVE.jumpRadiusFrac)
  })
})