/**
 * Pure layout numbers for the tutorial strip (no SDK imports).
 *
 * Everything is in "design units" (the pixel size of the cropped art, see
 * shared/tutorialCards.ts). tutorialMetrics() returns ONE scale that maps the whole strip
 * to a share of the real canvas, so the strip, its text and its icons grow and shrink
 * together:
 *   - desktop: about 35% of the canvas width (of min(width, height * 21:9), so ultrawide is capped),
 *     and never more than desktopMaxWidthFrac on a small window
 *   - mobile landscape: about 90% of the width, capped to the free band between the Explorer's
 *     emote and jump buttons (opts.maxStripW) so the docked strip never overlaps them
 *   - portrait / squarish windows: the stacked layout at about 90% of the width
 *
 *   wide and stacked (same chrome):
 *     [ Back pill | EN/ES/PT stacked | composed panel + close X | Next pill ]
 *     [           |                  | body (hover / mobile tap) ]
 *
 * There is no outer grey strip behind this. The composed panel keeps its dark rounded
 * background and light-blue border. Body text is hidden until the pointer hovers the
 * banner (or the banner is tapped on mobile), then drops down under it without moving
 * the pills or language stack — room for it is kept as bottom padding, not in stripH.
 * EN/ES/PT are a vertical stack the height of the panel, between the Back pill and
 * the banner. Back is hidden on the first panel with its space kept, so the language
 * stack does not shift. DCL Labels do not
 * reserve height unless the Label (or a wrapper) has an explicit height, so every
 * text row has a fixed height in design units.
 */
import type { IconRow, TutorialCard } from './tutorialCards'

export const TL = {
  /** Desktop strip width as a share of min(canvasW, canvasH * ultrawideAspect). */
  desktopWidthFrac: 0.35,
  /** Ultrawide cap: widths beyond this aspect (21:9) do not make the strip any wider. */
  ultrawideAspect: 2.4,
  /** Mobile landscape / stacked strip width as a share of the canvas width. */
  mobileWidthFrac: 0.9,
  stackedWidthFrac: 0.9,
  /** The strip never takes more than this share of the canvas height. */
  maxHeightFrac: 0.3,
  mobileMaxHeightFrac: 0.5,
  stackedMaxHeightFrac: 0.5,
  /** Never scale below this (tiny windows). */
  minScale: 0.2,
  /** Small windows grow the strip until the body text is at least this many canvas px tall. */
  minBodyPx: 12,
  /**
   * Desktop cap: even with the readable boost, the strip stays at most this share of
   * the canvas width (so a small preview window does not go edge-to-edge).
   */
  desktopMaxWidthFrac: 0.58,
  /** Mobile / stacked cap, used with the readable boost. */
  maxWidthFrac: 0.94,
  /** Gap between the strip and the bottom edge of the screen (design units). */
  bottomMargin: 18,
  radius: 40,
  /** Under this canvas aspect (width / height) the stacked layout is used. */
  stackedBelowAspect: 1.25,
  /** Conservative average glyph width as a fraction of font size (sans-serif). */
  glyph: 0.62,
  titleLine: 1.15,
  /** Width / height of the side nav pills, from Luke's reference (~0.44:1). */
  navAspect: 0.44,
  /** Visual chevron aspect (width / height), not including the PNG's transparent padding. */
  chevronAspect: 122 / 221,
  /** Space between two icon rows (card 2): gap, line, gap. */
  rowGap: 8,
  rowLineH: 3,
  wide: {
    panelW: 1547,
    panelH: 184,
    pad: 12,
    gap: 14,
    navMinW: 88,
    panelRadius: 46,
    borderW: 6,
    padLeft: 38,
    badgeW: 100,
    badgeFont: 34,
    badgeTopPad: 6,
    dividerW: 3,
    dividerVPad: 10,
    titleGap: 24,
    titleW: 740,
    titleMaxFont: 54,
    titleMinFont: 22,
    /** Fixed title size for every card and language — about 2× body (30), matching the old short-title look. Independent of the dropdown/body font; never shrinks per card or language. titleW is wide enough for the longest ES/PT titles to wrap to 2 lines. */
    titleFont: 54,
    iconGap: 20,
    iconPadRight: 120,
    pillW: 96,
    pillH: 58,
    pillGap: 10,
    langFont: 28,
    bodyFont: 30,
    bodyLine: 1.25,
    bodyLines: 3,
    skipW: 160,
    skipH: 58,
    skipFont: 28,
    captionFont: 20,
    captionLine: 1.2,
    // Kept for a later home, not rendered in this strip.
    controlsH: 20,
    controlsFont: 13
  },
  /** Landscape phones: same layout as wide, with larger touch targets and text. */
  wideMobile: {
    panelW: 1547,
    panelH: 184,
    pad: 12,
    gap: 14,
    navMinW: 100,
    panelRadius: 46,
    borderW: 6,
    padLeft: 38,
    badgeW: 100,
    badgeFont: 34,
    badgeTopPad: 6,
    dividerW: 3,
    dividerVPad: 10,
    titleGap: 24,
    titleW: 740,
    titleMaxFont: 54,
    titleMinFont: 22,
    /** Same fixed title size as desktop; the title box is the same. Independent of the larger mobile body font. */
    titleFont: 54,
    iconGap: 20,
    iconPadRight: 120,
    pillW: 120,
    pillH: 78,
    pillGap: 10,
    langFont: 34,
    bodyFont: 34,
    bodyLine: 1.25,
    bodyLines: 3,
    skipW: 190,
    skipH: 78,
    skipFont: 34,
    captionFont: 22,
    captionLine: 1.2,
    controlsH: 20,
    controlsFont: 13
  },
  stacked: {
    panelW: 800,
    /** Head row (badge + title) and the icon row below it. */
    headH: 92,
    iconAreaH: 178,
    pad: 10,
    gap: 10,
    navMinW: 72,
    panelRadius: 36,
    borderW: 5,
    padLeft: 30,
    badgeW: 88,
    badgeFont: 20,
    badgeTopPad: 4,
    dividerW: 3,
    dividerVPad: 8,
    titleGap: 20,
    titleMaxFont: 46,
    titleMinFont: 22,
    /** Uniform title size; stacked title box is shorter, so this is already the 2-line preferred size. */
    titleFont: 30,
    iconGap: 20,
    iconPadSide: 30,
    pillW: 100,
    pillH: 62,
    pillGap: 8,
    langFont: 28,
    bodyFont: 17,
    bodyLine: 1.25,
    bodyLines: 4,
    skipW: 150,
    skipH: 62,
    skipFont: 28,
    captionFont: 18,
    captionLine: 1.2,
    controlsH: 20,
    controlsFont: 13
  }
} as const

