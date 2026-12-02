import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { Layer, ZoneType } from '@stom66/dcl-ui-component-kit'
import { UI_FONT_BOLD } from '../../shared/uiFonts'


import { cinematicState, creditsState, earnedState } from '../../ui/uiState'
import { S } from '../../ui/uiConstants'
import { CreditsScreen } from '../../ui'
import { t } from '../../shared/i18n'

// MARK: CinematicFadeLayer
// Full-screen black fade with round-over label and (when applicable) the
// end-of-round credits/earnings screen. Oversized + negative offset so it
// bleeds past the platform's safe-area border.
export class CinematicFadeLayer extends Layer {
  constructor() {
    super({
      id: 'flagtag-cinematic-fade',
      zone: ZoneType.FullScreen,
      canBeHidden: true,
      startHidden: true,
      uiTransform: { width: '100%', height: '100%', pointerFilter: 'none' },
    })
  }

  protected body() {
    const opacity = cinematicState.fadeOpacity
    if (opacity <= 0) return null

    const showCredits =
      creditsState.noScorersVisible ||
      (creditsState.nextRoundVisible && !cinematicState.showing)
    // Suppress the redundant 'Round Over' headline whenever the credits
    // screen is showing — the credits screen already communicates end-of-round
    // (either 'No Coins Earned' for scoreless rounds, or the earnings summary
    // for the next-round countdown). Without this suppression the no-scorers
    // flow briefly shows 'Round Over' text, then transitions to a second
    // screen that also says 'Round Over — No Coins Earned'.
    const showRoundOver = cinematicState.roundOverVisible && !showCredits

    const children: any[] = []
    if (showRoundOver) {
      children.push(
        <Label {...UI_FONT_BOLD}
          key="round-over"
          value={t('hud.roundOver')}
          fontSize={S(52)}
          color={Color4.create(1, 0.84, 0, 1)}
        />,
      )
    }
    if (showCredits) {
      children.push(
        <UiEntity key="credits" uiTransform={{ width: '100%', height: '100%', positionType: 'absolute', position: { top: 0, left: 0 } }}><CreditsScreen
          activeRoundEarnings={earnedState.activeRoundEarnings}
          earnedUiPhase={earnedState.phase}
          earnedCoinsFlyProgress={earnedState.coinsFlyProgress}
          creditsCountdown={creditsState.countdown}
          mobile={isMobile()}
        /></UiEntity>,
      )
    }

    return [
      <UiEntity
        key="fade"
        uiTransform={{
          positionType: 'absolute',
          position: { top: '-10%', left: '-10%' },
          width: '120%',
          height: '120%',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
        }}
        uiBackground={{ color: Color4.create(0, 0, 0, opacity) }}
        onMouseDown={() => {}}
      >
        {children}
      </UiEntity>,
    ]
  }
}

export const cinematicFadeLayer = new CinematicFadeLayer()

export function updateCinematicFadeLayerVisibility() {
  if (cinematicState.fadeOpacity > 0) cinematicFadeLayer.show(0)
  else cinematicFadeLayer.hide(0)
}
