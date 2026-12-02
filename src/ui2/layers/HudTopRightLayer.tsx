import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { getPlayer } from '@dcl/sdk/players'
import { Layer, ZoneType } from '@stom66/dcl-ui-component-kit'
import { UI_FONT_BOLD, UI_FONT_BODY } from '../../shared/uiFonts'


import {
  S, GOLD, WHITE, BRIGHT_GOLD, BRIGHT_WHITE, LIGHT_GREY, MUTED,
  PANEL_BG, HUD_PANEL_BG, _ROW_HEIGHT, _PADDING, hudCornerRadius, _PANEL_WIDTH, _ROW_FONT,
} from '../../ui/uiConstants'
import { IconButton } from '../../ui/components/IconButton'
import { t } from '../../shared/i18n'
import { getEquippedTape, toggleMusic } from '../../ui/screens/boomboxState'
import { hover, hideChestPopup, notifyOverlayClosed, earnedState } from '../../ui/uiState'
import {
  getWinConditionOverlayVisible, setWinConditionOverlayVisible,
  getLeaderboardOverlayVisible, setLeaderboardOverlayVisible,
} from '../../gameState/overlayState'
import { getPlayersWithHoldTimes, getCurrentFlagCarrierUserId, getCinematicSnapshot } from '../../gameState/flagHoldTime'
import { getCoinBalance, isCoinBalanceLoaded } from '../../systems/coinPickupSystem'
import { getLocalLifetimeWins, isWinsLoaded } from '../../gameState/playerUpgradeState'

// MARK: HudTopRightLayer
// Row of [icon buttons | stats square | scoreboard] anchored top-right.
export class HudTopRightLayer extends Layer {
  constructor() {
    super({
      id: 'flagtag-hud-top-right',
      zone: ZoneType.TopRight,
      uiTransform: {
        width: 'auto',
        height: 'auto',
        flexDirection: 'row',
        alignItems: 'flex-start',
      },
    })
  }

