/**
 * Tutorial card definitions. Pure data (no SDK imports) so tests can verify that
 * every card has strings in every language and that the atlas file matches this map.
 *
 * Each card is COMPOSED at runtime (see ui/screens/HowToPlay.tsx): a dark rounded panel,
 * a live '1/4' badge, a live yellow title and icon sprites sampled from 1024×1024
 * atlases (assets/images/tutorial/atlas-ui-v9.png, atlas-anim-v9.png, atlas-anim-card2-v11.png)
 * via UV quads. DCL's documented texture max is 1024px; a prior 1024×2048 sheet failed
 * to load in the live world (grey cards and missing chevrons), and a fourth 1024 sheet for
 * card 3 is packed onto the card-2 atlas so we do not add another live texture. All sheets are preloaded at
 * scene start (systems/tutorialTexturePreload.ts) so first-time players see the art.
 *
 * Icon sizes are in "art px": the pixel size of each atlas cell, which is also the
 * design unit used by shared/tutorialLayout.ts.
 *
 * UV quads are 8 numbers, clockwise from the bottom-left, with Y-up — the same
 * convention DCL UiBackground and DUCK getUVCell use: [u0,vBot, u0,vTop, u1,vTop, u1,vBot].
 */
import { LANGS, STRINGS, type StringKey } from './i18n'

export const TUTORIAL_ATLAS = {
  src: 'assets/images/tutorial/atlas-ui-v9.png',
  w: 1024,
  h: 1024
} as const

/** Card-1 run/pickup frames. Same 1024 cap as TUTORIAL_ATLAS; kept separate so the 4-frame loop fits. */
export const TUTORIAL_ANIM_ATLAS = {
  src: 'assets/images/tutorial/atlas-anim-v9.png',
  w: 1024,
  h: 1024
} as const

/** Card-2 throw / banana frames and card-3 podium frames. Third 1024 sheet; card 3 sits in the free space below the card 2 rows. */
export const TUTORIAL_ANIM_CARD2_ATLAS = {
  src: 'assets/images/tutorial/atlas-anim-card2-v11.png',
  w: 1024,
  h: 1024
} as const

/** Card 3 shares TUTORIAL_ANIM_CARD2_ATLAS (kept as an alias so existing call sites stay valid). */
export const TUTORIAL_ANIM_CARD3_ATLAS = TUTORIAL_ANIM_CARD2_ATLAS

export function tutorialAtlasSources(): readonly string[] {
  return [TUTORIAL_ATLAS.src, TUTORIAL_ANIM_ATLAS.src, TUTORIAL_ANIM_CARD2_ATLAS.src]
}

/** DCL scales or drops textures larger than 1024 in either dimension. */
export const TUTORIAL_ATLAS_MAX_DIM = 1024

/** Extra left pixels on the card 1 loop so the first run frame starts near the title. */
export const CARD1_ANIM_LEFT_EXTEND = 248
/** Extra left pixels on the card 2 rows so the E/F keys sit ~35px past the widest (PT) title. */
export const CARD2_ANIM_LEFT_EXTEND = 233

