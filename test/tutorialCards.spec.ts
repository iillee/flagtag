import * as fs from 'fs'
import * as path from 'path'
import {
  TUTORIAL_ATLAS, TUTORIAL_ANIM_ATLAS, TUTORIAL_ANIM_CARD2_ATLAS, TUTORIAL_ANIM_CARD3_ATLAS, TUTORIAL_ATLAS_MAX_DIM, TUTORIAL_CARDS, TUTORIAL_NAV, CARD1_ANIM, CARD1_FALLBACK, CARD1_ANIM_WARMUP_MS, CARD2_ANIM, CARD2_FALLBACK_E, CARD2_FALLBACK_F, CARD2_ANIM_LEFT_EXTEND, CARD3_ANIM, CARD3_FALLBACK, atlasRect, atlasUvs,
  tutorialAtlasSources, tutorialWarmupSprites, tutorialIconSprites, tutorialAtlasCells, card1AnimIndex, card1AnimPeriodMs, card1RowsAt, card2AnimIndex, card2AnimPeriodMs, card2RowsAt, card3AnimIndex, card3AnimPeriodMs, card3RowsAt
} from '../src/shared/tutorialCards'

const ROOT = path.join(__dirname, '..')
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function pngInfo(rel: string): { w: number; h: number; colorType: number } {
  const buf = fs.readFileSync(path.join(ROOT, rel))
  expect([...buf.subarray(0, 8)]).toEqual(PNG_SIG)
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), colorType: buf[25] }
}

function infoPow2(n: number): boolean {
  return n >= 1 && n <= TUTORIAL_ATLAS_MAX_DIM && (n & (n - 1)) === 0
}

describe('atlas UV math', () => {
  it('is a Y-up quad, clockwise from the bottom-left, and inverts cleanly', () => {
    expect(atlasUvs(0, 0, 1024, 608, 1024, 608)).toEqual([0, 0, 0, 1, 1, 1, 1, 0])
    const uvs = atlasUvs(100, 40, 50, 20, 1000, 500)
    // top-left (100,40) → u=0.1, vTop=1-40/500=0.92; bottom v=1-60/500=0.88
    expect(uvs[0]).toBeCloseTo(0.1)
    expect(uvs[1]).toBeCloseTo(0.88)
    expect(uvs[2]).toBeCloseTo(0.1)
    expect(uvs[3]).toBeCloseTo(0.92)
    expect(uvs[4]).toBeCloseTo(0.15)
    expect(uvs[5]).toBeCloseTo(0.92)
    expect(uvs[6]).toBeCloseTo(0.15)
    expect(uvs[7]).toBeCloseTo(0.88)
    expect(atlasRect(uvs, 1000, 500)).toEqual({ x: 100, y: 40, w: 50, h: 20 })
  })
})