export interface TutorialMetrics {
  stacked: boolean
  mobile: boolean
  /** Design units -> canvas px. */
  scale: number
  /** Whole strip in design units (padding included). */
  stripW: number
  stripH: number
  pad: number
  gap: number
  /** Composed panel. */
  panelW: number
  panelH: number
  panelRadius: number
  borderW: number
  padLeft: number
  badgeW: number
  badgeFont: number
  /** Offset from the top of the banner that sits the N/4 label in the upper third of the head. */
  badgeTopPad: number
  /** Height of the N/4 label box (design units). */
  badgeLabelH: number
  dividerW: number
  dividerH: number
  titleGap: number
  titleW: number
  titleH: number
  titleMaxFont: number
  titleMinFont: number
  /** Fixed design-unit title size for every card and language; scales only with the strip, never with copy length or the body font. */
  titleFont: number
  /** Area the icon group is centred (or left-aligned) in, and its inset from the panel edge. */
  iconAreaW: number
  iconAreaH: number
  headH: number
  bodyW: number
  bodyH: number
  bodyFont: number
  bodyLine: number
  bodyLines: number
  pillW: number
  pillH: number
  pillGap: number
  langFont: number
  leftColW: number
  navW: number
  navH: number
  captionFont: number
  captionLine: number
  skipW: number
  skipH: number
  skipFont: number
  footerH: number
  /** True when the title box, icon area and body column have a usable size. */
  textFits: boolean
}

/** Word-wrap metrics for a sans-serif Label of the given font and width. */
export function wrapMetrics(
  text: string,
  font: number,
  width: number,
  glyph: number = TL.glyph,
  spaceFrac: number = glyph
): { lines: number, maxLineW: number } {
  const words = text.trim().split(/\s+/)
  let lines = 1
  let used = 0
  let maxLineW = 0
  const space = font * spaceFrac
  const cap = Math.max(1, width)
  const finishLine = () => { if (used > maxLineW) maxLineW = used }
  for (const word of words) {
    const w = Math.max(word.length, 1) * font * glyph
    if (used === 0) {
      used = w
      continue
    }
    if (used + space + w <= cap) {
      used += space + w
    } else {
      finishLine()
      lines += 1
      used = w
    }
  }
  finishLine()
  return { lines, maxLineW: Math.min(cap, maxLineW) }
}

