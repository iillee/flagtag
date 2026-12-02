/**
 * DeathOverlay — Full-screen death message with fade, coin penalty, and respawn timer.
 * Reused for drown, lightning, and ghost deaths.
 */
import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { S, CORAL_RED, LIGHT_GREY } from '../uiConstants'
import { isDeathPenaltyVisible, getLastDeathPenalty } from '../../systems/deathPenaltySystem'
import { t } from '../../shared/i18n'
import { UI_FONT_BOLD, UI_FONT_BODY } from '../../shared/uiFonts'


interface DeathOverlayProps {
  visible: boolean
  message: string
  fadeOpacity: number
  showText: boolean
  respawnCountdown: number
}

export function DeathOverlay({ visible, message, fadeOpacity, showText, respawnCountdown }: DeathOverlayProps) {
  if (!visible) return null
  const mobile = isMobile()
  return (
    <UiEntity
      // Oversized + negative offset so the black fill bleeds past the platform's
      // safe-area border and covers the whole physical screen. justifyContent/
      // alignItems still center the child labels at the physical center.
      uiTransform={{
        positionType: 'absolute',
        position: { top: '-10%', left: '-10%' },
        width: '120%',
        height: '120%',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
      }}
      uiBackground={{ color: Color4.create(0, 0, 0, fadeOpacity) }}
    >
      {showText && (
        <Label {...UI_FONT_BOLD} value={message} fontSize={mobile ? 72 : S(42)} color={CORAL_RED} />
      )}
      {showText && isDeathPenaltyVisible() && (
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { top: S(8) } }}>
          <UiEntity
            uiTransform={{ width: mobile ? 24 : S(20), height: mobile ? 24 : S(20), margin: { right: mobile ? 6 : S(6) } }}
            uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/coin.png' }, color: Color4.White() }}
          />
          <Label {...UI_FONT_BOLD} value={`-${getLastDeathPenalty()}`} fontSize={mobile ? 48 : S(28)} color={CORAL_RED} />
        </UiEntity>
      )}
      {showText && <UiEntity uiTransform={{ height: S(12) }} />}
      {showText && (
        <Label {...UI_FONT_BODY} value={t('death.respawn', { n: Math.ceil(respawnCountdown) })} fontSize={mobile ? 36 : S(20)} color={LIGHT_GREY} />
      )}
    </UiEntity>
  )
}