describe('tutorial card art', () => {
  it('is four composed cards sampled from 1024×1024 atlases (no baked panels or loose icons)', () => {
    expect(TUTORIAL_CARDS).toHaveLength(4)
    for (const n of [1, 2, 3, 4]) {
      expect(fs.existsSync(path.join(ROOT, `assets/images/tutorial/panel${n}.png`))).toBe(false)
    }
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/nav-chevron-left.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/nav-chevron-right.png'))).toBe(false)
    const iconsDir = path.join(ROOT, 'assets/images/tutorial/icons')
    expect(fs.existsSync(iconsDir) && fs.readdirSync(iconsDir).some((f) => f.endsWith('.png'))).toBe(false)
    for (const card of TUTORIAL_CARDS) {
      expect(Object.keys(card)).not.toContain('image')
      expect(card.rows.length).toBeGreaterThanOrEqual(1)
      expect(card.rows.length).toBeLessThanOrEqual(2)
    }
  })

  it('ships 1024×1024 RGBA atlases within the DCL texture cap', () => {
    expect(tutorialAtlasSources()).toEqual([TUTORIAL_ATLAS.src, TUTORIAL_ANIM_ATLAS.src, TUTORIAL_ANIM_CARD2_ATLAS.src])
    expect(TUTORIAL_ANIM_CARD3_ATLAS.src).toBe(TUTORIAL_ANIM_CARD2_ATLAS.src)
    for (const atlas of [TUTORIAL_ATLAS, TUTORIAL_ANIM_ATLAS, TUTORIAL_ANIM_CARD2_ATLAS]) {
      expect(atlas.w).toBeLessThanOrEqual(TUTORIAL_ATLAS_MAX_DIM)
      expect(atlas.h).toBeLessThanOrEqual(TUTORIAL_ATLAS_MAX_DIM)
      expect(infoPow2(atlas.w)).toBe(true)
      expect(infoPow2(atlas.h)).toBe(true)
      expect(pngInfo(atlas.src)).toEqual({ w: atlas.w, h: atlas.h, colorType: 6 })
    }
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-v2.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-ui-v3.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-v3.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-ui-v4.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-v4.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-ui-v5.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-v5.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-ui-v6.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-v6.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-ui-v7.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-v7.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-card2-v7.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-ui-v8.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-v8.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-card2-v8.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-card2-v9.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, TUTORIAL_ANIM_CARD2_ATLAS.src))).toBe(true)
    expect(TUTORIAL_ANIM_CARD2_ATLAS.src).toContain('atlas-anim-card2-v11.png')
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-card2-v10.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-card3-v1.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-card3-v2.png'))).toBe(false)
    expect(fs.existsSync(path.join(ROOT, 'assets/images/tutorial/atlas-anim-card3-v3.png'))).toBe(false)
  })

  it('maps every icon and both chevrons to a unique, in-bounds atlas cell', () => {
    const sprites = tutorialIconSprites()
    expect(sprites.length).toBeGreaterThanOrEqual(8)
    const cells = tutorialAtlasCells()
    const extraFrames = [...CARD1_ANIM.frames, ...CARD2_ANIM.eFrames, ...CARD2_ANIM.fFrames, CARD2_ANIM.banana, CARD2_ANIM.boomerang, CARD2_ANIM.boomerangStreak, ...CARD3_ANIM.frames].filter((f) => !sprites.some((s) => s.id === f.id)).length
    expect(cells).toHaveLength(sprites.length + extraFrames + 2)
    const seen = new Set<string>()
    const boxes: Array<{ x: number; y: number; w: number; h: number; id: string; src: string }> = []
    for (const c of cells) {
      expect(c.uvs).toHaveLength(8)
      expect(typeof c.src).toBe('string')
      expect(c.src.length).toBeGreaterThan(0)
      const atlas = c.src === TUTORIAL_ANIM_ATLAS.src
        ? TUTORIAL_ANIM_ATLAS
        : c.src === TUTORIAL_ANIM_CARD2_ATLAS.src
          ? TUTORIAL_ANIM_CARD2_ATLAS
          : c.src === TUTORIAL_ANIM_CARD3_ATLAS.src
            ? TUTORIAL_ANIM_CARD3_ATLAS
            : TUTORIAL_ATLAS
      const r = atlasRect(c.uvs, atlas.w, atlas.h)
      expect({ id: c.id, ...r }).toEqual({ id: c.id, x: r.x, y: r.y, w: c.w, h: c.h })
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(atlas.w)
      expect(r.y + r.h).toBeLessThanOrEqual(atlas.h)
      expect(seen.has(c.id)).toBe(false)
      seen.add(c.id)
      boxes.push({ ...r, id: c.id, src: c.src })
    }
    expect(seen.has(TUTORIAL_NAV.chevronLeft.id)).toBe(true)
    expect(seen.has(TUTORIAL_NAV.chevronRight.id)).toBe(true)
    for (const frame of CARD1_ANIM.frames) expect(seen.has(frame.id)).toBe(true)
    for (const frame of [...CARD2_ANIM.eFrames, ...CARD2_ANIM.fFrames, CARD2_ANIM.banana, CARD2_ANIM.boomerang, CARD2_ANIM.boomerangStreak]) expect(seen.has(frame.id)).toBe(true)
    for (const frame of CARD3_ANIM.frames) expect(seen.has(frame.id)).toBe(true)
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j]
        if (a.src !== b.src) continue
        const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
        expect({ a: a.id, b: b.id, overlap }).toEqual({ a: a.id, b: b.id, overlap: false })
      }
    }
  })

  it('loops a 4-frame card 1 pickup animation and keeps the score icons', () => {
    expect(CARD1_ANIM.frames).toHaveLength(4)
    expect(CARD1_ANIM.frameMs).toHaveLength(4)
    expect(CARD1_ANIM.w).toBe(564)
    expect(CARD1_ANIM.h).toBe(172)
    expect(CARD1_ANIM.frameMs[0]).toBeGreaterThanOrEqual(350)
    expect(CARD1_ANIM.frameMs[0]).toBeLessThanOrEqual(500)
    expect(CARD1_ANIM.frameMs[1]).toBeGreaterThanOrEqual(350)
    expect(CARD1_ANIM.frameMs[1]).toBeLessThanOrEqual(500)
    expect(CARD1_ANIM.frameMs[2]).toBeGreaterThanOrEqual(350)
    expect(CARD1_ANIM.frameMs[2]).toBeLessThanOrEqual(500)
    expect(CARD1_ANIM.frameMs[3]).toBeGreaterThan(CARD1_ANIM.frameMs[0])
    expect(CARD1_ANIM.frames.every((f) => f.w === CARD1_ANIM.w && f.h === CARD1_ANIM.h)).toBe(true)
    expect(card1AnimIndex(0)).toBe(0)
    expect(card1AnimIndex(CARD1_ANIM.frameMs[0] - 1)).toBe(0)
    expect(card1AnimIndex(CARD1_ANIM.frameMs[0])).toBe(1)
    expect(card1AnimIndex(CARD1_ANIM.frameMs[0] + CARD1_ANIM.frameMs[1])).toBe(2)
    expect(card1AnimIndex(CARD1_ANIM.frameMs[0] + CARD1_ANIM.frameMs[1] + CARD1_ANIM.frameMs[2])).toBe(3)
    expect(card1AnimIndex(card1AnimPeriodMs())).toBe(0)
    expect(card1AnimIndex(-1)).toBe(3)
    const afterWarm = (elapsed: number) => card1RowsAt(CARD1_ANIM_WARMUP_MS + elapsed)
    const row = afterWarm(CARD1_ANIM.frameMs[0] + CARD1_ANIM.frameMs[1] + CARD1_ANIM.frameMs[2] + 10)
    expect(row[0].items[0]).toEqual(CARD1_ANIM.frames[3])
    const icons = row[0].items.filter((it) => it.kind === 'sprite') as { id: string }[]
    const texts = row[0].items.filter((it) => it.kind === 'text') as { text: string, subKey?: string }[]
    expect(icons.some((s) => s.id === 'p1-stopwatch')).toBe(false)
    expect(texts.some((t) => t.text === '+1 PT' && t.subKey === 'tutorial.c1.perSecond')).toBe(true)
    expect(TUTORIAL_CARDS[0].rows[0].items[0]).toEqual(CARD1_FALLBACK)
    expect(CARD1_FALLBACK.src).toBe(TUTORIAL_ATLAS.src)
    expect(CARD1_FALLBACK.w).toBe(CARD1_ANIM.w)
    expect(CARD1_FALLBACK.h).toBe(CARD1_ANIM.h)
    expect(card1RowsAt(0)[0].items[0]).toEqual(CARD1_FALLBACK)
    expect(card1RowsAt(CARD1_ANIM_WARMUP_MS - 1)[0].items[0]).toEqual(CARD1_FALLBACK)
    expect(card1RowsAt(CARD1_ANIM_WARMUP_MS)[0].items[0]).toEqual(CARD1_ANIM.frames[0])
    const warm = tutorialWarmupSprites()
    expect(warm).toHaveLength(3)
    expect(warm[0].src).toBe(TUTORIAL_ATLAS.src)
    expect(warm[1].src).toBe(TUTORIAL_ANIM_ATLAS.src)
    expect(warm[2].src).toBe(TUTORIAL_ANIM_CARD2_ATLAS.src)
    expect(warm.every((s) => s.uvs.length === 8)).toBe(true)
    expect(TUTORIAL_ATLAS.src).toContain('atlas-ui-v9.png')
    expect(TUTORIAL_ANIM_ATLAS.src).toContain('atlas-anim-v9.png')
    expect(TUTORIAL_ANIM_CARD2_ATLAS.src).toContain('atlas-anim-card2-v11.png')
  })

  it('loops a 3-frame card 2 throw and banana animation with fixed E/F keys', () => {
    expect(CARD2_ANIM.eFrames).toHaveLength(3)
    expect(CARD2_ANIM.fFrames).toHaveLength(3)
    expect(CARD2_ANIM.frameMs).toHaveLength(3)
    expect(CARD2_ANIM.w).toBe(650)
    expect(CARD2_ANIM.h).toBe(76)
    expect(CARD2_ANIM.frameMs[2]).toBeGreaterThan(CARD2_ANIM.frameMs[0])
    expect(CARD2_ANIM.eFrames.every((f) => f.w === CARD2_ANIM.w && f.h === CARD2_ANIM.h)).toBe(true)
    expect(CARD2_ANIM.fFrames.every((f) => f.w === CARD2_ANIM.w && f.h === CARD2_ANIM.h)).toBe(true)
    expect(card2AnimIndex(0)).toBe(0)
    expect(card2AnimIndex(CARD2_ANIM.frameMs[0])).toBe(1)
    expect(card2AnimIndex(card2AnimPeriodMs())).toBe(0)
    expect(CARD2_FALLBACK_E.src).toBe(TUTORIAL_ATLAS.src)
    expect(CARD2_FALLBACK_F.src).toBe(TUTORIAL_ATLAS.src)
    const idle = card2RowsAt(0)
    expect(idle).toHaveLength(2)
    expect(idle[0].items[0]).toMatchObject({ id: 'p2-key-e', w: 69, h: 76 })
    expect(idle[1].items[0]).toMatchObject({ id: 'p2-key-f', w: 69, h: 76 })
    expect(idle[0].items[1]).toEqual(CARD2_FALLBACK_E)
    expect(idle[1].items[1]).toEqual(CARD2_FALLBACK_F)
    expect(card2RowsAt(CARD1_ANIM_WARMUP_MS - 1)[0].items[1]).toEqual(CARD2_FALLBACK_E)
    const live = card2RowsAt(CARD1_ANIM_WARMUP_MS)
    expect(live[0].items[0]).toMatchObject({ id: 'p2-key-e' })
    expect(live[0].items[1]).toEqual(CARD2_ANIM.eFrames[0])
    expect(live[1].items[1]).toEqual(CARD2_ANIM.fFrames[0])
    const last = card2RowsAt(CARD1_ANIM_WARMUP_MS + CARD2_ANIM.frameMs[0] + CARD2_ANIM.frameMs[1] + 10)
    expect(last[0].items[1]).toEqual(CARD2_ANIM.eFrames[2])
    expect(last[1].items[1]).toEqual(CARD2_ANIM.fFrames[2])
    expect(last[0].items[0]).toMatchObject({ id: 'p2-key-e' })
    // Keys stay put; frames use the full art length and stay clear of the PT title (~35px).
    const groupW = CARD2_ANIM.keyW + CARD2_ANIM.keyGap + CARD2_ANIM.w
    expect(groupW).toBe(735)
    expect(CARD2_ANIM_LEFT_EXTEND).toBe(233)
    expect(TUTORIAL_CARDS[1].rows).toEqual(card2RowsAt(0))
    expect(TUTORIAL_CARDS[1].align).toBe('start')
    // Dropped banana is its own sprite: hidden until the drop frame, then fixed in x behind the runner.
    const bananaX = CARD2_ANIM.keyW + CARD2_ANIM.keyGap + CARD2_ANIM.bananaX
    expect(CARD2_ANIM.banana.w).toBe(55)
    expect(CARD2_ANIM.banana.h).toBe(68)
    expect(CARD2_ANIM.bananaX).toBe(269)
    expect(live[0].behind).toBeUndefined()
    expect(live[1].behind).toBeUndefined()
    const dropAt = CARD1_ANIM_WARMUP_MS + CARD2_ANIM.frameMs[0] + 10
    const drop = card2RowsAt(dropAt)
    expect(drop[1].items[1]).toEqual(CARD2_ANIM.fFrames[1])
    expect(drop[1].behind).toEqual([{ item: CARD2_ANIM.banana, x: bananaX, y: CARD2_ANIM.bananaY }])
    expect(last[1].behind).toEqual([{ item: CARD2_ANIM.banana, x: bananaX, y: CARD2_ANIM.bananaY }])
    expect(last[1].behind![0].x).toBe(drop[1].behind![0].x)
    // E-row: thrower stays put; boomerang appears centered on the throw tick, then flies right.
    expect(CARD2_ANIM.boomerang.w).toBe(78)
    expect(CARD2_ANIM.boomerangStreak.w).toBe(162)
    expect(CARD2_ANIM.boomX).toBe(286)
    expect(CARD2_ANIM.boomEndX).toBeGreaterThan(CARD2_ANIM.boomX)
    const boomMid = CARD2_ANIM.keyW + CARD2_ANIM.keyGap + CARD2_ANIM.boomX
    const boomEnd = CARD2_ANIM.keyW + CARD2_ANIM.keyGap + CARD2_ANIM.boomEndX
    expect(drop[0].behind).toEqual([{ item: CARD2_ANIM.boomerang, x: boomMid, y: CARD2_ANIM.boomY }])
    expect(last[0].behind).toEqual([{ item: CARD2_ANIM.boomerangStreak, x: boomEnd, y: CARD2_ANIM.boomEndY }])
    const howto = fs.readFileSync(path.join(ROOT, 'src/ui/screens/HowToPlay.tsx'), 'utf8')
    const behindIdx = howto.indexOf('behind.map')
    const itemsIdx = howto.indexOf('row.items.map((item, i) => renderIcon')
    expect(behindIdx).toBeGreaterThan(0)
    expect(itemsIdx).toBeGreaterThan(behindIdx)
    expect(howto).toContain('width={u(m.stripW)}')
    expect(howto).not.toContain('u(m.stripW) - u(m.navW) + rightW')
    expect(howto).not.toContain('left: stripLeft')
    expect(howto).toContain("alignItems: 'center'")
    expect(howto).toContain("const pulse = side === 'right'")
    expect(howto).not.toContain('startT < 0.35')
    expect(howto).toContain('(!asStart || startT < 0.85)')
    expect(howto).not.toContain('&& startT < 0.85 &&')
    // Title Labels must keep a stable per-page identity during Next/Back slides.
    // Reusing a shared 'in' face and swapping its text caused the yellow title to flicker.
    expect(howto).toContain('key={`face-${pageIndex}`}')
    expect(howto).toContain('faceSlots')
    expect(howto).not.toContain("renderFace(page, 'in')")
    expect(howto).not.toContain("renderFace(cardSlideFrom, 'out')")
  })

  it('loops a 3-frame card 3 podium animation with coins and credit together', () => {
    expect(CARD3_ANIM.frames).toHaveLength(3)
    expect(CARD3_ANIM.frameMs).toHaveLength(3)
    expect(CARD3_ANIM.w).toBe(496)
    expect(CARD3_ANIM.h).toBe(172)
    expect(CARD3_ANIM.frameMs[0]).toBe(400)
    expect(CARD3_ANIM.frameMs[2]).toBeGreaterThan(CARD3_ANIM.frameMs[0])
    expect(CARD3_ANIM.frames.every((f) => f.w === CARD3_ANIM.w && f.h === CARD3_ANIM.h)).toBe(true)
    expect(CARD3_ANIM.frames.every((f) => f.src === TUTORIAL_ANIM_CARD3_ATLAS.src)).toBe(true)
    expect(CARD3_ANIM.frames.every((f) => f.src === TUTORIAL_ANIM_CARD2_ATLAS.src)).toBe(true)
    expect(TUTORIAL_ANIM_CARD3_ATLAS.src).toBe(TUTORIAL_ANIM_CARD2_ATLAS.src)
    expect(card3AnimIndex(0)).toBe(0)
    expect(card3AnimIndex(CARD3_ANIM.frameMs[0] - 1)).toBe(0)
    expect(card3AnimIndex(CARD3_ANIM.frameMs[0])).toBe(1)
    expect(card3AnimIndex(CARD3_ANIM.frameMs[0] + CARD3_ANIM.frameMs[1])).toBe(2)
    expect(card3AnimIndex(card3AnimPeriodMs())).toBe(0)
    expect(CARD3_FALLBACK).toEqual(CARD3_ANIM.frames[0])
    expect(card3RowsAt(0)[0].items[0]).toEqual(CARD3_FALLBACK)
    expect(card3RowsAt(CARD1_ANIM_WARMUP_MS - 1)[0].items[0]).toEqual(CARD3_FALLBACK)
    expect(card3RowsAt(CARD1_ANIM_WARMUP_MS)[0].items[0]).toEqual(CARD3_ANIM.frames[0])
    expect(card3RowsAt(CARD1_ANIM_WARMUP_MS + CARD3_ANIM.frameMs[0])[0].items[0]).toEqual(CARD3_ANIM.frames[1])
    expect(card3RowsAt(CARD1_ANIM_WARMUP_MS + CARD3_ANIM.frameMs[0] + CARD3_ANIM.frameMs[1] + 10)[0].items[0]).toEqual(CARD3_ANIM.frames[2])
    expect(TUTORIAL_CARDS[2].rows[0].items[0]).toEqual(CARD3_FALLBACK)
    const howto = fs.readFileSync(path.join(ROOT, 'src/ui/screens/HowToPlay.tsx'), 'utf8')
    expect(howto).toContain('card3RowsAt(nowMs - card3AnimStartedAt)')
    expect(howto).toContain('slidePages.includes(2)')
    expect(howto).toContain('let card3AnimStartedAt')
  })
})