export interface IconSprite {
  kind: 'sprite'
  /** Atlas cell id (for tests and packing). */
  id: string
  /** Pixel size of the cell (checked against the atlas by tests). */
  w: number
  h: number
  /** Stable 8-number UV quad into `src`. Do not allocate a new array each frame. */
  uvs: readonly number[]
  /** Atlas file this sprite is sampled from. */
  src: string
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
  /**
   * Overlay sprites drawn in this row, behind `items` (first in z-order).
   * `x` is art px from the left of the row; `y` defaults to bottom-aligned in the row.
   * Overlays do not affect the row's layout width.
   */
  behind?: readonly { item: IconSprite; x: number; y?: number }[]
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
  src: string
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

type AtlasRef = { src: string, w: number, h: number }

const sprite = (id: string, w: number, h: number, x: number, y: number, atlas: AtlasRef = TUTORIAL_ATLAS): IconSprite => ({
  kind: 'sprite',
  id,
  w,
  h,
  src: atlas.src,
  uvs: atlasUvs(x, y, w, h, atlas.w, atlas.h)
})

const nav = (id: string, w: number, h: number, x: number, y: number, atlas: AtlasRef = TUTORIAL_ATLAS): AtlasNavIcon => ({
  id,
  w,
  h,
  src: atlas.src,
  uvs: atlasUvs(x, y, w, h, atlas.w, atlas.h)
})

/** Black chevrons for the Back / Next pills, sampled from the same atlas. */
export const TUTORIAL_NAV = {
  chevronLeft: nav('nav-chevron-left', 182, 312, 2, 2),
  chevronRight: nav('nav-chevron-right', 182, 312, 186, 2)
} as const

/** Card 1 pickup loop: runner starts near the title, runs to the flag, then carries it. */
export const CARD1_ANIM = {
  w: 564,
  h: 172,
  /** Run frames ~0.4s; pickup holds a little longer. */
  frameMs: [400, 400, 400, 600] as const,
  frames: [
    sprite('p1-anim-1', 564, 172, 2, 2, TUTORIAL_ANIM_ATLAS),
    sprite('p1-anim-2', 564, 172, 2, 176, TUTORIAL_ANIM_ATLAS),
    sprite('p1-anim-3', 564, 172, 2, 350, TUTORIAL_ANIM_ATLAS),
    sprite('p1-anim-4', 564, 172, 2, 524, TUTORIAL_ANIM_ATLAS)
  ]
} as const

/** Same 564×172 still of frame 1, packed on the UI atlas so card 1 has art before the anim sheet arrives. */
export const CARD1_FALLBACK = sprite('p1-fallback', 564, 172, 2, 608)

/** Hold the UI-atlas still this long before starting the 4-frame loop. */
export const CARD1_ANIM_WARMUP_MS = 800

/** Card 2: E throw (top) and F banana drop (bottom), frames spaced across the art area. */
export const CARD2_ANIM = {
  w: 650,
  h: 76,
  keyW: 69,
  keyH: 76,
  keyGap: 16,
  /** Wind / throw / drop frames ~0.4s; the last pose holds a little longer. */
  frameMs: [400, 400, 550] as const,
  eFrames: [
    sprite('p2-e-1', 650, 76, 2, 2, TUTORIAL_ANIM_CARD2_ATLAS),
    sprite('p2-e-2', 650, 76, 2, 80, TUTORIAL_ANIM_CARD2_ATLAS),
    sprite('p2-e-3', 650, 76, 2, 158, TUTORIAL_ANIM_CARD2_ATLAS)
  ],
  fFrames: [
    sprite('p2-f-1', 650, 76, 2, 236, TUTORIAL_ANIM_CARD2_ATLAS),
    sprite('p2-f-2', 650, 76, 2, 314, TUTORIAL_ANIM_CARD2_ATLAS),
    sprite('p2-f-3', 650, 76, 2, 392, TUTORIAL_ANIM_CARD2_ATLAS)
  ],
  /** Banana on the ground (with sparks). Appears at the drop frame and stays at bananaX. */
  banana: sprite('p2-banana', 55, 68, 2, 470, TUTORIAL_ANIM_CARD2_ATLAS),
  bananaX: 269,
  bananaY: 4,
  /** Mid-flight boomerang, shown at boomX (center of the E strip) on the throw tick. */
  boomerang: sprite('p2-boomerang', 78, 41, 2, 540, TUTORIAL_ANIM_CARD2_ATLAS),
  boomX: 286,
  boomY: 17,
  /** Streaking boomerang, shown at boomEndX on the final tick; the thrower stays put. */
  boomerangStreak: sprite('p2-boomerang-streak', 162, 66, 2, 583, TUTORIAL_ANIM_CARD2_ATLAS),
  boomEndX: 480,
  boomEndY: 5
} as const

const CARD2_KEY_E = sprite('p2-key-e', 69, 76, 568, 608)
const CARD2_KEY_F = sprite('p2-key-f', 69, 76, 645, 608)
/** First-frame strips on the UI atlas so card 2 has art before the anim sheet arrives. */
export const CARD2_FALLBACK_E = sprite('p2-e-fallback', 650, 76, 2, 784)
export const CARD2_FALLBACK_F = sprite('p2-f-fallback', 650, 76, 2, 862)

export function card2AnimPeriodMs(): number {
  let sum = 0
  for (const ms of CARD2_ANIM.frameMs) sum += ms
  return sum
}

export function card2AnimIndex(elapsedMs: number): number {
  const period = card2AnimPeriodMs()
  let t = ((elapsedMs % period) + period) % period
  for (let i = 0; i < CARD2_ANIM.frameMs.length; i++) {
    if (t < CARD2_ANIM.frameMs[i]) return i
    t -= CARD2_ANIM.frameMs[i]
  }
  return CARD2_ANIM.eFrames.length - 1
}

export function card2RowsAt(elapsedMs: number): readonly IconRow[] {
  const ready = elapsedMs >= CARD1_ANIM_WARMUP_MS
  const i = ready ? card2AnimIndex(elapsedMs - CARD1_ANIM_WARMUP_MS) : 0
  const eFrame = ready ? CARD2_ANIM.eFrames[i] : CARD2_FALLBACK_E
  const fFrame = ready ? CARD2_ANIM.fFrames[i] : CARD2_FALLBACK_F
  const bananaX = CARD2_ANIM.keyW + CARD2_ANIM.keyGap + CARD2_ANIM.bananaX
  const dropped = ready && i >= 1
  const fBehind = dropped
    ? [{ item: CARD2_ANIM.banana, x: bananaX, y: CARD2_ANIM.bananaY }]
    : undefined
  const eBehind = ready && i === 1
    ? [{ item: CARD2_ANIM.boomerang, x: CARD2_ANIM.keyW + CARD2_ANIM.keyGap + CARD2_ANIM.boomX, y: CARD2_ANIM.boomY }]
    : ready && i >= 2
      ? [{ item: CARD2_ANIM.boomerangStreak, x: CARD2_ANIM.keyW + CARD2_ANIM.keyGap + CARD2_ANIM.boomEndX, y: CARD2_ANIM.boomEndY }]
      : undefined
  return [
    { gap: CARD2_ANIM.keyGap, items: [CARD2_KEY_E, eFrame], behind: eBehind },
    { gap: CARD2_ANIM.keyGap, items: [CARD2_KEY_F, fFrame], behind: fBehind }
  ]
}

/** Card 3: empty podium, players appear, then coins and a credit gem arrive together (gem to the right of the stack). */
export const CARD3_ANIM = {
  w: 496,
  h: 172,
  frameMs: [400, 400, 800] as const,
  frames: [
    sprite('p3-anim-1', 496, 172, 2, 650, TUTORIAL_ANIM_CARD2_ATLAS),
    sprite('p3-anim-2', 496, 172, 502, 650, TUTORIAL_ANIM_CARD2_ATLAS),
    sprite('p3-anim-3', 496, 172, 2, 824, TUTORIAL_ANIM_CARD2_ATLAS)
  ]
} as const

/** First-frame still, packed on the shared card-2/card-3 anim sheet (the UI atlas has no 496x172 hole). */
export const CARD3_FALLBACK = CARD3_ANIM.frames[0]

export function card3AnimPeriodMs(): number {
  let sum = 0
  for (const ms of CARD3_ANIM.frameMs) sum += ms
  return sum
}

export function card3AnimIndex(elapsedMs: number): number {
  const period = card3AnimPeriodMs()
  let t = ((elapsedMs % period) + period) % period
  for (let i = 0; i < CARD3_ANIM.frameMs.length; i++) {
    if (t < CARD3_ANIM.frameMs[i]) return i
    t -= CARD3_ANIM.frameMs[i]
  }
  return CARD3_ANIM.frames.length - 1
}

export function card3RowsAt(elapsedMs: number): readonly IconRow[] {
  const ready = elapsedMs >= CARD1_ANIM_WARMUP_MS
  const frame = ready
    ? CARD3_ANIM.frames[card3AnimIndex(elapsedMs - CARD1_ANIM_WARMUP_MS)]
    : CARD3_FALLBACK
  return [{ gap: 0, items: [frame] }]
}

const CARD1_SCORE: readonly IconItem[] = [
  { kind: 'text', text: '+1 PT', w: 180, h: 85, font: 46, subKey: 'tutorial.c1.perSecond', subFont: 24 }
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
  const ready = elapsedMs >= CARD1_ANIM_WARMUP_MS
  const frame = ready
    ? CARD1_ANIM.frames[card1AnimIndex(elapsedMs - CARD1_ANIM_WARMUP_MS)]
    : CARD1_FALLBACK
  return [{ gap: 26, items: [frame, ...CARD1_SCORE] }]
}

/** Off-canvas UI samples that force both tutorial sheets into the UI texture cache. */
export function tutorialWarmupSprites(): readonly { src: string, uvs: readonly number[] }[] {
  return [
    { src: CARD1_FALLBACK.src, uvs: CARD1_FALLBACK.uvs },
    { src: CARD1_ANIM.frames[0].src, uvs: CARD1_ANIM.frames[0].uvs },
    { src: CARD2_ANIM.eFrames[0].src, uvs: CARD2_ANIM.eFrames[0].uvs }
  ]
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
    rows: card2RowsAt(0),
    align: 'start',
    title: 'tutorial.c2.title',
    body: 'tutorial.c2.body',
    bodyMobile: 'tutorial.c2.body.mobile'
  },
  {
    // 3/4: looping podium, then credit, then coins
    rows: card3RowsAt(0),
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

/** Every help-card body string, in every language (desktop and mobile copies). */
export function tutorialBodyCopies(): string[] {
  const out: string[] = []
  for (const card of TUTORIAL_CARDS) {
    for (const lang of LANGS) {
      out.push(STRINGS[card.body][lang])
      if (card.bodyMobile) out.push(STRINGS[card.bodyMobile][lang])
    }
  }
  return out
}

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
export function tutorialAtlasCells(): Array<{ id: string; w: number; h: number; uvs: readonly number[]; src: string }> {
  const fromCards = tutorialIconSprites()
  const seen = new Set(fromCards.map((s) => s.id))
  const extraFrames = [...CARD1_ANIM.frames, ...CARD2_ANIM.eFrames, ...CARD2_ANIM.fFrames, CARD2_ANIM.banana, CARD2_ANIM.boomerang, CARD2_ANIM.boomerangStreak, ...CARD3_ANIM.frames].filter((s) => !seen.has(s.id))
  return [...fromCards, ...extraFrames, TUTORIAL_NAV.chevronLeft, TUTORIAL_NAV.chevronRight]
}
