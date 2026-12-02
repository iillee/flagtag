import { canStartHelpCam, helpInputLockWanted, helpShouldCloseOnDeath, type HelpLockInput } from '../src/shared/helpMode'
import { helpModeState, isHelpModeActive } from '../src/gameState/helpModeState'
import { createTutorialCamState, tickTutorialCam } from '../src/shared/tutorialCam'

const base: HelpLockInput = { overlayVisible: true, blocked: false, spectator: false, camPhase: 'hold' }

describe('help camera target', () => {
  it('starts with a known flag and player, even when the local player is carrying the flag', () => {
    expect(canStartHelpCam(true, true)).toBe(true)
    expect(canStartHelpCam(false, true)).toBe(false)
    expect(canStartHelpCam(true, false)).toBe(false)
  })

  it('the tutorial cam machine starts for a carrier exactly like a non-carrier (hasFlag is all it sees)', () => {
    const s = createTutorialCamState()
    const ev = tickTutorialCam(s, {
      dt: 0.1, overlayVisible: true, blocked: false, hasFlag: canStartHelpCam(true, true), stolen: false
    })
    expect(ev).toBe('start')
    expect(s.phase).toBe('in')
  })
})

describe('help input lock', () => {
  it('locks only while the camera is running (in / hold)', () => {
    expect(helpInputLockWanted({ ...base, camPhase: 'in' })).toBe(true)
    expect(helpInputLockWanted({ ...base, camPhase: 'hold' })).toBe(true)
    expect(helpInputLockWanted({ ...base, camPhase: 'off' })).toBe(false)
    expect(helpInputLockWanted({ ...base, camPhase: 'out' })).toBe(false)
  })

  it('never locks without help open, or during death / cinematic / interior / spectator', () => {
    expect(helpInputLockWanted({ ...base, overlayVisible: false })).toBe(false)
    expect(helpInputLockWanted({ ...base, blocked: true })).toBe(false)
    expect(helpInputLockWanted({ ...base, spectator: true })).toBe(false)
  })
})

describe('help mode ability gate', () => {
  it('exposes the mirror flag that E / F ability systems read', () => {
    helpModeState.active = false
    expect(isHelpModeActive()).toBe(false)
    helpModeState.active = true
    expect(isHelpModeActive()).toBe(true)
    helpModeState.active = false
  })
})

describe('help closes on death', () => {
  it('closes only when help is open and the local player has died', () => {
    expect(helpShouldCloseOnDeath({ overlayVisible: true, dead: true })).toBe(true)
    expect(helpShouldCloseOnDeath({ overlayVisible: true, dead: false })).toBe(false)
    expect(helpShouldCloseOnDeath({ overlayVisible: false, dead: true })).toBe(false)
    expect(helpShouldCloseOnDeath({ overlayVisible: false, dead: false })).toBe(false)
  })
})
