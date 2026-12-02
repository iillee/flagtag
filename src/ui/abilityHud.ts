/**
 * Shared E/F ability HUD helpers: ready-state tooltip copy and load-bar fill.
 */
import { Color4 } from '@dcl/sdk/math'
import { registerSystem } from '../systems/systemManager'
import { playAbilityReadySound } from './uiSounds'
import { abilityReadySfxEdge } from '../shared/abilityReadySfx'
import { t } from '../shared/i18n'
import {
  chargeLoadColor, LOAD_RECHARGE as RECHARGE, LOAD_BURNOUT as BURNOUT, type LoadColor,
} from '../shared/abilityLoad'
import { isTrapOnCooldown, getTrapReadyFill } from '../systems/trapSystem'
import {
  isProjectileOnCooldown, getProjectileReadyFill,
  getChargeFraction, getIsCharging, getBurnoutFlash,
} from '../systems/projectile'

function c4(c: LoadColor): Color4 {
  return Color4.create(c.r, c.g, c.b, c.a)
}
export const LOAD_RECHARGE = c4(RECHARGE)

/** Ready-state CTA. Same keyless label on desktop and mobile. */
export function abilityThrowLabel(): string {
  return t('ability.throw.short')
}

export function abilityDropLabel(): string {
  return t('ability.drop.short')
}

export function projectileLoadFill(): { fraction: number, color: Color4 } | undefined {
  if (getBurnoutFlash()) return { fraction: 1, color: c4(BURNOUT) }
  if (getIsCharging()) {
    const cf = getChargeFraction()
    return { fraction: cf, color: c4(chargeLoadColor(cf)) }
  }
  const fill = getProjectileReadyFill()
  if (fill >= 0.999 || isProjectileOnCooldown() === false) return undefined
  return { fraction: fill, color: LOAD_RECHARGE }
}

export function trapLoadFill(): { fraction: number, color: Color4 } | undefined {
  if (!isTrapOnCooldown()) return undefined
  return { fraction: getTrapReadyFill(), color: LOAD_RECHARGE }
}

/** Ready/loaded: not on cooldown, not charging, not in burnout. */
export function isProjectileReady(): boolean {
  return projectileLoadFill() === undefined
}

export function isTrapReady(): boolean {
  return trapLoadFill() === undefined
}

let readySfxPrimed = false
let prevProjectileReady = false
let prevTrapReady = false
let readySfxRegistered = false

/** Rising-edge one-shot: local player only, not on the first (already-ready) sample. */
export function tickAbilityReadySfx(): void {
  const nowE = isProjectileReady()
  const nowF = isTrapReady()
  if (!readySfxPrimed) {
    readySfxPrimed = true
    prevProjectileReady = nowE
    prevTrapReady = nowF
    return
  }
  if (abilityReadySfxEdge(prevProjectileReady, prevTrapReady, nowE, nowF)) {
    playAbilityReadySound()
  }
  prevProjectileReady = nowE
  prevTrapReady = nowF
}

export function setupAbilityReadySfx(): void {
  if (readySfxRegistered) return
  readySfxRegistered = true
  registerSystem(tickAbilityReadySfx)
}
