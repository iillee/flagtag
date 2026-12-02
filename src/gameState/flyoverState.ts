/**
 * flyoverState.ts — kept as a safe "open the tutorial" entry point.
 *
 * Every load already starts with the tutorial open and the camera on the flag
 * (overlayState starts visible; the title splash is skipped). This helper remains
 * for the leftover splash-dismiss path and is safe to call more than once. "?"
 * also reopens the tutorial. While it is open, the flag-cam in
 * systems/idleFollowSystem.ts glides to the flag and holds, then glides back on close.
 *
 * No SDK imports, so UI code never imports camera code.
 */
import { openTutorial } from './overlayState'

/** Opens the tutorial if it is not already open. Safe to call more than once. */
export function beginOnboarding(): void {
  openTutorial()
}
