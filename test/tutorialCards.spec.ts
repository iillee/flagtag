import * as fs from 'fs'
import * as path from 'path'
import {
  TUTORIAL_ATLAS, TUTORIAL_CARDS, TUTORIAL_NAV, CARD1_ANIM, atlasRect, atlasUvs,
  tutorialIconSprites, tutorialAtlasCells, card1AnimIndex, card1AnimPeriodMs, card1RowsAt
} from '../src/shared/tutorialCards'

const ROOT = path.join(__dirname, '..')
const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function pngInfo(rel: string): { w: number; h: number; colorType: number } {
  const buf = fs.readFileSync(path.join(ROOT, rel))
  expect([...buf.subarray(0, 8)]).toEqual(PNG_SIG)
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), colorType: buf[25] }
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
  it('is four composed cards sampled from one atlas (no baked panels or loose icons)', () => {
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

  it('has a single RGBA atlas whose size matches TUTORIAL_ATLAS', () => {
    const info = pngInfo(TUTORIAL_ATLAS.src)
    expect(info).toEqual({ w: TUTORIAL_ATLAS.w, h: TUTORIAL_ATLAS.h, colorType: 6 })
  })

  it('maps every icon and both chevrons to a unique, in-bounds atlas cell', () => {
    const sprites = tutorialIconSprites()
    expect(sprites.length).toBeGreaterThanOrEqual(10)
    const cells = tutorialAtlasCells()
    const extraFrames = CARD1_ANIM.frames.filter((f) => !sprites.some((s) => s.id === f.id)).length
    expect(cells).toHaveLength(sprites.length + extraFrames + 2)
    const seen = new Set<string>()
    const boxes: Array<{ x: number; y: number; w: number; h: number; id: string }> = []
    for (const c of cells) {
      expect(c.uvs).toHaveLength(8)
      const r = atlasRect(c.uvs)
      expect({ id: c.id, ...r }).toEqual({ id: c.id, x: r.x, y: r.y, w: c.w, h: c.h })
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(TUTORIAL_ATLAS.w)
      expect(r.y + r.h).toBeLessThanOrEqual(TUTORIAL_ATLAS.h)
      expect(seen.has(c.id)).toBe(false)
      seen.add(c.id)
      boxes.push({ ...r, id: c.id })
    }
    expect(seen.has(TUTORIAL_NAV.chevronLeft.id)).toBe(true)
    expect(seen.has(TUTORIAL_NAV.chevronRight.id)).toBe(true)
    for (const frame of CARD1_ANIM.frames) expect(seen.has(frame.id)).toBe(true)
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j]
        const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
        expect({ a: a.id, b: b.id, overlap }).toEqual({ a: a.id, b: b.id, overlap: false })
      }
    }
  })

  it('loops a 4-frame card 1 pickup animation and keeps the score icons', () => {
    expect(CARD1_ANIM.frames).toHaveLength(4)
    expect(CARD1_ANIM.frameMs).toHaveLength(4)
    expect(CARD1_ANIM.w).toBe(668)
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
    const row = card1RowsAt(CARD1_ANIM.frameMs[0] + CARD1_ANIM.frameMs[1] + CARD1_ANIM.frameMs[2] + 10)
    expect(row[0].items[0]).toEqual(CARD1_ANIM.frames[3])
    const icons = row[0].items.filter((it) => it.kind === 'sprite') as { id: string }[]
    const texts = row[0].items.filter((it) => it.kind === 'text') as { text: string, subKey?: string }[]
    expect(icons.some((s) => s.id === 'p1-stopwatch')).toBe(true)
    expect(texts.some((t) => t.text === '+1 PT' && t.subKey === 'tutorial.c1.perSecond')).toBe(true)
    expect(TUTORIAL_CARDS[0].rows[0].items[0]).toEqual(CARD1_ANIM.frames[0])
  })
})