/** Word-wrapped line count for a sans-serif Label of the given font and width. */
export function estimatedLines(
  text: string,
  font: number,
  width: number,
  glyph: number = TL.glyph,
  spaceFrac: number = glyph
): number {
  return wrapMetrics(text, font, width, glyph, spaceFrac).lines
}

/** Pixel box for the N/4 label, in the same design units as badgeFont. */
export function tutorialBadgeLabelH(badgeFont: number): number {
  return Math.max(badgeFont * 1.25, badgeFont + 4)
}

/** Line box for one title line, in the same design units as titleFont. */
export function tutorialTitleLineH(titleFont: number): number {
  return Math.max(titleFont, Math.ceil(titleFont * TL.titleLine))
}

/** Top offset that vertically centers the two-line title block in the head. */
export function tutorialTitleTop(headH: number, titleFont: number): number {
  return Math.max(0, Math.round((headH - 2 * tutorialTitleLineH(titleFont)) / 2))
}

/**
 * Top offset for the N/4 label: aligns its top with the first title line,
 * keeping the number in the upper half of the head.
 */
export function tutorialBadgeTopPad(headH: number, _badgeFont: number, titleFont: number): number {
  return tutorialTitleTop(headH, titleFont)
}

/** Inset of the close X from the panel edge, clearly inside the border. */
export function tutorialCloseInset(borderW: number): number {
  return borderW + 10
}

/** Left edge of the N/4 box: the inner side of the banner border. */
export function tutorialBadgeLeft(borderW: number): number {
  return borderW
}

/** Width of the N/4 box, spanning the inner border to the divider. */
export function tutorialBadgeBoxW(padLeft: number, badgeW: number, borderW: number): number {
  return padLeft + badgeW - borderW
}

/**
 * Split a title at the word boundary that most evenly balances the two
 * lines (by character length, ties broken toward the midpoint). Every
 * help-card title is shown as exactly these two lines — no auto-wrap.
 */
export function balancedTwoLineTitle(text: string): { line1: string, line2: string } {
  const words = text.trim().split(/\s+/).filter((w) => w.length > 0)
  if (words.length === 0) return { line1: '', line2: '' }
  if (words.length === 1) return { line1: words[0], line2: '' }
  const mid = words.length / 2
  let bestI = 1
  let bestDiff = Infinity
  let bestMid = Infinity
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ')
    const b = words.slice(i).join(' ')
    const diff = Math.abs(a.length - b.length)
    const midDist = Math.abs(i - mid)
    if (diff < bestDiff || (diff === bestDiff && midDist < bestMid)) {
      bestDiff = diff
      bestMid = midDist
      bestI = i
    }
  }
  return { line1: words.slice(0, bestI).join(' '), line2: words.slice(bestI).join(' ') }
}

/** Horizontal / vertical padding around the dropdown body text, in design units. */
export const BODY_PILL = {
  padX: 16,
  padY: 5,
  /** Kept as a readability floor for comments / typography checks, not used to shrink the body. */
  readableMinFont: 16,
  hardMinFont: 12,
  /** Conservative sans-serif glyph width. 0.62 under-counted DCL wraps (card 4 EN clipped). Used for title checks. */
  glyph: 0.70,
  /** Slightly wider than `glyph` for the dropdown Label, so a leftover word or period cannot wrap onto a hidden line. */
  bodyGlyph: 0.80,
  /** Space width as a fraction of font size. */
  space: 0.35,
  /** Line box as a multiple of the font size; used for explicit pill height. */
  lineHeight: 1.3
} as const

/**
 * Skinny capsule under the banner: fully rounded ends, tight vertical padding.
 * One uniform font (the layout bodyFont, scaled with the strip) on every card
 * and language. Line count is computed in the same rounded pixel space the
 * Label will use, with a conservative glyph factor, so the pill height always
 * covers the wrapped lines: height = lines * lineH + 2 * padY. Width hugs the
 * longest line, capped at the banner. There is no per-card shrink-to-fit.
 */
