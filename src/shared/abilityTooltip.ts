/**
 * Cryocene-faithful geometry for the ready-state E/F tooltip + seam
 * bridge. Values are copied from dcl-snowdrift:
 *   layer.relightPrompt.tsx / layer.feedPrompt.tsx
 *   layer.hotbarBridge.tsx
 *   theme/settings.ts (fontSizes.md = 16, borderRadius.md = 18)
 * and scaled to the actual slot size (Cryocene desktop slot 72, mobile 112).
 *
 * Desktop: tooltip H 71, border 3, padX 14, font 20, radius 18;
 *          bridge overlaps 24px into the button and is 50px wide.
 * Mobile:  tooltip H 112, border 4, padX 20, font 32, radius 18;
 *          bridge overlaps 38px into the button and is 80px wide.
 */
export const CRYO_SLOT_DT = 72
export const CRYO_SLOT_MB = 112

export type AbilityTipGeom = {
  tipH: number
  borderW: number
  padX: number
  fontPx: number
  labelH: number
  radius: number
  /** How far the gold/yellow strip tucks under the button. */
  overlap: number
  bridgeW: number
}

export function abilityTipGeom(size: number, mobile: boolean): AbilityTipGeom {
  const ref = mobile ? CRYO_SLOT_MB : CRYO_SLOT_DT
  const k = size / ref
  const fontPx = Math.round((mobile ? 16 * 2 : 16 * 1.25) * k)
  return {
    tipH: Math.round((mobile ? 112 : 71) * k),
    borderW: Math.max(1, Math.round((mobile ? 4 : 3) * k)),
    padX: Math.round((mobile ? 20 : 14) * k),
    fontPx,
    labelH: Math.round(fontPx * 1.6),
    radius: Math.round(18 * k),
    overlap: Math.round((mobile ? 38 : 24) * k),
    bridgeW: Math.round((mobile ? 80 : 50) * k),
  }
}
