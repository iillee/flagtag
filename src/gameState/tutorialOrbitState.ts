/**
 * Session state for click-and-drag orbit while the tutorial flag-cam is up.
 * The HowToPlay drag layer calls begin/end; the flag-cam system ticks it
 * with pointer deltas. No SDK imports.
 */
import { FLAG_FOLLOW } from '../shared/flagFollowCam'
import {
  createTutorialOrbitDragState,
  beginOrbitDrag,
  endOrbitDrag,
  consumeClickClose,
  cancelOrbitDrag,
  type TutorialOrbitDragState
} from '../shared/tutorialOrbitDrag'
import { markIdleActivity } from './idleFollowState'

let state: TutorialOrbitDragState = createTutorialOrbitDragState()

export function getTutorialOrbitDrag(): TutorialOrbitDragState {
  return state
}

/** The pointer went down on the empty drag layer (not a tutorial button). */
export function beginTutorialOrbitDrag(x: number = 0, y: number = 0): void {
  beginOrbitDrag(state, x, y)
  markIdleActivity()
}

/** The pointer was released, or we lost the press. */
export function endTutorialOrbitDrag(): void {
  if (!state.held) return
  endOrbitDrag(state)
  markIdleActivity()
}

export function resetTutorialOrbitDrag(height: number = FLAG_FOLLOW.defaultHeight): void {
  state = createTutorialOrbitDragState(height)
}

/** True once if the last catcher press was a short click, not a drag. */
export function consumeTutorialClickClose(): boolean {
  return consumeClickClose(state)
}

/** Drop a press that landed on UI or Explorer chrome, without closing help. */
export function cancelTutorialOrbitDrag(): void {
  cancelOrbitDrag(state)
}
