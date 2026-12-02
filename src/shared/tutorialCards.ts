/**
 * Tutorial card definitions. Pure data (no SDK imports) so tests can verify that
 * every card has strings in every language and that the atlas file matches this map.
 *
 * Each card is COMPOSED at runtime (see ui/screens/HowToPlay.tsx): a dark rounded panel,
 * a live '1/4' badge, a live yellow title and icon sprites sampled from a single atlas
 * (assets/images/tutorial/atlas-v2.png) via UV quads. One texture means one fetch, so the
 * icons do not pop in one-by-one on load or when turning the page. The atlas is also
 * preloaded at scene start (systems/tutorialTexturePreload.ts) so the fetch can begin
 * before the help strip is on screen.
 *
 * Icon sizes are in "art px": the pixel size of each atlas cell, which is also the
 * design unit used by shared/tutorialLayout.ts.
 *
 * UV quads are 8 numbers, clockwise from the bottom-left, with Y-up — the same
 * convention DCL UiBackground and DUCK getUVCell use: [u0,vBot, u0,vTop, u1,vTop, u1,vBot].
 */
import type { StringKey } from './i18n'

export const TUTORIAL_ATLAS = {
  src: 'assets/images/tutorial/atlas-v2.png',
  w: 1024,
  h: 2048
} as const

/** Extra left pixels on the card 1 loop so the first run frame starts near the title. */
export const CARD1_ANIM_LEFT_EXTEND = 248

export interface IconSprite {
  kind: 'sprite'
  /** Atlas cell id (for tests and packing). */
  id: string
  /** Pixel size of the cell (checked against the atlas by tests). */
  w: number
  h: number
  /** Stable 8-number UV quad into TUTORIAL_ATLAS. Do not allocate a new array each frame. */
  uvs: readonly number[]
}

/** Live text drawn among the sprites (e.g. '+1 PT'), in the title yellow. */
export interface IconText {
  kind: 'text'
  text: string
  /** Reserved box in art px. */
  w: number
  h: number
  font: number
  /** Optional second line under the yellow title (e.g. '/ SECOND'), from i18n. */
  subKey?: StringKey
  /** Font size for the subtitle, art px. Defaults to about half of `font`. */
  subFont?: number
}

export type IconItem = IconSprite | IconText

export interface IconRow {
  items: readonly IconItem[]
  /** Gap between items, art px. */
  gap: number
}

export interface TutorialCard {
  /** One row of icons, or two rows separated by a thin line (card 2). */
  rows: readonly IconRow[]
  /** 'center' centres each row in the icon area; 'start' left-aligns rows (key column). */
  align: 'center' | 'start'
  title: StringKey
  body: StringKey
  /** Optional wording for touch devices (no keyboard hints). */
  bodyMobile?: StringKey
}

export interface AtlasNavIcon {
  id: string
  w: number
  h: number
  uvs: readonly number[]
}

/**
 * UV quad for a pixel rectangle in an atlas. `x,y` is the top-left in image pixels
 * (Y-down). The result is Y-up, clockwise from the bottom-left.
 */
export function atlasUvs(x: number, y: number, w: number, h: number, atlasW: number = TUTORIAL_ATLAS.w, atlasH: number = TUTORIAL_ATLAS.h): number[] {
  if (!(atlasW > 0) || !(atlasH > 0) || !(w > 0) || !(h > 0)) return [0, 0, 0, 1, 1, 1, 1, 0]
  const u0 = x / atlasW
  const u1 = (x + w) / atlasW
  const vTop = 1 - y / atlasH
  const vBot = 1 - (y + h) / atlasH
  return [u0, vBot, u0, vTop, u1, vTop, u1, vBot]
}

/** Inverse of atlasUvs, rounded back to integer pixels. */
export function atlasRect(uvs: readonly number[], atlasW: number = TUTORIAL_ATLAS.w, atlasH: number = TUTORIAL_ATLAS.h): { x: number; y: number; w: number; h: number } {
  const u0 = uvs[0]
  const vBot = uvs[1]
  const vTop = uvs[3]
  const u1 = uvs[4]
  return {
    x: Math.round(u0 * atlasW),
    y: Math.round((1 - vTop) * atlasH),
    w: Math.round((u1 - u0) * atlasW),
    h: Math.round((vTop - vBot) * atlasH)
  }
}

const sprite = (id: string, w: number, h: number, x: number, y: number): IconSprite => ({
  kind: 'sprite',
  id,
  w,
  h,
  uvs: atlasUvs(x, y, w, h)
})

const nav = (id: string, w: number, h: number, x: number, y: number): AtlasNavIcon => ({
  id,
  w,
  h,
  uvs: atlasUvs(x, y, w, h)
})

