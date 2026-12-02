/**
 * Pure idle-follow state machine (no SDK imports).
 *
 * After IDLE_FOLLOW_DELAY_SEC with no input and no meaningful position change,
 * the local camera may enter flag-follow mode. Any input, a real move, or a
 * blocking camera/UI (spectate, cinematic, death, interior, …) exits immediately
 * and resets the timer.
 */
export const IDLE_FOLLOW_DELAY_SEC = 30

/** Displacement (meters) larger than this counts as movement, not idle. */
export const IDLE_MOVE_THRESHOLD_M = 0.45

export type IdleFollowPhase = 'watching' | 'following'

export interface IdleFollowState {
  phase: IdleFollowPhase
  idleSec: number
}

export interface IdleFollowTick {
  dt: number
  /** Keys, clicks, jump, or action buttons this frame. */
  hasInput: boolean
  /** Player position moved more than IDLE_MOVE_THRESHOLD_M. */
  moved: boolean
  /**
   * Another camera or overlay owns the view: spectator, cinematic, title splash,
   * death/respawn, or the dungeon interior. (The tutorial no longer blocks: while it is
   * open the tutorial flag-cam runs instead, see shared/tutorialCam.ts.)
   */
  blocked: boolean
  /** We know where the flag (or its carrier) is this frame. */
  hasFlag: boolean
}

export type IdleFollowEvent = 'none' | 'enter' | 'exit-input' | 'exit-block'

export function createIdleFollowState(): IdleFollowState {
  return { phase: 'watching', idleSec: 0 }
}

/** True when the player has moved far enough to count as activity. */
export function exceededIdleMove(dx: number, dy: number, dz: number, threshold: number = IDLE_MOVE_THRESHOLD_M): boolean {
  return dx * dx + dy * dy + dz * dz > threshold * threshold
}

/**
 * Advance the machine by one frame. The caller is responsible for taking the
 * camera when the event is 'enter' and releasing it on either exit event.
 */
export function tickIdleFollow(state: IdleFollowState, input: IdleFollowTick): IdleFollowEvent {
  const dt = Number.isFinite(input.dt) ? Math.max(0, input.dt) : 0

  if (input.blocked) {
    state.idleSec = 0
    if (state.phase === 'following') {
      state.phase = 'watching'
      return 'exit-block'
    }
    return 'none'
  }

  if (input.hasInput || input.moved) {
    state.idleSec = 0
    if (state.phase === 'following') {
      state.phase = 'watching'
      return 'exit-input'
    }
    return 'none'
  }

  state.idleSec += dt

  if (state.phase === 'watching' && state.idleSec >= IDLE_FOLLOW_DELAY_SEC && input.hasFlag) {
    state.phase = 'following'
    return 'enter'
  }

  return 'none'
}
