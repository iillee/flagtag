import { EXPLORER_CHROME, isExplorerChromePoint, tutorialDragCatcherRects } from '../src/shared/tutorialClickIgnore'

describe('tutorial orbit-drag catcher leaves Explorer chrome uncovered', () => {
  const W = 1920
  const H = 1080

  it('treats the left sidebar and bottom-left chat as chrome', () => {
    expect(isExplorerChromePoint(10, 10, W, H)).toBe(true)
    expect(isExplorerChromePoint(EXPLORER_CHROME.sidebarW - 1, H / 2, W, H)).toBe(true)
    expect(isExplorerChromePoint(20, H - 20, W, H)).toBe(true)
    expect(isExplorerChromePoint(EXPLORER_CHROME.chatW - 1, H - EXPLORER_CHROME.chatH + 1, W, H)).toBe(true)
  })

  it('does not treat the open scene (or the tutorial strip area) as Explorer chrome', () => {
    expect(isExplorerChromePoint(W / 2, H / 2, W, H)).toBe(false)
    expect(isExplorerChromePoint(EXPLORER_CHROME.sidebarW + 8, 80, W, H)).toBe(false)
    expect(isExplorerChromePoint(EXPLORER_CHROME.chatW + 8, H - 40, W, H)).toBe(false)
    expect(isExplorerChromePoint(W - 40, H - 40, W, H)).toBe(false)
  })

  it('cuts catcher holes that leave the sidebar and chat uncovered, and cover the rest', () => {
    const rects = tutorialDragCatcherRects(W, H)
    expect(rects.length).toBe(2)
    const hits = (x: number, y: number) => rects.some((r) => x >= r.left && x < r.left + r.width && y >= r.top && y < r.top + r.height)
    expect(hits(10, 10)).toBe(false)
    expect(hits(20, H - 20)).toBe(false)
    expect(hits(EXPLORER_CHROME.chatW - 1, H - 10)).toBe(false)
    expect(hits(W / 2, H / 2)).toBe(true)
    expect(hits(EXPLORER_CHROME.chatW + 8, H - 10)).toBe(true)
    expect(hits(W - 10, H - 10)).toBe(true)
    const area = rects.reduce((s, r) => s + r.width * r.height, 0)
    expect(area).toBeLessThan(W * H)
    expect(area).toBeGreaterThan(W * H * 0.7)
  })
})