/** Black chevrons for the Back / Next pills, sampled from the same atlas. */
export const TUTORIAL_NAV = {
  chevronLeft: nav('nav-chevron-left', 182, 312, 2, 2),
  chevronRight: nav('nav-chevron-right', 182, 312, 186, 2)
} as const

/** Card 1 pickup loop: runner starts near the title, runs to the flag, then carries it. */
export const CARD1_ANIM = {
  w: 420 + CARD1_ANIM_LEFT_EXTEND,
  h: 148,
  /** Run frames ~0.4s; pickup holds a little longer. */
  frameMs: [400, 400, 400, 600] as const,
  frames: [
    sprite('p1-anim-1', 420 + CARD1_ANIM_LEFT_EXTEND, 148, 2, 1024),
    sprite('p1-anim-2', 420 + CARD1_ANIM_LEFT_EXTEND, 148, 2, 1174),
    sprite('p1-anim-3', 420 + CARD1_ANIM_LEFT_EXTEND, 148, 2, 1324),
    sprite('p1-anim-4', 420 + CARD1_ANIM_LEFT_EXTEND, 148, 2, 1474)
  ]
} as const

const CARD1_SCORE: readonly IconItem[] = [
  sprite('p1-stopwatch', 74, 85, 2, 462),
  { kind: 'text', text: '+1 PT', w: 150, h: 85, font: 46, subKey: 'tutorial.c1.perSecond', subFont: 24 }
]

export function card1AnimPeriodMs(): number {
  let sum = 0
  for (const ms of CARD1_ANIM.frameMs) sum += ms
  return sum
}

/** Frame index for the card 1 loop at `elapsedMs` since the card was shown. */
export function card1AnimIndex(elapsedMs: number): number {
  const period = card1AnimPeriodMs()
  let t = ((elapsedMs % period) + period) % period
  for (let i = 0; i < CARD1_ANIM.frameMs.length; i++) {
    if (t < CARD1_ANIM.frameMs[i]) return i
    t -= CARD1_ANIM.frameMs[i]
  }
  return CARD1_ANIM.frames.length - 1
}

export function card1RowsAt(elapsedMs: number): readonly IconRow[] {
  return [{ gap: 26, items: [CARD1_ANIM.frames[card1AnimIndex(elapsedMs)], ...CARD1_SCORE] }]
}

export const TUTORIAL_CARDS: readonly TutorialCard[] = [
  {
    // 1/4: looping 4-frame run-to-flag pickup, plus +1 PT / SECOND
    rows: card1RowsAt(0),
    align: 'center',
    title: 'tutorial.c1.title',
    body: 'tutorial.c1.body'
  },
  {
    // 2/4: E throws a boomerang, F drops a banana
    rows: [
      { gap: 40, items: [sprite("p2-key-e", 74, 63, 925, 462), sprite("p2-throw", 425, 72, 422, 462)] },
      { gap: 40, items: [sprite("p2-key-f", 74, 64, 849, 462), sprite("p2-banana", 342, 78, 78, 462)] }
    ],
    align: 'start',
    title: 'tutorial.c2.title',
    body: 'tutorial.c2.body',
    bodyMobile: 'tutorial.c2.body.mobile'
  },
  {
    // 3/4: podium, then coins
    rows: [{ gap: 44, items: [sprite("p3-podium", 450, 144, 2, 316), sprite("p3-coins", 193, 119, 610, 316)] }],
    align: 'center',
    title: 'tutorial.c3.title',
    body: 'tutorial.c3.body'
  },
  {
    // 4/4: coins, then the chest
    rows: [
      {
        gap: 44,
        items: [sprite("p4-coins", 154, 128, 454, 316), sprite("p4-arrow", 62, 55, 2, 549), sprite("p4-chest", 225, 146, 496, 2)]
      }
    ],
    align: 'center',
    title: 'tutorial.c4.title',
    body: 'tutorial.c4.body'
  }
]

/** Every sprite used by the cards (for tests). */
export function tutorialIconSprites(): IconSprite[] {
  const out: IconSprite[] = []
  for (const card of TUTORIAL_CARDS) {
    for (const row of card.rows) {
      for (const item of row.items) if (item.kind === 'sprite') out.push(item)
    }
  }
  return out
}

/** Every atlas cell (card icons and the two nav chevrons). */
export function tutorialAtlasCells(): Array<{ id: string; w: number; h: number; uvs: readonly number[] }> {
  const fromCards = tutorialIconSprites()
  const seen = new Set(fromCards.map((s) => s.id))
  const extraFrames = CARD1_ANIM.frames.filter((s) => !seen.has(s.id))
  return [...fromCards, ...extraFrames, TUTORIAL_NAV.chevronLeft, TUTORIAL_NAV.chevronRight]
}
