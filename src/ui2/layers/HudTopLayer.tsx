import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { Layer, ZoneType } from '@stom66/dcl-ui-component-kit'
import { UI_FONT_BOLD } from '../../shared/uiFonts'


import { formatCountdown, GOLD, PANEL_BG, WHITE, S, hudCornerRadius, _ROW_HEIGHT, _PADDING } from '../../ui/uiConstants'
import { getCountdownSeconds } from '../../shared/components'
import { isCinematicActive } from '../../gameState/cinematicState'
import { splashState } from '../../ui/uiState'

/** Same height as the top-right stats / icon column (and the scoreboard's top block). */
const TIMER_HEIGHT = 2 * _ROW_HEIGHT + 2 * _PADDING

// MARK: HudTopLayer
// Round countdown, centered at the very top on desktop. Height matches the
// fixed top-right cluster (icon column + coins/wins panel = 2 row heights +
// padding), not the full scoreboard, which grows with the player list. Hidden
// during splash/cinematic or when no round is active. Turns gold in the final 10s.
export class HudTopLayer extends Layer {
  constructor() {
    super({
      id: 'flagtag-hud-top',
      zone: ZoneType.TopCenter,
      canBeHidden: true,
      startHidden: true,
      // Don't override the zone's width/positioning — let TopCenter's 50%
      // width + 25% left anchor stay so the chip centers on the screen.
    })
  }

  protected body() {
    const seconds = getCountdownSeconds()
    const color = seconds <= 10 ? GOLD : WHITE

    return [
      <UiEntity
        key="chip"
        uiTransform={{
          width: S(140),
          height: S(TIMER_HEIGHT),
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: hudCornerRadius(),
          borderWidth: 0,
        }}
        uiBackground={{ color: PANEL_BG }}
      >
        <Label {...UI_FONT_BOLD}
          value={formatCountdown(seconds)}
          fontSize={S(42)}
          color={color}
          textAlign="middle-center"
          uiTransform={{ width: '100%', height: '100%' }}
        />
      </UiEntity>,
    ]
  }
}

export const hudTopLayer = new HudTopLayer()

export function updateHudTopLayerVisibility() {
  const shouldShow = !splashState.visible && !isCinematicActive() && getCountdownSeconds() > 0
  if (shouldShow) hudTopLayer.show(0)
  else hudTopLayer.hide(0)
}
