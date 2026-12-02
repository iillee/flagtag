/**
 * Pure rules for help mode (tutorial + flag camera). No SDK imports.
 *
 * - The camera may start whenever a flag target and the local player position are known,
 *   including when the local player IS the carrier (the flag is then on the avatar, and the
 *   orbit simply circles it).
 * - The avatar input lock is held only while the help camera is actually running (gliding in
 *   or holding), so a camera that cannot start never leaves the player frozen.
 */
export type HelpCamPhase = 'off' | 'in' | 'hold' | 'out'

/** The help camera has a target to orbit. Carrying the flag yourself does not block it. */
export function canStartHelpCam(flagKnown: boolean, playerPosKnown: boolean): boolean {
  return flagKnown && playerPosKnown
}

export interface HelpLockInput {
  overlayVisible: boolean
  /** Spectator, cinematic, death, interior ... owns the view. */
  blocked: boolean
  spectator: boolean
  camPhase: HelpCamPhase
}

/** Avatar movement is locked (like spectator) only while the help camera is running. */
export function helpInputLockWanted(i: HelpLockInput): boolean {
  if (!i.overlayVisible || i.blocked || i.spectator) return false
  return i.camPhase === 'in' || i.camPhase === 'hold'
}

/**
 * If the local player dies while help is open, close it (same cleanup as the red X)
 * so the death / respawn flow and gravestone UI can run.
 */
export function helpShouldCloseOnDeath(opts: { overlayVisible: boolean, dead: boolean }): boolean {
  return opts.overlayVisible && opts.dead
}
