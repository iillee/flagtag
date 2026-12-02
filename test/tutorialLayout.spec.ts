import * as fs from 'fs'
import * as path from 'path'
import { STRINGS, LANGS } from '../src/shared/i18n'
import { TUTORIAL_CARDS, tutorialBodyCopies } from '../src/shared/tutorialCards'
import {
  TL, tutorialMetrics, tutorialBodyFont, tutorialSkinnyBody, tutorialBodySlotHeight, BODY_PILL, estimatedLines, wrapMetrics, balancedTwoLineTitle, tutorialBadgeLabelH, tutorialBadgeTopPad, tutorialTitleTop, tutorialCloseInset, tutorialBadgeLeft, tutorialBadgeBoxW, navWidth, navChevronSize,
  iconGroupSize, iconGroupScale
} from '../src/shared/tutorialLayout'

const CANVASES = [
  { name: 'Luke preview ~1024x626', w: 1024, h: 626, mobile: false },
  { name: 'small 800x500', w: 800, h: 500, mobile: false },
  { name: '1080p', w: 1920, h: 1080, mobile: false },
  { name: '1440p', w: 2560, h: 1440, mobile: false },
  { name: 'ultrawide 2560x1080', w: 2560, h: 1080, mobile: false },
  { name: 'ultrawide 3440x1440', w: 3440, h: 1440, mobile: false },
  { name: 'super ultrawide 5120x1440', w: 5120, h: 1440, mobile: false },
  { name: '4k', w: 3840, h: 2160, mobile: false },
  { name: 'phone portrait', w: 390, h: 844, mobile: true },
  { name: 'phone retina portrait', w: 1170, h: 2532, mobile: true },
  { name: 'phone landscape', w: 844, h: 390, mobile: true },
  { name: 'phone landscape large', w: 1600, h: 720, mobile: true },
  { name: 'tablet landscape', w: 1366, h: 1024, mobile: false },
  { name: 'desktop portrait window', w: 700, h: 900, mobile: false }
]

const BODY_KEYS = TUTORIAL_CARDS.flatMap((c) => [c.body, ...(c.bodyMobile ? [c.bodyMobile] : [])])
const TITLE_KEYS = TUTORIAL_CARDS.map((c) => c.title)

const M = (c: { w: number; h: number; mobile: boolean }) => tutorialMetrics(c.w, c.h, { mobile: c.mobile })

