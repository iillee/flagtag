/**
 * UI flag + activity hook for the idle flag-follow camera. No SDK imports — the system
 * toggles `active` and the hint layer reads it.
 */
export const idleFollowState = {
  active: false,
  /** Bumped by UI clicks (tutorial buttons etc.) that inputSystem can't see. */
  activityCount: 0
}

/** Call from UI handlers: counts as player input and restarts the idle timer. */
export function markIdleActivity(): void {
  idleFollowState.activityCount++
}