export function tutorialSkinnyBody(
  text: string,
  bannerW: number,
  preferredFont: number,
  line: number = BODY_PILL.lineHeight,
  _mobile?: boolean,
  scale: number = 1
): { width: number, height: number, radius: number, lines: number, font: number, padX: number, padY: number, lineH: number } {
  const glyph = BODY_PILL.bodyGlyph
  const space = BODY_PILL.space
  const s = scale > 0 ? scale : 1
  const font = Math.max(1, Math.round(preferredFont * s))
  const banner = Math.max(1, Math.round(bannerW * s))
  const padX = Math.max(1, Math.round(BODY_PILL.padX * s))
  const padY = Math.max(1, Math.round(BODY_PILL.padY * s))
  const lineMul = line > 0 ? line : BODY_PILL.lineHeight
  const lineH = Math.max(font, Math.ceil(font * lineMul))
  const innerMax = Math.max(1, banner - 2 * padX)
  const atBanner = wrapMetrics(text, font, innerMax, glyph, space)
  // Hug the longest line, but keep slack so DCL's slightly wider glyphs cannot
  // wrap a leftover word or period onto a hidden extra line.
  const slack = Math.max(8, Math.ceil(font * 1.25))
  let innerW = Math.min(innerMax, Math.max(1, Math.ceil(atBanner.maxLineW) + slack))
  let measured = wrapMetrics(text, font, innerW, glyph, space)
  if (measured.lines > atBanner.lines) {
    innerW = innerMax
    measured = atBanner
  }
  const lines = Math.max(1, measured.lines)
  const width = Math.min(banner, Math.ceil(innerW + 2 * padX))
  const height = lines * lineH + 2 * padY
  return { width, height, radius: Math.ceil(height / 2), lines, font, padX, padY, lineH }
}

/**
 * Bottom slot reserved under the help strip for the body pill, in canvas px.
 * Sized for the tallest copy in `texts` so the strip stays put when the player
 * changes card or language. The pill itself still hugs its own text and grows
 * downward inside this slot.
 */
export function tutorialBodySlotHeight(
  texts: readonly string[],
  bannerW: number,
  preferredFont: number,
  line: number = BODY_PILL.lineHeight,
  mobile?: boolean,
  scale: number = 1
): number {
  const s = scale > 0 ? scale : 1
  const font = Math.max(1, Math.round(preferredFont * s))
  const lineMul = line > 0 ? line : BODY_PILL.lineHeight
  const lineH = Math.max(font, Math.ceil(font * lineMul))
  const padY = Math.max(1, Math.round(BODY_PILL.padY * s))
  let maxH = 2 * lineH + 2 * padY
  for (const text of texts) {
    const h = tutorialSkinnyBody(text, bannerW, preferredFont, line, mobile, scale).height
    if (h > maxH) maxH = h
  }
  return maxH
}

/**
 * Font size that fits `text` in at most `maxLines` lines of the body box. Starts at
 * `preferred` and shrinks so long ES / PT lines still fit.
 */
export function tutorialBodyFont(
  text: string,
  width: number,
  height: number,
  preferred: number,
  line: number,
  minFont: number = 11,
  maxLines: number = 2
): number {
  if (!(width > 0) || !(height > 0)) return minFont
  let font = preferred
  while (font > minFont) {
    const lines = estimatedLines(text, font, width)
    if (lines <= maxLines && lines * font * line <= height) break
    font -= 1
  }
  return font
}

/** Side-pill width: the reference aspect, with a minimum so the hit area stays generous. */
export function navWidth(panelH: number, minW: number): number {
  return Math.max(minW, Math.round(panelH * TL.navAspect))
}

/**
 * Chevron size inside a nav pill, keeping the reference aspect. Tall pills
 * (close to 0.44:1) use the reference scale; squat pills grow the chevron so it stays readable.
 */
export function navChevronSize(navW: number, navH: number): { w: number; h: number } {
  const aspect = TL.chevronAspect
  if (!(navW > 0) || !(navH > 0)) return { w: 0, h: 0 }
  const h = navW / navH <= 0.7 ? navH * 0.277 : Math.min(navH * 0.62, (navW * 0.58) / aspect)
  return { w: h * aspect, h }
}

