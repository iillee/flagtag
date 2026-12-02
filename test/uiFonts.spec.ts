import * as fs from 'fs'
import * as path from 'path'
import {
  FONT_INTERSTATE, FONT_INTERSTATE_BOLD,
  UI_FONT_BOLD, UI_FONT_BODY, UI_FONT_SYMBOL, WORLD_FONT_BOLD, UI_FONT_FALLBACK
} from '../src/shared/uiFonts'

const ROOT = path.resolve(__dirname, '..')

describe('shared UI fonts', () => {
  it('points at the Interstate TTF files in scene content', () => {
    expect(fs.existsSync(path.join(ROOT, FONT_INTERSTATE))).toBe(true)
    expect(fs.existsSync(path.join(ROOT, FONT_INTERSTATE_BOLD))).toBe(true)
    expect(UI_FONT_FALLBACK).toBe('sans-serif')
    expect(UI_FONT_BOLD).toEqual({ font: 'sans-serif', fontSrc: FONT_INTERSTATE_BOLD })
    expect(UI_FONT_BODY).toEqual({ font: 'sans-serif', fontSrc: FONT_INTERSTATE })
    expect(UI_FONT_SYMBOL).toEqual({ font: 'sans-serif' })
    expect(UI_FONT_SYMBOL).not.toHaveProperty('fontSrc')
    expect(WORLD_FONT_BOLD).toEqual({ fontSrc: FONT_INTERSTATE_BOLD })
  })

  it('keeps the close X and scrollbar arrows on the default font', () => {
    const howto = fs.readFileSync(path.join(ROOT, 'src/ui/screens/HowToPlay.tsx'), 'utf8')
    const idx = howto.indexOf('{...UI_FONT_SYMBOL}')
    expect(idx).toBeGreaterThan(0)
    const around = howto.slice(idx, idx + 400)
    expect(around.includes(String.fromCharCode(0xD7))).toBe(true)
    expect(around).not.toContain('FONT_INTERSTATE')
    expect(howto).toContain('const closeTop = Math.max(8, u(m.borderW + 6))')
    expect(howto).toContain('top: closeTop')
    expect(howto).toContain('right: closeInset')
    const bar = fs.readFileSync(path.join(ROOT, 'src/ui/components/Scrollbar.tsx'), 'utf8')
    expect(bar).toContain('{...UI_FONT_SYMBOL}')
    expect(bar.includes(String.fromCharCode(0x25B2))).toBe(true)
    expect(bar.includes(String.fromCharCode(0x25BC))).toBe(true)
  })

  it('renders every close or dismiss X with the default sans-serif, never Interstate', () => {
    const walk = (dir: string, acc: string[] = []): string[] => {
      for (const name of fs.readdirSync(dir)) {
        if (name === 'node_modules' || name === '.git' || name === 'bin') continue
        const pth = path.join(dir, name)
        if (fs.statSync(pth).isDirectory()) walk(pth, acc)
        else if (/\.(ts|tsx)$/.test(name)) acc.push(pth)
      }
      return acc
    }
    const times = String.fromCharCode(0xD7)
    const closeRe = new RegExp(times + '|' + String.fromCharCode(0x2715) + '|' + String.fromCharCode(0x2716))
    let labels = 0
    for (const file of walk(path.join(ROOT, 'src'))) {
      const src = fs.readFileSync(file, 'utf8')
      const labelTags = src.match(/<Label\b[\s\S]*?>/g) || []
      for (const tag of labelTags) {
        if (!closeRe.test(tag)) continue
        labels += 1
        expect(tag).toContain('UI_FONT_SYMBOL')
        expect(tag).not.toContain('FONT_INTERSTATE')
        expect(tag).not.toContain('fontSrc')
        if (!/isExit \? UI_FONT_SYMBOL/.test(tag)) {
          expect(tag).not.toContain('UI_FONT_BOLD')
          expect(tag).not.toContain('UI_FONT_BODY')
        }
      }
      if (src.includes("label: '" + times + "'") || src.includes('label: "' + times + '"')) {
        expect(src).toMatch(/isExit \? UI_FONT_SYMBOL/)
        labels += 1
      }
    }
    expect(labels).toBeGreaterThanOrEqual(8)
  })
})