  protected body() {
    const leaderboardVisible = getLeaderboardOverlayVisible()
    const winConditionVisible = getWinConditionOverlayVisible()

    const snapshot = getCinematicSnapshot()
    const players = snapshot ?? getPlayersWithHoldTimes()
    const localUserId = getPlayer()?.userId ?? null
    const leaderUserId = players.length > 0 && players[0].seconds > 0 ? players[0].userId : null
    const carrierUserId = getCurrentFlagCarrierUserId()

    const panelH = S(2 * _ROW_HEIGHT + 2 * _PADDING)
    const statsW = S(3 * _ROW_HEIGHT + 2 * _PADDING)
    const liveWins = getLocalLifetimeWins()
    if (!earnedState.winsFrozen) earnedState.displayedWins = liveWins
    const myWins = earnedState.displayedWins ?? liveWins

    return [
      // Icon button column
      <UiEntity
        key="icons"
        uiTransform={{
          width: S(46), height: panelH, flexDirection: 'column',
          alignItems: 'center', margin: { right: S(4) },
        }}
      >
        {/* Music mute toggle (replaced the Status button; same toggleMusic() as the boombox, mobile button and key 2) */}
        <IconButton
          hoverKey="muteIcon" label="Mute" isActive={getEquippedTape() === null}
          iconContent={
            <UiEntity
              uiTransform={{ width: S(26), height: S(26), margin: { left: S(6), right: S(-3) }, justifyContent: 'center', alignItems: 'center' }}
            >
              <UiEntity
                uiTransform={{ width: S(23), height: S(23) }}
                uiBackground={{
                  textureMode: 'stretch',
                  texture: { src: getEquippedTape() !== null ? 'assets/images/unmute.png' : 'assets/images/muted.png' },
                  color: hover.muteIcon ? GOLD : WHITE,
                }}
              />
            </UiEntity>
          }
          onClick={() => { toggleMusic() }}
        />
        <UiEntity uiTransform={{ height: S(4) }} />
        <IconButton
          hoverKey="questionIcon" label="Help" isActive={winConditionVisible}
          iconContent={
            <UiEntity uiTransform={{ width: S(17), height: S(17), justifyContent: 'center', alignItems: 'center' }}>
              <Label {...UI_FONT_BOLD}
                value="?" fontSize={S(24)}
                color={winConditionVisible || hover.questionIcon ? GOLD : WHITE} textAlign="middle-center"
              />
            </UiEntity>
          }
          onClick={() => {
            const wasOpen = getWinConditionOverlayVisible()
            setLeaderboardOverlayVisible(false)
            hideChestPopup()
            setWinConditionOverlayVisible(!wasOpen)
            if (wasOpen) notifyOverlayClosed()
          }}
        />
      </UiEntity>,

      // Stats (coins + wins)
      <UiEntity
        key="stats"
        uiTransform={{
          width: statsW, height: panelH, flexDirection: 'column',
          alignItems: 'flex-start', justifyContent: 'center',
          padding: { left: S(_PADDING) }, margin: { right: S(4) },
          borderRadius: hudCornerRadius(),
        }}
        uiBackground={{ color: HUD_PANEL_BG }}
      >
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
          <UiEntity
            uiTransform={{ width: S(20), height: S(20), margin: { right: S(6) } }}
            uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/coin.png' }, color: Color4.White() }}
          />
          <Label {...UI_FONT_BOLD}
            value={isCoinBalanceLoaded() ? `${getCoinBalance()}` : '--'}
            fontSize={S(18)} color={WHITE}
          />
        </UiEntity>
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
          <UiEntity
            uiTransform={{ width: S(18), height: S(18), margin: { right: S(6) } }}
            uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/flag-icon-white.png' }, color: GOLD }}
          />
          <Label {...UI_FONT_BOLD}
            value={isWinsLoaded() ? `${myWins}` : '--'}
            fontSize={S(18)} color={WHITE}
          />
        </UiEntity>
      </UiEntity>,

      // Scoreboard
      <UiEntity
        key="scoreboard"
        uiTransform={{
          width: S(_PANEL_WIDTH), flexDirection: 'column', alignItems: 'stretch',
          borderRadius: hudCornerRadius(), padding: S(_PADDING),
        }}
        uiBackground={{ color: HUD_PANEL_BG }}
      >
        <UiEntity uiTransform={{ height: S(_ROW_HEIGHT), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Label {...UI_FONT_BOLD} value={t('hud.scoreboard')} fontSize={S(20)} color={MUTED} />
        </UiEntity>
        {players.length === 0 ? (
          <UiEntity uiTransform={{ height: S(_ROW_HEIGHT) * 2, justifyContent: 'center', alignItems: 'center' }}>
            <Label {...UI_FONT_BODY} value={t('hud.waiting')} fontSize={S(_ROW_FONT)} color={MUTED} />
          </UiEntity>
        ) : players.map((p, i) => {
          const isLeader = leaderUserId !== null && p.userId === leaderUserId
          const isSelf = localUserId !== null && p.userId === localUserId
          const isCarrier = carrierUserId !== null && p.userId === carrierUserId
          const nameColor = isLeader ? BRIGHT_GOLD : isSelf ? BRIGHT_WHITE : LIGHT_GREY
          const timeColor = isLeader ? GOLD : p.seconds > 0 ? WHITE : MUTED
          return (
            <UiEntity
              key={`${p.userId}-${i}`}
              uiTransform={{
                height: S(_ROW_HEIGHT), flexDirection: 'row', alignItems: 'center',
                justifyContent: 'space-between',
                padding: { left: S(8), right: S(8), top: S(2), bottom: S(2) },
                borderRadius: S(6),
              }}
              uiBackground={{ color: isLeader ? Color4.create(0.3, 0.25, 0.1, 0.3) : Color4.create(0, 0, 0, 0) }}
            >
              <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
                {isCarrier && (
                  <UiEntity
                    uiTransform={{ width: S(16), height: S(16), margin: { right: S(4) } }}
                    uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/flag-icon-white.png' }, color: GOLD }}
                  />
                )}
                <Label {...UI_FONT_BOLD} value={p.name} fontSize={S(_ROW_FONT)} color={nameColor} />
              </UiEntity>
              <Label {...UI_FONT_BOLD} value={`${p.seconds}`} fontSize={S(_ROW_FONT)} color={timeColor} />
            </UiEntity>
          )
        })}
      </UiEntity>,
    ]
  }
}

export const hudTopRightLayer = new HudTopRightLayer()