describe('tutorial atlas preload wiring', () => {
  const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

  it('starts fetching all tutorial sheets at the very start of client main()', () => {
    const src = read('src/index.ts')
    const prime = src.indexOf('primeHelpCamera()')
    const preloadImport = src.indexOf("await import('./systems/tutorialTexturePreload')")
    const preloadCall = src.indexOf('preloadTutorialTextures()')
    const skybox = src.indexOf('setupSkybox')
    expect(prime).toBeGreaterThan(0)
    expect(preloadImport).toBeGreaterThan(prime)
    expect(preloadCall).toBeGreaterThan(preloadImport)
    expect(skybox).toBeGreaterThan(preloadCall)
    const between = src.slice(prime, skybox)
    expect(between).toContain('preloadTutorialTextures()')
    const awaits = between.match(/await import/g) || []
    expect(awaits).toHaveLength(1)
  })

  it('warms all tutorial sheets with opaque 32px off-canvas UI samples using real UVs', () => {
    for (const rel of ['src/ui/screens/HowToPlay.tsx', 'src/ui2/layers/TutorialPreloadLayer.tsx']) {
      const src = read(rel)
      expect(src).toContain('tutorialWarmupSprites()')
      expect(src).toContain('width: 32')
      expect(src).toContain('height: 32')
      expect(src).toContain('Color4.White()')
      expect(src).toContain('uvs: s.uvs')
      expect(src).toContain('left: -80')
    }
  })
})
