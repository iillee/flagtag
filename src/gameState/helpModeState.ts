/**
 * Whether help mode currently owns the avatar's input (mirrors the InputModifier lock).
 * Ability systems (boomerang E, banana F, ...) read this so they don't fire while the
 * player is steering the help camera. No SDK imports; written by systems/idleFollowSystem.ts.
 */
export const helpModeState = { active: false }

export function isHelpModeActive(): boolean {
  return helpModeState.active
}
