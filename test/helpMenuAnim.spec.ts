import {
  HELP_CARD_SLIDE_SEC, HELP_MENU_ENTER_SEC, HELP_MENU_EXIT_SEC,
  cardSlideProgress, cardSlideX, easeInCubic, easeOutBack, easeOutCubic,
  helpMenuOffsetY, START_NAV_SEC, startNavProgress, startNavTargetWidth, startNavWidth,
  startNavFont, startNavPickLabel
} from '../src/shared/helpMenuAnim'

describe('help menu motion', () => {
  it('opens with a pop-up overshoot and settles at rest', () => {
    expect(HELP_MENU_ENTER_SEC).toBeGreaterThanOrEqual(0.3)
    expect(HELP_MENU_ENTER_SEC).toBeLessThanOrEqual(0.4)
    const start = helpMenuOffsetY('enter', 0, 200)
    expect(start.y).toBeCloseTo(200, 8)
    expect(start.done).toBe(false)
    const mid = helpMenuOffsetY('enter', HELP_MENU_ENTER_SEC * 0.85, 200)
    // easeOutBack overshoots past the rest position (negative = above rest)
    expect(mid.y).toBeLessThan(0)
    const end = helpMenuOffsetY('enter', HELP_MENU_ENTER_SEC, 200)
    expect(end.y).toBeCloseTo(0, 8)
    expect(end.done).toBe(true)
    expect(helpMenuOffsetY('idle', 0, 200)).toEqual({ y: 0, done: true })
  })

  it('closes with an ease-in slide down and finishes on time', () => {
    expect(HELP_MENU_EXIT_SEC).toBeGreaterThanOrEqual(0.3)
    expect(HELP_MENU_EXIT_SEC).toBeLessThanOrEqual(0.4)
    const start = helpMenuOffsetY('exit', 0, 200)
    expect(start.y).toBe(0)
    expect(start.done).toBe(false)
    const mid = helpMenuOffsetY('exit', HELP_MENU_EXIT_SEC * 0.5, 200)
    // ease-in: less than halfway down at t=0.5
    expect(mid.y).toBeGreaterThan(0)
    expect(mid.y).toBeLessThan(100)
    expect(mid.y).toBeCloseTo(200 * easeInCubic(0.5), 8)
    const end = helpMenuOffsetY('exit', HELP_MENU_EXIT_SEC, 200)
    expect(end.y).toBeCloseTo(200, 8)
    expect(end.done).toBe(true)
  })

  it('slides Next out to the left and Back out to the right', () => {
    expect(HELP_CARD_SLIDE_SEC).toBeGreaterThanOrEqual(0.25)
    expect(HELP_CARD_SLIDE_SEC).toBeLessThanOrEqual(0.3)
    expect(cardSlideProgress(0)).toBe(0)
    expect(cardSlideProgress(HELP_CARD_SLIDE_SEC)).toBe(1)
    const next = cardSlideX(1, 1, 400)
    expect(next.outX).toBe(-400)
    expect(next.inX).toBe(0)
    expect(next.done).toBe(true)
    const nextMid = cardSlideX(0, 1, 400)
    expect(nextMid.outX).toBe(0)
    expect(nextMid.inX).toBe(400)
    const back = cardSlideX(1, -1, 400)
    expect(back.outX).toBe(400)
    expect(back.inX).toBe(0)
    expect(easeOutBack(0)).toBeCloseTo(0, 8)
    expect(easeOutBack(1)).toBeCloseTo(1, 8)
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5)
  })

  it('expands the last-card Next pill to a square Start width in 0.25s and shrinks back', () => {
    expect(START_NAV_SEC).toBeCloseTo(0.25, 8)
    expect(startNavProgress(0, 1, 0)).toBeCloseTo(0, 8)
    expect(startNavProgress(0, 1, START_NAV_SEC)).toBeCloseTo(1, 8)
    const mid = startNavProgress(0, 1, START_NAV_SEC * 0.5)
    expect(mid).toBeGreaterThan(0.5)
    expect(mid).toBeLessThan(1)
    expect(startNavProgress(1, 0, START_NAV_SEC)).toBeCloseTo(0, 8)
    expect(startNavWidth(88, 184, 0)).toBe(88)
    expect(startNavWidth(88, 184, 1)).toBe(184)
    // Wide 1920x1080-like: the 96 extra design units fit in the right margin, so the target is a square.
    const wide = startNavTargetWidth(88, 184, 1920, 672, 0.361)
    expect(wide).toBe(184)
    // Portrait / stacked: little right margin, so the button grows but stays on-screen.
    const stacked = startNavTargetWidth(72, 270, 390, 351, 0.327)
    expect(stacked).toBeGreaterThan(72)
    expect(stacked).toBeLessThan(270)
    expect(startNavPickLabel('Empezar', 'Jugar', 36, 160)).toBe('Empezar')
    expect(startNavPickLabel('Empezar', 'Jugar', 36, 80)).toBe('Jugar')
    expect(startNavFont(184)).toBeGreaterThanOrEqual(28)
    expect(startNavFont(100)).toBeLessThan(startNavFont(184))
  })
})
