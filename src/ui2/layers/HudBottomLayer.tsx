import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Layer, ZoneType } from '@stom66/dcl-ui-component-kit'

import {
  S, _ABILITY_BTN_SIZE, _ABILITY_ICON_SIZE,
} from '../../ui/uiConstants'
import { cinematicState } from '../../ui/uiState'
import { getWinConditionOverlayVisible } from '../../gameState/overlayState'
import { spectatorState } from '../../shared/clientState'
import { isSpectatorTransitioning } from '../../systems/spectatorSystem'
import { isServerConnected } from '../../systems/clientUtils'
import { getBoomerangColor } from '../../gameState/boomerangColor'
import { getLocalUpgrades } from '../../gameState/playerUpgradeState'
import { isTrapOnCooldown, triggerTrapFromUI } from '../../systems/trapSystem'
import {
  isProjectileOnCooldown,
  triggerProjectileFromUI, triggerProjectileReleaseFromUI,
} from '../../systems/projectile'
import { AbilitySlot } from '../../ui/components/AbilitySlot'
import { abilityThrowLabel, abilityDropLabel, projectileLoadFill, trapLoadFill, isProjectileReady, isTrapReady } from '../../ui/abilityHud'
import { playClickSound } from '../../ui/uiSounds'

// MARK: HudBottomLayer
// Ability bar: E (boomerang) + F (trap) buttons centered along the bottom.
// Cryocene-style slots (key badge, in-button load bar, auto ready tooltip) in flagtag colors.
// Hidden during cinematic, while spectating, and while the tutorial is open.
export class HudBottomLayer extends Layer {
  constructor() {
    super({
      id: 'flagtag-hud-bottom',
      zone: ZoneType.BottomCenter,
      canBeHidden: true,
      startHidden: true,
      uiTransform: {
        width: 'auto',
        height: 'auto',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
      },
    })
  }

  protected body() {
    const btn = S(_ABILITY_BTN_SIZE)
    const trapIconSrc = getLocalUpgrades().equippedTrap === 'bomb' ? 'assets/images/bomb.png' : 'assets/images/banana.png'
    const projCd = isProjectileOnCooldown()
    const trapCd = isTrapOnCooldown()
    const connected = isServerConnected()
    const pFill = projectileLoadFill()
    const tFill = trapLoadFill()

    return [
      <UiEntity key="row" uiTransform={{ flexDirection: 'row', alignItems: 'center', overflow: 'visible' }}>
        <UiEntity uiTransform={{ margin: { right: S(8) }, overflow: 'visible' }}>
          <AbilitySlot
            id="e"
            hint="E"
            showHint={true}
            size={btn}
            iconSrc={`assets/images/boomerang.${getBoomerangColor()}.png`}
            iconW={(S(_ABILITY_ICON_SIZE) - 6) * 1.4175}
            iconH={(S(_ABILITY_ICON_SIZE) - 6) * 1.4175}
            showIcon={connected}
            dimIcon={projCd}
            fillFraction={pFill?.fraction}
            fillColor={pFill?.color}
            tooltipLabel={abilityThrowLabel()}
            tooltipVisible={connected && isProjectileReady()}
            tooltipSide="left"
            onMouseDown={() => { playClickSound(); triggerProjectileFromUI() }}
            onMouseUp={() => { triggerProjectileReleaseFromUI() }}
          />
        </UiEntity>
        <UiEntity uiTransform={{ margin: { left: S(8) }, overflow: 'visible' }}>
          <AbilitySlot
            id="f"
            hint="F"
            showHint={true}
            size={btn}
            iconSrc={trapIconSrc}
            iconW={S(_ABILITY_ICON_SIZE) * 1.3 * 0.675 * 1.1}
            iconH={S(_ABILITY_ICON_SIZE) * 1.3 * 0.675 * 1.1}
            showIcon={connected}
            dimIcon={trapCd}
            fillFraction={tFill?.fraction}
            fillColor={tFill?.color}
            tooltipLabel={abilityDropLabel()}
            tooltipVisible={connected && isTrapReady()}
            tooltipSide="right"
            onMouseDown={() => { playClickSound(); triggerTrapFromUI() }}
          />
        </UiEntity>
      </UiEntity>,
    ]
  }
}

export const hudBottomLayer = new HudBottomLayer()

export function updateHudBottomLayerVisibility() {
  const shouldShow =
    !cinematicState.showing && !spectatorState.active && !isSpectatorTransitioning() && !getWinConditionOverlayVisible()
  if (shouldShow) hudBottomLayer.show(0)
  else hudBottomLayer.hide(0)
}
