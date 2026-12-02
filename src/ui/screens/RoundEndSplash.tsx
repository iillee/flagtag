/**
 * RoundEndSplash — Winner podium overlay shown during cinematic camera.
 * Shared between desktop and mobile.
 */
import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { S, GOLD, SILVER, BRONZE, LIGHT_GREY, CLOSE_GREY, PANEL_BG } from '../uiConstants'
import { playClickSound } from '../uiSounds'
import { splashState, cinematicState, notifyOverlayClosed } from '../uiState'
import { t } from '../../shared/i18n'
import { UI_FONT_BOLD } from '../../shared/uiFonts'


export function RoundEndSplash() {
  const mobile = isMobile()
  const splashPlayers = splashState.players
  const cinematicShowing = cinematicState.showing

  if (!splashState.visible || !cinematicShowing || splashPlayers.length === 0) return null

  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: S(0), left: S(0) },
        width: '100%',
        height: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'flex-end',
        padding: { bottom: mobile ? 40 : S(40) },
        pointerFilter: 'none',
      }}
    >
      <UiEntity
        uiTransform={{
          positionType: 'relative',
          width: mobile ? '40%' : S(360),
          minHeight: mobile ? 80 : S(220),
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: mobile ? 16 : S(16),
          padding: mobile
            ? { top: 16, bottom: 16, left: 24, right: 24 }
            : { top: S(24), bottom: S(20), left: S(28), right: S(28) },
          overflow: 'hidden',
        }}
        uiBackground={{ color: Color4.create(0.1, 0.1, 0.1, 0.6) }}
      >
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', width: '100%' }}>
          <Label {...UI_FONT_BOLD}
            value={splashPlayers.length === 1 || splashPlayers[0].place < (splashPlayers[1]?.place ?? Infinity)
              ? t('hud.wins', { name: splashPlayers[0].name })
              : t('hud.roundOver')}
            fontSize={mobile ? 42 : S(36)}
            color={GOLD}
          />
          {!mobile && <UiEntity uiTransform={{ height: S(28) }} />}
          {!mobile && splashPlayers.map((p, i) => {
            const rankColor = p.place === 1 ? GOLD : p.place === 2 ? SILVER : BRONZE
            return (
              <UiEntity
                key={`splash-${i}`}
                uiTransform={{
                  width: '100%',
                  height: S(34),
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: { left: S(4), right: S(4) },
                }}
              >
                <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Label {...UI_FONT_BOLD} value={`#${p.place}`} fontSize={S(20)} color={rankColor} />
                  <UiEntity uiTransform={{ width: S(10) }} />
                  <Label {...UI_FONT_BOLD} value={p.name} fontSize={S(20)} color={rankColor} />
                </UiEntity>
                <Label {...UI_FONT_BOLD} value={`${p.seconds}`} fontSize={S(20)} color={LIGHT_GREY} />
              </UiEntity>
            )
          })}

        </UiEntity>
      </UiEntity>
    </UiEntity>
  )
}
