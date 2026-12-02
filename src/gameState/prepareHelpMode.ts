/**
 * Close competing UI when help mode opens, so the tutorial camera and
 * input lock can start cleanly. Spectator hands off immediately (no exit
 * grace period, which would otherwise block the help camera for a second).
 *
 * The leaderboard flag is cleared by overlayState itself, to avoid a
 * circular import with this module.
 */
import { exitSpectatorMode, isSpectatorMode } from '../systems/spectatorSystem'
import {
  hideChestPopup, hideMailboxPopup, hideGravestonePopup, mobileState, hover
} from '../ui/uiState'

/** Dismiss spectator, chest/store, mailbox, gravestone and the mobile scoreboard. */
export function prepareHelpMode(): void {
  if (isSpectatorMode()) exitSpectatorMode({ handoff: true })
  hideChestPopup()
  hideMailboxPopup()
  hideGravestonePopup()
  mobileState.scoreboardVisible = false
  hover.closeMailbox = false
  hover.closeChest = false
  hover.closeLeaderboard = false
  hover.closeSpectator = false
}
