/**
 * E/F ability slot: Cryocene-style square button with a key badge, an
 * in-button load bar, and a ready-state tooltip that kisses the slot
 * and underlaps it with a seam bridge (see abilityTooltip.ts).
 * Colors are flagtag (scoreboard fill on the button, accent yellow on
 * the tooltip/bridge); copy is the short THROW/DROP CTA.
 */
import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { InputAction } from '@dcl/sdk/ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { HUD_PANEL_BG, HUD_PANEL_BG_OPAQUE, HUD_ACCENT_YELLOW, hudCornerRadius, S } from '../uiConstants'
import { abilityTipGeom } from '../../shared/abilityTooltip'
import { slotBorderColor } from '../../shared/abilityLoad'
import { UI_FONT_BOLD } from '../../shared/uiFonts'
import { fitTextBox } from '../../shared/textMetrics'


const BORDER_W = 4
const FG_BLACK = Color4.create(0, 0, 0, 1)

export interface AbilitySlotProps {
  id: string
  hint: string
  showHint: boolean
  size: number
  iconSrc: string
  iconW: number
  iconH: number
  showIcon: boolean
  dimIcon: boolean
  /** 0..1 fill rising from the bottom; omitted when no bar should show. */
  fillFraction?: number
  fillColor?: Color4
  /** Short ready CTA, e.g. "THROW (E)". */
  tooltipLabel: string
  /** True while the ability is loaded and the tooltip should stay up. */
  tooltipVisible: boolean
  tooltipSide: 'left' | 'right'
  onMouseDown?: () => void
  onMouseUp?: () => void
  uiInputBinding?: { actions: InputAction[] }
}

/** Release a held charge if the pointer leaves the slot mid-press. */
function releaseIfNeeded(p: AbilitySlotProps) {
  p.onMouseUp?.()
}

export function AbilitySlot(p: AbilitySlotProps) {
  const mobile = isMobile()
  const ready = p.tooltipVisible && p.tooltipLabel.length > 0
  const size = p.size
  const border = Math.max(3, mobile ? 4 : Math.round(S(BORDER_W) || BORDER_W))
  const inset = border + 2
  const radius = hudCornerRadius(size / 2)
  const fillRadius = hudCornerRadius(Math.max(4, size / 8))
  // Ready = yellow. While charging or recharging, the border matches the fill
  // (blue from the first charge frame, gold at peak, white on cooldown).
  const borderTint = slotBorderColor({
    ready,
    fillColor: !ready && p.fillColor && p.fillFraction !== undefined
      ? { r: p.fillColor.r, g: p.fillColor.g, b: p.fillColor.b, a: p.fillColor.a }
      : undefined,
  })
  const borderColor = Color4.create(borderTint.r, borderTint.g, borderTint.b, borderTint.a)
  const g = abilityTipGeom(size, mobile)
  const frac = p.fillFraction
  const showFill = frac !== undefined && frac > 0.01 && frac <= 1
  const fillPct = `${Math.round(Math.max(0, Math.min(1, frac ?? 0)) * 100)}%` as const
  const tipValue = mobile ? p.tooltipLabel : `<b>${p.tooltipLabel}</b>`
  const bridgeLeft = p.tooltipSide === 'left' ? g.overlap - g.bridgeW : size - g.overlap

  return (
    <UiEntity
      uiTransform={{
        width: size,
        height: size,
        flexShrink: 0,
        positionType: 'relative',
        overflow: 'visible',
      }}
    >
      {ready && (
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { bottom: 0, left: bridgeLeft },
            width: g.bridgeW,
            height: g.tipH,
            pointerFilter: 'none',
          }}
          uiBackground={{ color: HUD_ACCENT_YELLOW }}
        />
      )}
      <UiEntity
        uiTransform={{
          width: size,
          height: size,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius,
          borderWidth: border,
          borderColor: borderColor,
        }}
        uiBackground={{ color: ready ? HUD_PANEL_BG_OPAQUE : HUD_PANEL_BG }}
        uiInputBinding={p.uiInputBinding}
        onMouseDown={p.onMouseDown}
        onMouseUp={p.onMouseUp}
        onMouseLeave={() => { releaseIfNeeded(p) }}
      >
        {showFill && p.fillColor && (
          <UiEntity
            uiTransform={{
              positionType: 'absolute',
              width: '100%',
              height: '100%',
              padding: { top: inset, bottom: inset, left: inset, right: inset },
              flexDirection: 'column',
              justifyContent: 'flex-end',
            }}
          >
            <UiEntity
              uiTransform={{
                width: '100%',
                height: fillPct,
                borderRadius: fillRadius,
              }}
              uiBackground={{ color: p.fillColor }}
            />
          </UiEntity>
        )}
        {p.showHint && (
          <Label {...UI_FONT_BOLD}
            value={p.hint}
            fontSize={Math.max(12, Math.round(size * 0.2))}
            color={Color4.create(1, 1, 1, 0.85)}
            uiTransform={{ positionType: 'absolute', position: { top: 6, left: 10 }, width: 16, height: 16 }}
          />
        )}
        {p.showIcon && (
          <UiEntity
            uiTransform={{ width: p.iconW, height: p.iconH, positionType: 'absolute' }}
            uiBackground={{
              textureMode: 'stretch',
              texture: { src: p.iconSrc },
              color: p.dimIcon ? Color4.create(0.4, 0.4, 0.4, 0.3) : Color4.White(),
            }}
          />
        )}
      </UiEntity>
      {ready && (
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: p.tooltipSide === 'left'
              ? { bottom: 0, right: size }
              : { bottom: 0, left: size },
            height: g.tipH,
            flexDirection: 'row',
            alignItems: 'center',
            padding: { top: 0, bottom: 0, left: g.padX, right: g.padX },
            borderRadius: g.radius,
            borderWidth: g.borderW,
            borderColor: HUD_ACCENT_YELLOW,
          }}
          uiBackground={{ color: HUD_ACCENT_YELLOW }}
          onMouseDown={p.onMouseDown}
          onMouseUp={p.onMouseUp}
        >
          <Label {...UI_FONT_BOLD}
            value={tipValue}
            fontSize={g.fontPx}
            color={FG_BLACK}
            textAlign="middle-left"
            // Mobile: fitted width from Interstate's real glyph advances so "LANÇAR" / "SOLTAR" can never wrap off the pill.
            textWrap={mobile ? 'nowrap' : undefined}
            uiTransform={mobile ? { width: fitTextBox(tipValue, g.fontPx, true).width, height: g.labelH } : { width: 'auto', height: g.labelH }}
          />
        </UiEntity>
      )}
    </UiEntity>
  )
}