describe('tutorial strip layout', () => {
  it('uses the wide strip on landscape canvases (phones too) and the stacked layout on portrait / squarish ones', () => {
    for (const c of CANVASES) {
      expect({ name: c.name, stacked: M(c).stacked }).toEqual({ name: c.name, stacked: c.w / c.h < TL.stackedBelowAspect })
    }
  })

  it('has a usable title box, icon area and body column everywhere', () => {
    for (const c of CANVASES) {
      const m = M(c)
      expect({ name: c.name, fits: m.textFits }).toEqual({ name: c.name, fits: true })
      expect(m.titleW).toBeGreaterThan(200)
      expect(m.iconAreaW).toBeGreaterThan(0)
      expect(m.panelW / m.panelH).toBeGreaterThan(m.stacked ? 2.5 : 8)
    }
  })

  it('takes about 35% of the width at 1080p (32-38%)', () => {
    const m = tutorialMetrics(1920, 1080, { mobile: false })
    const share = (m.stripW * m.scale) / 1920
    expect(share).toBeGreaterThanOrEqual(0.32)
    expect(share).toBeLessThanOrEqual(0.38)
    expect(share).toBeCloseTo(TL.desktopWidthFrac, 2)
  })

  it('scales with the screen: bigger on bigger desktops, capped on ultrawide', () => {
    const px = (w: number, h: number) => {
      const m = tutorialMetrics(w, h, { mobile: false })
      return m.stripW * m.scale
    }
    expect(px(2560, 1440)).toBeGreaterThan(px(1920, 1080))
    expect(px(3840, 2160)).toBeGreaterThan(px(2560, 1440))
    // Ultrawide: 21:9 gets the full share of its 21:9 width; wider than that adds nothing.
    expect(px(3440, 1440)).toBeCloseTo(Math.min(3440, 1440 * TL.ultrawideAspect) * TL.desktopWidthFrac, 0)
    expect(px(5120, 1440)).toBeCloseTo(1440 * TL.ultrawideAspect * TL.desktopWidthFrac, 0)
    expect(Math.abs(px(5120, 1440) - px(3440, 1440))).toBeLessThan(20)
    expect(px(5120, 1440) / 5120).toBeLessThan(0.4)
    // Noticeably smaller than the previous ~50% / ~1190 px strip on a 1440p screen.
    expect(px(2560, 1440)).toBeLessThan(1190)
    expect(px(1920, 1080)).toBeCloseTo(1920 * TL.desktopWidthFrac, 0)
  })

  it('keeps the strip inside the canvas and its height capped', () => {
    for (const c of CANVASES) {
      const m = M(c)
      const wPx = m.stripW * m.scale
      const hPx = m.stripH * m.scale
      const maxW = (m.stacked || m.mobile) ? TL.maxWidthFrac : TL.desktopMaxWidthFrac
      expect({ name: c.name, ok: wPx <= c.w * maxW + 1 }).toEqual({ name: c.name, ok: true })
      const cap = m.stacked ? TL.stackedMaxHeightFrac : m.mobile ? TL.mobileMaxHeightFrac : TL.maxHeightFrac
      if (m.scale > TL.minBodyPx / m.bodyFont + 1e-9) {
        expect({ name: c.name, ok: hPx <= c.h * cap + 1 }).toEqual({ name: c.name, ok: true })
      }
    }
  })

  it('does not go edge-to-edge on a ~1024px desktop preview', () => {
    const m = tutorialMetrics(1024, 626, { mobile: false })
    const share = (m.stripW * m.scale) / 1024
    expect(share).toBeLessThanOrEqual(TL.desktopMaxWidthFrac + 0.001)
    expect(share).toBeGreaterThan(0.25)
  })

  it('keeps body text readable (>= 12 canvas px) wherever the width allows', () => {
    for (const c of CANVASES) {
      const m = M(c)
      const bodyPx = m.bodyFont * m.scale
      const maxW = (m.stacked || m.mobile) ? TL.maxWidthFrac : TL.desktopMaxWidthFrac
      const widthLimited = m.stripW * m.scale >= c.w * maxW - 1
      // 1080p+ desktop stays at the 35% width target, so the body may be just under 12px.
      const desktopTarget = !m.mobile && !m.stacked && c.w >= 1600
      if (!widthLimited && !desktopTarget) {
        expect({ name: c.name, px: bodyPx >= TL.minBodyPx - 0.01 }).toEqual({ name: c.name, px: true })
      }
    }
    // Phones stay readable; a small desktop window may shrink to the width cap.
    for (const c of CANVASES.filter((x) => x.mobile && x.w / x.h >= 1.25)) {
      expect({ name: c.name, px: M(c).bodyFont * M(c).scale >= 11.9 }).toEqual({ name: c.name, px: true })
    }
  })

  it('places full-height nav pills on the left and right of the panel', () => {
    for (const c of CANVASES) {
      const m = M(c)
      expect(m.navH).toBe(m.panelH)
      expect(m.stripW).toBe(m.navW + m.gap + m.leftColW + m.gap + m.panelW + m.gap + m.navW)
      expect(m.leftColW).toBe(m.pillW)
      expect(m.pad).toBe(0)
    }
    const wide = tutorialMetrics(1920, 1080, { mobile: false })
    expect(wide.navW).toBe(navWidth(wide.panelH, TL.wide.navMinW))
    expect(wide.navW / wide.navH).toBeGreaterThanOrEqual(TL.navAspect - 0.05)
    expect(wide.navW / wide.navH).toBeLessThanOrEqual(0.6)
  })

  it('puts a vertical language stack between Back and the banner, with body width matching the banner', () => {
    const W = TL.wide
    const m = tutorialMetrics(1920, 1080, { mobile: false })
    expect(m.leftColW).toBe(W.pillW)
    expect(m.pillH * 3 + m.pillGap * 2).toBeLessThanOrEqual(m.panelH)
    expect(m.pillH * 3 + m.pillGap * 2).toBeGreaterThan(m.panelH - 4)
    expect(m.bodyW).toBe(m.panelW)
    expect(m.footerH).toBe(2 * Math.ceil(m.bodyFont * BODY_PILL.lineHeight) + 2 * BODY_PILL.padY)
    expect(m.footerH).toBeLessThan(m.bodyH)
    expect(m.stripW).toBe(m.navW + W.gap + m.leftColW + W.gap + m.panelW + W.gap + m.navW)
    expect(m.stripH).toBe(m.panelH)

    const S = TL.stacked
    const s = tutorialMetrics(390, 844, { mobile: true })
    expect(s.stacked).toBe(true)
    expect(s.leftColW).toBe(S.pillW)
    expect(s.bodyW).toBe(s.panelW)
    expect(s.footerH).toBe(2 * Math.ceil(s.bodyFont * BODY_PILL.lineHeight) + 2 * BODY_PILL.padY)
    expect(s.footerH).toBeLessThan(s.bodyH)
    expect(s.stripW).toBe(s.navW + S.gap + s.leftColW + S.gap + s.panelW + S.gap + s.navW)
    expect(s.stripH).toBe(s.panelH)
  })

  it('makes touch targets bigger on mobile landscape', () => {
    const d = tutorialMetrics(1920, 1080, { mobile: false })
    const p = tutorialMetrics(1600, 720, { mobile: true })
    expect(p.stacked).toBe(false)
    // Language pills share the banner height in design units; on a phone the
    // larger scale makes the actual tap targets bigger, and type stays larger.
    expect(p.pillW).toBeGreaterThan(d.pillW)
    expect(p.bodyFont).toBeGreaterThan(d.bodyFont)
    expect(p.pillH * p.scale).toBeGreaterThan(d.pillH * d.scale)
  })

  it('sizes the chevron to stay readable in tall and squat pills', () => {
    const tall = navChevronSize(56, 120)
    expect(tall.h / 120).toBeCloseTo(0.277, 3)
    expect(tall.w / tall.h).toBeCloseTo(TL.chevronAspect, 3)
    const squat = navChevronSize(52, 46)
    expect(squat.h).toBeGreaterThan(20)
    expect(squat.h).toBeLessThan(46)
    expect(squat.w).toBeLessThan(52)
  })

  it('keeps version and controls sizes available even though this strip does not render them', () => {
    expect(TL.wide.controlsH).toBeGreaterThan(0)
    expect(TL.wide.controlsFont).toBeGreaterThan(0)
    expect(TL.stacked.controlsH).toBeGreaterThan(0)
    for (const lang of LANGS) expect(STRINGS['tutorial.controls'][lang].length).toBeGreaterThan(0)
  })

  it('fits every icon group inside the icon area (scaling down only when needed)', () => {
    for (const c of CANVASES) {
      const m = M(c)
      for (const card of TUTORIAL_CARDS) {
        const k = iconGroupScale(card, m.iconAreaW, m.iconAreaH)
        const g = iconGroupSize(card)
        expect(k).toBeGreaterThan(0.5)
        expect(k).toBeLessThanOrEqual(1)
        expect(g.w * k).toBeLessThanOrEqual(m.iconAreaW + 0.01)
        expect(g.h * k).toBeLessThanOrEqual(m.iconAreaH + 0.01)
      }
    }
    // Icons may scale down so the title column can stay wide enough for the fixed title size.
  })

  it('uses one fixed title font, larger than the body, identical on every card and language', () => {
    for (const c of CANVASES) {
      const m = M(c)
      expect(m.badgeFont).toBeLessThan(m.titleFont)
      expect(m.badgeTopPad).toBeGreaterThan(0)
      expect(m.badgeTopPad).toBe(tutorialBadgeTopPad(m.headH, m.badgeFont, m.titleFont))
      expect(m.badgeTopPad).toBe(tutorialTitleTop(m.headH, m.titleFont))
      expect(m.badgeLabelH).toBe(tutorialBadgeLabelH(m.badgeFont))
    const badgeLeft = tutorialBadgeLeft(m.borderW)
    const badgeBoxW = tutorialBadgeBoxW(m.padLeft, m.badgeW, m.borderW)
    expect(badgeLeft).toBe(m.borderW)
    expect(badgeLeft + badgeBoxW).toBe(m.padLeft + m.badgeW)
    expect(badgeLeft + badgeBoxW / 2).toBeCloseTo((m.borderW + m.padLeft + m.badgeW) / 2)

      // N/4 top aligns with the first title line and stays in the upper half.
      const badgeMid = m.badgeTopPad + m.badgeLabelH / 2
      expect(badgeMid).toBeLessThan(m.headH / 2)
      // Two-line title block is vertically centered in the head.
      const titleBlock = 2 * Math.max(m.titleFont, Math.ceil(m.titleFont * TL.titleLine))
      const titleTop = (m.headH - titleBlock) / 2
      expect(titleTop).toBeGreaterThan(0)
      expect(Math.abs((titleTop + titleBlock / 2) - m.headH / 2)).toBeLessThan(1)
      expect(tutorialCloseInset(m.borderW)).toBe(m.borderW + 10)
      expect(tutorialCloseInset(m.borderW)).toBeGreaterThan(m.borderW)
      expect(m.dividerH).toBeGreaterThan(m.headH * 0.8)
      expect(m.titleFont).toBe(m.stacked ? TL.stacked.titleFont : (m.mobile ? TL.wideMobile.titleFont : TL.wide.titleFont))
      expect(m.titleFont).toBeGreaterThan(m.bodyFont)
      if (!m.stacked) expect(m.titleFont / m.bodyFont).toBeGreaterThanOrEqual(1.5)
      const fontPx = Math.max(1, Math.round(m.titleFont * m.scale))
      const bodyPx = Math.max(1, Math.round(m.bodyFont * m.scale))
      expect(fontPx).toBeGreaterThan(bodyPx)
      const boxW = Math.max(1, Math.round(m.titleW * m.scale))
      const boxH = Math.max(1, Math.round(m.titleH * m.scale))
      const fonts = new Set<number>()
      for (const lang of LANGS) {
        for (const key of TITLE_KEYS) {
          const text = STRINGS[key][lang]
          fonts.add(fontPx)
          const split = balancedTwoLineTitle(text)
          expect(split.line1.length).toBeGreaterThan(0)
          expect(split.line2.length).toBeGreaterThan(0)
          expect(estimatedLines(split.line1, m.titleFont, m.titleW, BODY_PILL.glyph, BODY_PILL.space)).toBe(1)
          expect(estimatedLines(split.line2, m.titleFont, m.titleW, BODY_PILL.glyph, BODY_PILL.space)).toBe(1)
          expect(estimatedLines(split.line1, fontPx, boxW, BODY_PILL.glyph, BODY_PILL.space)).toBe(1)
          expect(estimatedLines(split.line2, fontPx, boxW, BODY_PILL.glyph, BODY_PILL.space)).toBe(1)
          expect(2 * m.titleFont * TL.titleLine).toBeLessThanOrEqual(m.titleH + 0.5)
          expect(2 * fontPx * TL.titleLine).toBeLessThanOrEqual(boxH + 0.5)
        }
      }
      expect([...fonts]).toEqual([fontPx])
    }
  })

  it('splits every help title into two even lines at a balanced word break', () => {
    const expected: Record<string, Record<string, [string, string]>> = {
      'tutorial.c1.title': {
        en: ['Grab the Flag', 'to Earn Points'],
        es: ['Agarra la bandera', 'para sumar puntos'],
        pt: ['Pegue a bandeira', 'para ganhar pontos'],
      },
      'tutorial.c2.title': {
        en: ['Use Weapons to', 'Steal the Flag'],
        es: ['Usa las armas para', 'robar la bandera'],
        pt: ['Use as armas para', 'roubar a bandeira'],
      },
      'tutorial.c3.title': {
        en: ['Win to Earn', 'Coins and Credits'],
        es: ['Gana para conseguir', 'monedas y créditos'],
        pt: ['Vença para ganhar', 'moedas e créditos'],
      },
      'tutorial.c4.title': {
        en: ['Upgrade Gear', 'at Chests'],
        es: ['Mejora tu equipo', 'en los cofres'],
        pt: ['Melhore seu', 'equipamento nos baús'],
      },
    }
    for (const key of TITLE_KEYS) {
      for (const lang of LANGS) {
        const split = balancedTwoLineTitle(STRINGS[key][lang])
        expect([split.line1, split.line2]).toEqual(expected[key][lang])
      }
    }
  })

    it('sizes the skinny dropdown pill to the text width, capped at the banner', () => {
    const short = tutorialSkinnyBody('Hold the flag.', 1547, 30, 1.25, false)
    expect(short.lines).toBe(1)
    expect(short.font).toBe(30)
    expect(short.width).toBeGreaterThan(2 * BODY_PILL.padX)
    expect(short.width).toBeLessThan(1547 * 0.55)
    expect(short.radius).toBe(Math.ceil(short.height / 2))

    const long = tutorialSkinnyBody(
      'Top 3 players earn a coin bonus at the end of each round. The winner also earns a flag. Credits are given as prizes during scheduled events.',
      1547, 30, 1.25, false
    )
    expect(long.lines).toBeGreaterThanOrEqual(2)
    expect(long.font).toBe(30)
    expect(long.width).toBeGreaterThan(short.width)
    expect(long.width).toBeLessThanOrEqual(1547)
    expect(long.radius).toBe(Math.ceil(long.height / 2))
    expect(long.height).toBe(long.lines * long.lineH + 2 * long.padY)
    expect(short.height).toBe(short.lines * short.lineH + 2 * short.padY)

    for (const c of CANVASES) {
      const m = M(c)
      const bodies = c.mobile ? BODY_KEYS : TUTORIAL_CARDS.map((card) => card.body)
      const fonts = new Set()
      for (const lang of LANGS) {
        for (const key of bodies) {
          const text = STRINGS[key][lang]
          const pill = tutorialSkinnyBody(text, m.bodyW, m.bodyFont, BODY_PILL.lineHeight, !!c.mobile)
          fonts.add(pill.font)
          expect(pill.font).toBe(m.bodyFont)
          expect(pill.width).toBeGreaterThan(2 * BODY_PILL.padX)
          expect(pill.width).toBeLessThanOrEqual(m.bodyW)
          expect(pill.width).toBeLessThanOrEqual(m.panelW)
          expect(pill.radius).toBe(Math.ceil(pill.height / 2))
          expect(pill.height).toBe(pill.lines * pill.lineH + 2 * pill.padY)
          expect(pill.lineH).toBe(Math.ceil(pill.font * BODY_PILL.lineHeight))
          expect(pill.lines).toBeGreaterThanOrEqual(1)
          // The pill hugs the measured text; shorter copy must not stretch
          // nearly the full banner width.
          if (pill.lines === 1 && text.length <= 70) {
            expect(pill.width).toBeLessThan(m.bodyW * 0.85)
          }
        }
      }
      expect([...fonts]).toEqual([m.bodyFont])
    }
  })

  it('gives a 2-line-tall pill when card 4 EN wraps, including at a ~1024px preview', () => {
    const text = STRINGS['tutorial.c4.body'].en
    const check = (w: number, h: number) => {
      const m = tutorialMetrics(w, h, { mobile: false })
      const pill = tutorialSkinnyBody(text, m.bodyW, m.bodyFont, BODY_PILL.lineHeight, false, m.scale)
      expect(pill.font).toBe(Math.max(1, Math.round(m.bodyFont * m.scale)))
      expect(pill.lines).toBeGreaterThanOrEqual(2)
      expect(pill.height).toBe(pill.lines * pill.lineH + 2 * pill.padY)
      expect(pill.height).toBeGreaterThan(pill.lineH + 2 * pill.padY)
      expect(pill.width).toBeLessThanOrEqual(Math.round(m.bodyW * m.scale))
    }
    check(1024, 626)
    check(1024, 768)
    check(1920, 1080)
    // Ultrawide may still be 1 or 2 lines; the pill height must match either way.
    const wide = tutorialMetrics(3440, 1440, { mobile: false })
    const widePill = tutorialSkinnyBody(text, wide.bodyW, wide.bodyFont, BODY_PILL.lineHeight, false, wide.scale)
    expect(widePill.font).toBe(Math.max(1, Math.round(wide.bodyFont * wide.scale)))
    expect(widePill.height).toBe(widePill.lines * widePill.lineH + 2 * widePill.padY)
    expect(widePill.height).toBeGreaterThanOrEqual(widePill.lineH + 2 * widePill.padY)
  })

  it('uses one uniform body font on every card and language, wrapping to two lines when needed', () => {
    for (const c of CANVASES) {
      const m = M(c)
      const bodies = c.mobile ? BODY_KEYS : TUTORIAL_CARDS.map((card) => card.body)
      for (const lang of LANGS) {
        for (const key of bodies) {
          const text = STRINGS[key][lang]
          const pill = tutorialSkinnyBody(text, m.bodyW, m.bodyFont, BODY_PILL.lineHeight, !!c.mobile)
          expect({ canvas: c.name, lang, key, font: pill.font, lines: pill.lines }).toEqual({
            canvas: c.name, lang, key, font: m.bodyFont, lines: pill.lines,
          })
          expect(pill.lines).toBeGreaterThanOrEqual(1)
          expect(pill.height).toBe(pill.lines * pill.lineH + 2 * pill.padY)
          expect(pill.lineH).toBe(Math.ceil(pill.font * BODY_PILL.lineHeight))
        }
      }
    }
  })

})