/** Width of the vertical EN/ES/PT stack (one pill wide). */
function langColW(S: { pillW: number }): number {
  return S.pillW
}

/** Height of one language pill so three pills plus two gaps fill the panel height. */
export function langPillHeight(panelH: number, pillGap: number): number {
  return Math.max(1, Math.floor((panelH - 2 * pillGap) / 3))
}

// ─── Icon group ─────────────────────────────────────────────────────────────

export function iconRowSize(row: IconRow): { w: number; h: number } {
  let w = 0
  let h = 0
  row.items.forEach((item, i) => {
    w += item.w + (i > 0 ? row.gap : 0)
    h = Math.max(h, item.h)
  })
  return { w, h }
}

/** Unscaled size of a card's icon group (rows stacked, a line between rows). */
export function iconGroupSize(card: TutorialCard): { w: number; h: number } {
  let w = 0
  let h = 0
  card.rows.forEach((row, i) => {
    const r = iconRowSize(row)
    w = Math.max(w, r.w)
    h += r.h + (i > 0 ? TL.rowGap * 2 + TL.rowLineH : 0)
  })
  return { w, h }
}

/** Scale (<= 1) that fits a card's icon group in the icon area. */
export function iconGroupScale(card: TutorialCard, areaW: number, areaH: number): number {
  const g = iconGroupSize(card)
  if (!(g.w > 0) || !(g.h > 0) || !(areaW > 0) || !(areaH > 0)) return 1
  return Math.min(1, areaW / g.w, areaH / g.h)
}

// ─── Metrics ────────────────────────────────────────────────────────────────

