/**
 * overlayState.ts — Simple boolean visibility state for all overlay panels.
 * No ECS components needed — these are local UI toggles.
 */
import { markIdleActivity } from './idleFollowState'
import { prepareHelpMode } from './prepareHelpMode'
import { setHelpMusicActive } from '../systems/musicSetup'
import type { HelpMenuAnimKind } from '../shared/helpMenuAnim'

// ── Win Condition / How To Play ──
// The same flag drives the tutorial carousel (src/ui/screens/HowToPlay.tsx). Every load
// starts with it open on panel 1 and the camera on the flag; "?" reopens it later. While
// it is open the camera sits on the flag (systems/idleFollowSystem.ts).
let winConditionOverlayVisible = true
let tutorialPage = 0
/** True while the close slide is still on screen after help mode has already ended. */
let helpMenuClosing = false
let helpMenuAnimKind: HelpMenuAnimKind = 'enter'
let helpMenuAnimStartedAt = 0

export function getWinConditionOverlayVisible(): boolean { return winConditionOverlayVisible }
/** Mount the help strip: open, or still sliding out after a close. */
export function getHelpMenuUiVisible(): boolean { return winConditionOverlayVisible || helpMenuClosing }
export function isHelpMenuClosing(): boolean { return helpMenuClosing }
export function getHelpMenuAnim(): { kind: HelpMenuAnimKind, startedAt: number } {
  return { kind: helpMenuAnimKind, startedAt: helpMenuAnimStartedAt }
}
export function markHelpMenuAnimStarted(nowMs: number): void {
  if (helpMenuAnimStartedAt === 0) helpMenuAnimStartedAt = nowMs
}
export function finishHelpMenuClose(): void {
  helpMenuClosing = false
  helpMenuAnimKind = 'idle'
  helpMenuAnimStartedAt = 0
}
export function setWinConditionOverlayVisible(visible: boolean): void {
  // Always reopen on the first card.
  if (visible && (!winConditionOverlayVisible || helpMenuClosing)) {
    tutorialPage = 0
    leaderboardOverlayVisible = false
    // Keep the piano up if idle spectator is handing off into help, then
    // dismiss idle. setHelpMusicActive below is idempotent.
    setHelpMusicActive(true)
    prepareHelpMode()
    if (!winConditionOverlayVisible || helpMenuClosing) markIdleActivity()
    helpMenuClosing = false
    helpMenuAnimKind = 'enter'
    helpMenuAnimStartedAt = 0
    winConditionOverlayVisible = true
    return
  }
  if (!visible && winConditionOverlayVisible) {
    markIdleActivity()
    setHelpMusicActive(false)
    winConditionOverlayVisible = false
    helpMenuClosing = true
    helpMenuAnimKind = 'exit'
    helpMenuAnimStartedAt = Date.now()
  }
}
export function toggleWinConditionOverlay(): void { setWinConditionOverlayVisible(!winConditionOverlayVisible) }
export function getTutorialPage(): number { return tutorialPage }
export function setTutorialPage(page: number): void { tutorialPage = Math.max(0, Math.floor(page)) }
export function openTutorial(): void { setWinConditionOverlayVisible(true) }

// ── Leaderboard ──
let leaderboardOverlayVisible = false
export function getLeaderboardOverlayVisible(): boolean { return leaderboardOverlayVisible }
export function setLeaderboardOverlayVisible(visible: boolean): void { leaderboardOverlayVisible = visible }
export function toggleLeaderboardOverlay(): void { leaderboardOverlayVisible = !leaderboardOverlayVisible }


