/**
 * Pure helpers for idle-timeout entry into spectator mode (no SDK imports).
 * After IDLE_FOLLOW_DELAY_SEC the client opens real spectator mode instead of
 * the old idle-only flag-follow camera. Auto-orbit uses the same 50 s period
 * as IDLE_ORBIT. Idle spectator is a pure auto-orbit: no spectator HUD, no
 * click-and-drag, and no WASD/E/F steering. Any click or any key/button press
 * ends it and restores control. Manual spectator (no fromIdle) still uses
 * WASD/E/F to steer, shows its HUD, and exits only from its close button.
 */
import type { SpectatorMode } from './clientState'

/** True when the 30 s idle timer may open spectator (not if already spectating, or another camera owns the view). */
export function canEnterIdleSpectator(opts: {
  alreadySpectating: boolean
  cameraOwned: boolean
  blocked: boolean
}): boolean {
  return !opts.alreadySpectating && !opts.cameraOwned && !opts.blocked
}

/**
 * Auto-orbit for the whole idle-entered flag follow. Drag and WASD are disabled
 * in idle, so this no longer waits on a resume flag or steering.
 */
export function idleSpectatorShouldAutoOrbit(opts: {
  fromIdle: boolean
  mode: SpectatorMode
}): boolean {
  return opts.fromIdle && opts.mode === 'flag'
}

/** Movement and action keys that end idle spectator. IA_POINTER is handled separately as any-click exit. */
export interface IdleSpectatorExitKeys {
  left: boolean
  right: boolean
  forward: boolean
  backward: boolean
  primary: boolean
  secondary: boolean
  jump: boolean
  walk: boolean
  action3?: boolean
  action4?: boolean
  action5?: boolean
  action6?: boolean
}

export function idleSpectatorKeyExit(keys: IdleSpectatorExitKeys): boolean {
  return !!(keys.left || keys.right || keys.forward || keys.backward ||
    keys.primary || keys.secondary || keys.jump || keys.walk ||
    keys.action3 || keys.action4 || keys.action5 || keys.action6)
}

/**
 * Idle-entered spectator ends on any click, any movement/action key, or actual
 * avatar movement. Manual spectator never matches, even if those signals are true.
 */
export function idleSpectatorShouldExit(opts: {
  fromIdle: boolean
  clickClose: boolean
  keyPressed: boolean
  moved?: boolean
}): boolean {
  if (!opts.fromIdle) return false
  return opts.clickClose || opts.keyPressed || !!opts.moved
}