export function tutorialMetrics(
  canvasW: number,
  canvasH: number,
  opts: {
    mobile: boolean
    /**
     * Landscape phone only: the widest the strip may be (canvas px). The help strip is docked
     * between the Explorer's emote and jump buttons (see shared/mobileLayout.ts), so the scale
     * is capped to fit that band. Ignored on desktop and in the stacked (portrait) layout.
     */
    maxStripW?: number
  }
): TutorialMetrics {
  const w = canvasW > 0 ? canvasW : 1920
  const h = canvasH > 0 ? canvasH : 1080
  const mobile = !!opts.mobile
  const stacked = w / h < TL.stackedBelowAspect

  let m: TutorialMetrics
  if (stacked) {
    const S = TL.stacked
    const panelH = S.headH + S.iconAreaH
    const navW = S.navMinW
    const navH = panelH
    const leftColW = langColW(S)
    const pillH = langPillHeight(panelH, S.pillGap)
    const bodyW = S.panelW
    const bodyH = Math.ceil(S.bodyLines * S.bodyFont * S.bodyLine)
    const footerH = 2 * Math.ceil(S.bodyFont * BODY_PILL.lineHeight) + 2 * BODY_PILL.padY
    const titleW = S.panelW - S.padLeft - S.badgeW - S.dividerW - S.titleGap - S.padLeft
    const titleH = S.headH - 2 * 10
    const stripW = navW + S.gap + leftColW + S.gap + S.panelW + S.gap + navW
    const stripH = panelH
    m = {
      stacked, mobile, scale: 1, stripW, stripH, pad: 0, gap: S.gap,
      panelW: S.panelW, panelH, panelRadius: S.panelRadius, borderW: S.borderW, padLeft: S.padLeft,
      badgeW: S.badgeW, badgeFont: S.badgeFont, badgeTopPad: tutorialBadgeTopPad(S.headH, S.badgeFont, S.titleFont), badgeLabelH: tutorialBadgeLabelH(S.badgeFont), dividerW: S.dividerW, dividerH: S.headH - 2 * S.dividerVPad,
      titleGap: S.titleGap, titleW, titleH, titleMaxFont: S.titleMaxFont, titleMinFont: S.titleMinFont, titleFont: S.titleFont,
      iconAreaW: S.panelW - 2 * S.iconPadSide, iconAreaH: S.iconAreaH, headH: S.headH,
      bodyW, bodyH, bodyFont: S.bodyFont, bodyLine: S.bodyLine, bodyLines: S.bodyLines,
      pillW: S.pillW, pillH, pillGap: S.pillGap, langFont: S.langFont, leftColW,
      navW, navH, captionFont: S.captionFont, captionLine: S.captionLine,
      skipW: S.skipW, skipH: S.skipH, skipFont: S.skipFont, footerH,
      textFits:
        titleW > 200 && titleH > 30 && bodyW > 400 && bodyH >= 2 * 20 * S.bodyLine &&
        bodyW === S.panelW
    }
  } else {
    const S = mobile ? TL.wideMobile : TL.wide
    const panelH = S.panelH
    const navW = navWidth(panelH, S.navMinW)
    const navH = panelH
    const leftColW = langColW(S)
    const pillH = langPillHeight(panelH, S.pillGap)
    const bodyW = S.panelW
    const bodyH = Math.ceil(S.bodyLines * S.bodyFont * S.bodyLine)
    const footerH = 2 * Math.ceil(S.bodyFont * BODY_PILL.lineHeight) + 2 * BODY_PILL.padY
    const titleH = panelH - 2 * 14
    const iconLeft = S.padLeft + S.badgeW + S.dividerW + S.titleGap + S.titleW + S.iconGap
    const iconAreaW = S.panelW - iconLeft - S.iconPadRight
    const stripW = navW + S.gap + leftColW + S.gap + S.panelW + S.gap + navW
    const stripH = panelH
    m = {
      stacked, mobile, scale: 1, stripW, stripH, pad: 0, gap: S.gap,
      panelW: S.panelW, panelH, panelRadius: S.panelRadius, borderW: S.borderW, padLeft: S.padLeft,
      badgeW: S.badgeW, badgeFont: S.badgeFont, badgeTopPad: tutorialBadgeTopPad(panelH, S.badgeFont, S.titleFont), badgeLabelH: tutorialBadgeLabelH(S.badgeFont), dividerW: S.dividerW, dividerH: panelH - 2 * S.dividerVPad,
      titleGap: S.titleGap, titleW: S.titleW, titleH, titleMaxFont: S.titleMaxFont, titleMinFont: S.titleMinFont, titleFont: S.titleFont,
      iconAreaW, iconAreaH: panelH - 2 * S.borderW, headH: panelH,
      bodyW, bodyH, bodyFont: S.bodyFont, bodyLine: S.bodyLine, bodyLines: S.bodyLines,
      pillW: S.pillW, pillH, pillGap: S.pillGap, langFont: S.langFont, leftColW,
      navW, navH, captionFont: S.captionFont, captionLine: S.captionLine,
      skipW: S.skipW, skipH: S.skipH, skipFont: S.skipFont, footerH,
      textFits:
        S.titleW > 200 && titleH > 30 && iconAreaW > 500 && bodyW > 400 && bodyH >= 2 * 20 * S.bodyLine &&
        bodyW === S.panelW
    }
  }

  // One scale for the whole strip.
  let target: number
  let maxHFrac: number
  let maxWFrac: number
  if (stacked) {
    target = w * TL.stackedWidthFrac
    maxHFrac = TL.stackedMaxHeightFrac
    maxWFrac = TL.maxWidthFrac
  } else if (mobile) {
    target = w * TL.mobileWidthFrac
    maxHFrac = TL.mobileMaxHeightFrac
    maxWFrac = TL.maxWidthFrac
  } else {
    target = Math.min(w, h * TL.ultrawideAspect) * TL.desktopWidthFrac
    maxHFrac = TL.maxHeightFrac
    maxWFrac = TL.desktopMaxWidthFrac
  }
  const fit = Math.min(target / m.stripW, (h * maxHFrac) / m.stripH)
  // Small windows: grow until the body is readable, never past the width cap.
  // Fade that boost from 1440 to 1600 so 1080p+ stays at desktopWidthFrac,
  // 12px stays reachable on tablet-landscape, and scale does not jump.
  const widthCap = (w * maxWFrac) / m.stripW
  const readable = Math.min(widthCap, Math.max(fit, TL.minBodyPx / m.bodyFont))
  let boost = 0
  if (stacked || mobile) boost = 1
  else if (w <= 1440) boost = 1
  else if (w < 1600) boost = (1600 - w) / (1600 - 1440)
  m.scale = Math.max(TL.minScale, Math.min(widthCap, fit + (readable - fit) * boost))
  if (mobile && !stacked && opts.maxStripW !== undefined && opts.maxStripW > 0) {
    m.scale = Math.max(TL.minScale, Math.min(m.scale, opts.maxStripW / m.stripW))
  }
  return m
}