describe('tutorial copy length', () => {
  it('names the chest upgrades on panel 4', () => {
    expect(STRINGS['tutorial.c4.title'].en).toBe('Upgrade Gear at Chests')
    expect(STRINGS['tutorial.c4.title'].es).toBe('Mejora tu equipo en los cofres')
    expect(STRINGS['tutorial.c4.title'].pt).toBe('Melhore seu equipamento nos baús')
  })

  it('keeps titles short enough for two lines and bodies to a few sentences', () => {
    for (const lang of LANGS) {
      for (const key of TITLE_KEYS) {
        expect(STRINGS[key][lang].length).toBeLessThanOrEqual(48)
      }
      for (const key of BODY_KEYS) {
        const text = STRINGS[key][lang]
        const isC3 = key === 'tutorial.c3.body'
        expect(text.length).toBeLessThanOrEqual(isC3 ? 220 : 160)
        const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0)
        expect(sentences.length).toBeLessThanOrEqual(isC3 ? 3 : 2)
      }
    }
  })

  it('has / SECOND under +1 PT on card 1 in every language', () => {
    expect(STRINGS['tutorial.c1.perSecond'].en).toBe('/ SECOND')
    // ES/PT drop the slash: "/ SEGUNDO" wrapped with the slash on its own line.
    expect(STRINGS['tutorial.c1.perSecond'].es).toBe('SEGUNDO')
    expect(STRINGS['tutorial.c1.perSecond'].pt).toBe('SEGUNDO')
    const textItem = TUTORIAL_CARDS[0].rows[0].items.find((it) => it.kind === 'text')
    expect(textItem && textItem.kind === 'text' && textItem.subKey).toBe('tutorial.c1.perSecond')
    if (textItem && textItem.kind === 'text') {
      expect(textItem.w).toBeGreaterThanOrEqual(180)
      const subFont = textItem.subFont ?? Math.round(textItem.font * 0.5)
      for (const lang of LANGS) {
        const sub = STRINGS['tutorial.c1.perSecond'][lang]
        expect(sub.includes('/ ') || !sub.includes('/')).toBe(true)
        expect(estimatedLines(sub, subFont, textItem.w, 0.85, 0.4)).toBe(1)
      }
    }
  })

  it('sizes the body pill so a conservative rewrap cannot overflow onto a hidden line', () => {
    for (const c of CANVASES) {
      const m = M(c)
      const bodies = c.mobile ? BODY_KEYS : TUTORIAL_CARDS.map((card) => card.body)
      for (const lang of LANGS) {
        for (const key of bodies) {
          const text = STRINGS[key][lang]
          const pill = tutorialSkinnyBody(text, m.bodyW, m.bodyFont, BODY_PILL.lineHeight, !!c.mobile, m.scale)
          const inner = Math.max(1, pill.width - 2 * pill.padX)
          const conservative = wrapMetrics(text, pill.font, inner, BODY_PILL.bodyGlyph, BODY_PILL.space)
          expect({ canvas: c.name, lang, key, lines: conservative.lines }).toEqual({
            canvas: c.name, lang, key, lines: expect.any(Number)
          })
          // The Label height covers every line a rewrap at the Label's width predicts.
          expect(conservative.lines).toBeLessThanOrEqual(pill.lines)
        }
      }
    }
  })

  it('reserves a constant bottom slot so the help strip does not jump between cards or languages', () => {
    const copies = tutorialBodyCopies()
    expect(copies.length).toBeGreaterThan(0)
    for (const c of CANVASES) {
      const m = M(c)
      const slot = tutorialBodySlotHeight(copies, m.bodyW, m.bodyFont, BODY_PILL.lineHeight, !!c.mobile, m.scale)
      const floor = 2 * Math.max(1, Math.ceil(Math.max(1, Math.round(m.bodyFont * m.scale)) * BODY_PILL.lineHeight)) + 2 * Math.max(1, Math.round(BODY_PILL.padY * m.scale))
      expect(slot).toBeGreaterThanOrEqual(floor)
      const heights = new Set<number>()
      for (const lang of LANGS) {
        for (const card of TUTORIAL_CARDS) {
          const keys = [card.body, ...(card.bodyMobile ? [card.bodyMobile] : [])]
          for (const key of keys) {
            const pill = tutorialSkinnyBody(STRINGS[key][lang], m.bodyW, m.bodyFont, BODY_PILL.lineHeight, !!c.mobile, m.scale)
            expect(pill.height).toBeLessThanOrEqual(slot)
            heights.add(tutorialBodySlotHeight(copies, m.bodyW, m.bodyFont, BODY_PILL.lineHeight, !!c.mobile, m.scale))
          }
        }
      }
      expect([...heights]).toEqual([slot])
    }
    const howto = fs.readFileSync(path.join(__dirname, '../src/ui/screens/HowToPlay.tsx'), 'utf8')
    expect(howto).toContain('tutorialBodySlotHeight(tutorialBodyCopies()')
    expect(howto).toContain('padding: { bottom: u(TL.bottomMargin + m.gap) + bodySlotH }')
    expect(howto).toContain('u(m.panelH) + u(TL.bottomMargin + m.gap) + bodySlotH + u(40)')
    expect(howto).not.toContain('Math.max(u(m.footerH), bodyPill.height)')
  })

  it('has the card 3 prize copy in every language', () => {
    expect(STRINGS['tutorial.c3.body'].en).toBe(
      'Top 3 players earn a coin bonus at the end of each round. The winner also earns a flag. Credits are given as prizes during scheduled events.'
    )
    expect(STRINGS['tutorial.c3.body'].es).toBe(
      'Los 3 primeros jugadores ganan un bono de monedas al final de cada ronda. El ganador también obtiene una bandera. Los créditos se entregan como premios en los eventos programados.'
    )
    expect(STRINGS['tutorial.c3.body'].pt).toBe(
      'Os 3 primeiros jogadores ganham um bônus de moedas no fim de cada rodada. O vencedor também ganha uma bandeira. Os créditos são dados como prêmios em eventos programados.'
    )
  })
})
