/**
 * Server-side flag pickup distance. The client prompt and auto-pickup check
 * stay at 4.5 m (`AUTO_PICKUP_RADIUS` in flagSystem.ts). Live playtest logs
 * rejected honest pickups at 4.50-4.53 m against that radius because of
 * position lag, so the server accepts a 0.25 m slack.
 */
export const PICKUP_RADIUS = 4.75

/** Whether a player-to-flag distance is close enough for the server to accept a pickup. */
export function isWithinServerPickupRange(distance: number): boolean {
  return Number.isFinite(distance) && distance <= PICKUP_RADIUS
}
