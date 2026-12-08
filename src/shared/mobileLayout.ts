/**
 * Pure mobile (landscape phone) layout numbers: where the Explorer's own touch controls
 * sit, and where our ability buttons and help strip go relative to them. No SDK imports.
 *
 * The jump button, emote button and chat button are drawn by the Explorer, not by the
 * scene, so we can only place our UI around them. Their positions below were measured from
 * Luke's Android landscape screenshots (2424x1080 and 2367x1042; the scene canvas is
 * ~1.5 screen px per canvas px, i.e. about 1616x720). Each is stored as a fraction of the
 * canvas HEIGHT, because the Explorer scales its controls with screen height. If the
 * Explorer moves a control, change the fractions here and nothing else.
 */
export const MOBILE_NATIVE = {
  /** Jump button centre, measured from the right edge (fraction of canvas height). */
  jumpCenterRightFrac: 0.258,
  /** Jump button centre, measured from the bottom edge. */
  jumpCenterBottomFrac: 0.171,
  /** Jump button radius. */
  jumpRadiusFrac: 0.108,
  /** Right edge of the emote button, measured from the left edge. */
  emoteRightFrac: 0.26,
  /** Gap under the Explorer's own buttons (emote / jump). Our docked UI uses the same gap. */
  bottomGapFrac: 0.0625,
  /** Clear space kept between the help strip and the neighbouring native buttons. */
  sideGapFrac: 0.03
} as const

export interface MobileNativeBox {
  jumpCenterRight: number
  jumpCenterBottom: number
  jumpRadius: number
  /** Distance from the bottom edge to the top of the jump circle. */
  jumpTop: number
  /** Distance from the right edge to the left edge of the jump circle. */
  jumpLeft: number
  emoteRight: number
  bottomGap: number
  sideGap: number
}

export function mobileNativeBox(canvasH: number): MobileNativeBox {
  const h = canvasH > 0 ? canvasH : 720
  const N = MOBILE_NATIVE
  const jumpCenterRight = N.jumpCenterRightFrac * h
  const jumpCenterBottom = N.jumpCenterBottomFrac * h
  const jumpRadius = N.jumpRadiusFrac * h
  return {
    jumpCenterRight,
    jumpCenterBottom,
    jumpRadius,
    jumpTop: jumpCenterBottom + jumpRadius,
    jumpLeft: jumpCenterRight + jumpRadius,
    emoteRight: N.emoteRightFrac * h,
    bottomGap: Math.round(N.bottomGapFrac * h),
    sideGap: Math.round(N.sideGapFrac * h)
  }
}

export interface MobileActionStack {
  /** Slot size actually used (<= the requested size; smaller only on very short screens). */
  size: number
  /** size / requested size, for scaling icons. */
  k: number
  /** Distance from the right edge to the slot's right edge; centres the slot on the jump button. */
  right: number
  /** Distance from the bottom edge to the bottom of the boomerang slot (directly above jump). */
  boomerangBottom: number
  /** Distance from the bottom edge to the bottom of the banana slot (above the boomerang). */
  trapBottom: number
  gap: number
  /** Distance from the top edge to the top of the banana slot. */
  topClearance: number
}

/**
 * Vertical stack above the jump button: boomerang directly above jump, banana above it,
 * every slot centred on the jump button's centre line. On a short screen the slots shrink
 * (never below half size) so the banana stays under the top HUD (`hudBottom`, canvas px
 * from the top edge).
 */
export function mobileActionStack(canvasH: number, requestedSize: number, hudBottom: number): MobileActionStack {
  const h = canvasH > 0 ? canvasH : 720
  const n = mobileNativeBox(h)
  const gap = Math.max(6, Math.round(requestedSize * 0.12))
  const margin = 8
  const avail = h - hudBottom - margin - (n.jumpTop + gap)
  const fit = (avail - gap) / 2
  const size = Math.round(Math.max(requestedSize * 0.5, Math.min(requestedSize, fit)))
  const boomerangBottom = Math.round(n.jumpTop + gap)
  const trapBottom = boomerangBottom + size + gap
  return {
    size,
    k: size / requestedSize,
    right: Math.round(n.jumpCenterRight - size / 2),
    boomerangBottom,
    trapBottom,
    gap,
    topClearance: Math.round(h - trapBottom - size)
  }
}

export interface MobileHelpDock {
  /** Widest the help strip may be (canvas px): the free band between emote and jump. */
  maxStripW: number
  /** Padding that centres the strip inside that band. */
  padLeft: number
  padRight: number
  /** Gap under the strip, the same as under the native buttons. */
  bottomGap: number
}

/** Where the landscape-phone help strip may sit: between the emote and jump buttons, at the bottom. */
export function mobileHelpDock(canvasW: number, canvasH: number): MobileHelpDock {
  const w = canvasW > 0 ? canvasW : 1616
  const n = mobileNativeBox(canvasH)
  const padLeft = Math.round(n.emoteRight + n.sideGap)
  const padRight = Math.round(n.jumpLeft + n.sideGap)
  return {
    maxStripW: Math.max(1, w - padLeft - padRight),
    padLeft,
    padRight,
    bottomGap: n.bottomGap
  }
}