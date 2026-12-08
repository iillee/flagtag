import { InputAction, engine, UiCanvasInformation } from '@dcl/sdk/ecs'
import { Color4 } from '@dcl/sdk/math'
import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { getPlayer } from '@dcl/sdk/players'
import { UI_FONT_BOLD, UI_FONT_BODY, UI_FONT_SYMBOL } from '../../shared/uiFonts'
import { mobileActionStack } from '../../shared/mobileLayout'
import { fitTextBox } from '../../shared/textMetrics'


import {
  WHITE, BRIGHT_WHITE, BRIGHT_GOLD, MUTED, LIGHT_GREY, GREY, CLOSE_GREY, GOLD,
  PANEL_BG,
  formatCountdown,
  MOBILE_POPUP_SCALE,
} from '../uiConstants'
import { playClickSound } from '../uiSounds'
import {
  notifyOverlayClosed,
  scroll,
  mobileState,

  earnedState,
  blessingState,
} from '../uiState'
import {
  getWinConditionOverlayVisible, getHelpMenuUiVisible, setWinConditionOverlayVisible, toggleWinConditionOverlay,
  getLeaderboardOverlayVisible, setLeaderboardOverlayVisible, toggleLeaderboardOverlay,

} from '../../gameState/overlayState'
import { getPlayersWithHoldTimes, getCurrentFlagCarrierUserId, getCinematicSnapshot } from '../../gameState/flagHoldTime'
import { getBoomerangColor } from '../../gameState/boomerangColor'
import { getCoinBalance, isCoinBalanceLoaded } from '../../systems/coinPickupSystem'
import { getLocalLifetimeWins, isWinsLoaded, getLocalUpgrades } from '../../gameState/playerUpgradeState'
import { getCountdownSeconds } from '../../shared/components'
import { isTrapOnCooldown, triggerTrapFromUI } from '../../systems/trapSystem'
import { isProjectileOnCooldown, triggerProjectileFromUI, triggerProjectileReleaseFromUI } from '../../systems/projectile'
import { AbilitySlot } from '../components/AbilitySlot'
import { abilityThrowLabel, abilityDropLabel, projectileLoadFill, trapLoadFill, isProjectileReady, isTrapReady } from '../abilityHud'
import { isServerConnected } from '../../systems/clientUtils'
import { spectatorState } from '../../shared/clientState'
import { beginSpectatorOrbitDrag, endSpectatorOrbitDrag, isIdleSpectator, exitSpectatorMode } from '../../systems/spectatorSystem'

import { HowToPlayOverlay } from '../screens/HowToPlay'
import { t } from '../../shared/i18n'
import { RoundEndSplash } from '../screens/RoundEndSplash'
import { getEquippedTape, toggleMusic } from '../screens/boomboxState'

/**
 * Explicit single-line box for a bold HUD label. The engine sizes auto-width Labels with a
 * different font than Interstate, so a wide word ("Pontos:") came out a few px too narrow and
 * wrapped onto a second, empty-looking line below its pill. Sizing from Interstate's real
 * glyph advances (shared/textMetrics.ts) and forbidding wrap keeps the text inside its pill
 * in every language; the pill then grows to fit the label.
 */
function fitLabel(text: string, font: number, minW: number = 0): { width: number, height: number } {
  return fitTextBox(text, font, true, minW)
}

export function MobileLayout() {
  const players = getCinematicSnapshot() ?? getPlayersWithHoldTimes()
  const localUserId = getPlayer()?.userId ?? null
  const leaderUserId = players.length > 0 && players[0].seconds > 0 ? players[0].userId : null
  const carrierUserId = getCurrentFlagCarrierUserId()
  const countdownSeconds = getCountdownSeconds()
  const winConditionVisible = getWinConditionOverlayVisible()
  const helpMenuUi = getHelpMenuUiVisible()
  const leaderboardVisible = getLeaderboardOverlayVisible()
  // Leaderboard entries computed lazily inside the overlay conditional below

  const M_CIRCLE_SIZE = 68
  const M_CIRCLE_TEXTURE = 'assets/images/UI_circle.png'
  const M_CIRCLE_OPACITY = Color4.create(1, 1, 1, 1)
  // Ability bar (boomerang/trap) buttons use a semi-transparent background
  // so the world shows through slightly.
  const M_CIRCLE_OPACITY_ABILITY = Color4.create(1, 1, 1, 0.8)

  // Single knob for scaling the whole mobile HUD (top bar + ability bar).
  // Bump up to make everything larger, down to shrink. The top-HUD and ability-bar
  // multipliers below both derive from this. 1.0 = current baseline after the
  // 2026-08-14 mobile pass.
  const MOBILE_UI_SCALE = 0.8
  /** Top HUD scale (baseline 1.2, scaled by MOBILE_UI_SCALE). */
  const HUD_T = 1.2 * MOBILE_UI_SCALE
  const canvasInfo = UiCanvasInformation.getOrNull(engine.RootEntity)
  const canvasH = canvasInfo && canvasInfo.height > 0 ? canvasInfo.height : 720

  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'relative', pointerFilter: 'none' }}>
      {/* Under the top-bar icons so mute / ? / score / status stay clickable in help
          and idle-spectator. The top bar uses pointerFilter 'none', so empty space
          still reaches the drag catcher. */}
      {helpMenuUi && <HowToPlayOverlay />}
      {spectatorState.active && !helpMenuUi && (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%' }}
          uiBackground={{ color: Color4.create(0, 0, 0, 0.004) }}
          onMouseDown={() => {
            if (isIdleSpectator()) exitSpectatorMode()
            else beginSpectatorOrbitDrag()
          }}
          onMouseUp={() => { if (!isIdleSpectator()) endSpectatorOrbitDrag() }}
        />
      )}
      {/* Top bar */}
      {(() => {
        const localPlayer = players.find(p => localUserId !== null && p.userId === localUserId)
        const myScore = localPlayer ? localPlayer.seconds : 0
        const isLeader = localPlayer && leaderUserId !== null && localPlayer.userId === leaderUserId
        const hasFlag = localPlayer && carrierUserId !== null && localPlayer.userId === carrierUserId
        const scoreColor = isLeader ? GOLD : WHITE
        const T = HUD_T // top HUD scale
        const countdownText = formatCountdown(countdownSeconds)
        const scoreLabelText = t('hud.score')
        const scoreValueText = `${myScore}`
        return (
          <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 45 * T }, width: '100%', height: 68 * T, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', pointerFilter: 'none' }}>
            <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
              <UiEntity uiTransform={{ height: 68 * T, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: { left: 28 * T, right: 28 * T }, borderRadius: 34 * T, margin: { right: 10 * T }, borderWidth: 3 * T, borderColor: Color4.create(1, 1, 1, 1) }}
                uiBackground={{ color: Color4.create(0, 0, 0, 1) }}
              >
                <Label {...UI_FONT_BOLD} value={countdownText} fontSize={32 * T} color={countdownSeconds <= 10 ? GOLD : WHITE} textWrap="nowrap" uiTransform={fitLabel(countdownText, 32 * T)} />
              </UiEntity>
              <UiEntity uiTransform={{ height: 68 * T, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: { left: 18 * T, right: 30 * T }, borderRadius: 34 * T, borderWidth: 3 * T, borderColor: Color4.create(1, 1, 1, 1) }}
                uiBackground={{ color: Color4.create(0, 0, 0, 1) }}
                onMouseDown={() => { playClickSound(); setWinConditionOverlayVisible(false); setLeaderboardOverlayVisible(false); mobileState.scoreboardVisible = !mobileState.scoreboardVisible }}
              >
                <UiEntity uiTransform={{ width: 34 * T, height: 34 * T, margin: { right: 8 * T } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/expand.png' }, color: Color4.White() }} />
                <Label {...UI_FONT_BOLD} value={scoreLabelText} fontSize={32 * T} color={scoreColor} textWrap="nowrap" uiTransform={fitLabel(scoreLabelText, 32 * T)} />
                <UiEntity uiTransform={{ width: 6 * T }} />
                <Label {...UI_FONT_BOLD} value={scoreValueText} fontSize={32 * T} color={scoreColor} textWrap="nowrap" uiTransform={fitLabel(scoreValueText, 32 * T, 40 * T)} />
                {hasFlag && <UiEntity uiTransform={{ width: 22 * T, height: 22 * T, margin: { left: 6 * T } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/flag-icon-white.png' }, color: GOLD }} />}
              </UiEntity>
              <UiEntity uiTransform={{ width: M_CIRCLE_SIZE * T, height: M_CIRCLE_SIZE * T, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { left: 10 * T } }}
                uiBackground={{ textureMode: 'stretch', texture: { src: M_CIRCLE_TEXTURE }, color: M_CIRCLE_OPACITY }}
                onMouseDown={() => { playClickSound(); setLeaderboardOverlayVisible(false); mobileState.scoreboardVisible = false; toggleWinConditionOverlay(); notifyOverlayClosed() }}
              >
                <Label {...UI_FONT_BOLD} value="?" fontSize={36 * T} color={winConditionVisible ? GOLD : WHITE} />
              </UiEntity>
              <UiEntity uiTransform={{ width: M_CIRCLE_SIZE * T, height: M_CIRCLE_SIZE * T, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { left: 6 * T } }}
                uiBackground={{ textureMode: 'stretch', texture: { src: M_CIRCLE_TEXTURE }, color: M_CIRCLE_OPACITY }}
                onMouseDown={() => { playClickSound(); setWinConditionOverlayVisible(false); mobileState.scoreboardVisible = false; toggleLeaderboardOverlay(); notifyOverlayClosed() }}
              >
                <UiEntity uiTransform={{ width: 52 * T, height: 52 * T }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/backpack.png' }, color: leaderboardVisible ? GOLD : WHITE }} />
              </UiEntity>
              {/* Mute/unmute button — shows current state (speaker icon when playing, muted icon when silent). */}
              <UiEntity uiTransform={{ width: M_CIRCLE_SIZE * T, height: M_CIRCLE_SIZE * T, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', margin: { left: 6 * T } }}
                uiBackground={{ textureMode: 'stretch', texture: { src: M_CIRCLE_TEXTURE }, color: M_CIRCLE_OPACITY }}
                onMouseDown={() => { playClickSound(); toggleMusic() }}
              >
                <UiEntity uiTransform={{ width: 28 * T, height: 28 * T }} uiBackground={{ textureMode: 'stretch', texture: { src: getEquippedTape() !== null ? 'assets/images/unmute.png' : 'assets/images/muted.png' }, color: WHITE }} />
              </UiEntity>
            </UiEntity>
          </UiEntity>
        )
      })()}

      {/* Mobile Ability Bar (hidden while the tutorial strip is open) */}
      {!spectatorState.active && !winConditionVisible && (() => {
        // Ability bar scaled by 0.8 alongside top HUD (2026-07-30 mobile pass)
        const AB_SCALE = 2.142 * 0.82  // ability bar uses its own scale (0.82) — slightly larger than the rest of the HUD for thumb reach
        // Boomerang directly above the Explorer's jump button, banana above the boomerang, every
        // slot centred on the jump button's centre line (jump is the anchor). Slots only shrink
        // on very short screens, so the banana stays clear of the top HUD (shared/mobileLayout.ts).
        const stack = mobileActionStack(canvasH, M_CIRCLE_SIZE * AB_SCALE, (45 + 68) * HUD_T)
        const AB_SIZE = stack.size
        const AB_ICON = 50 * AB_SCALE * stack.k
        return (
          <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', pointerFilter: 'none' }}>
            {/* Trap (F) — same slot UI as desktop, stacked above the boomerang */}
            <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: stack.trapBottom, right: stack.right }, width: AB_SIZE, height: AB_SIZE, overflow: 'visible' }}>
              <AbilitySlot
                id="f"
                hint="F"
                showHint={false}
                size={AB_SIZE}
                iconSrc={getLocalUpgrades().equippedTrap === 'bomb' ? 'assets/images/bomb.png' : 'assets/images/banana.png'}
                iconW={Math.round(AB_ICON * 1.25 * 0.675 * 1.1)}
                iconH={Math.round(AB_ICON * 1.25 * 0.675 * 1.1)}
                showIcon={isServerConnected()}
                dimIcon={isTrapOnCooldown()}
                fillFraction={trapLoadFill()?.fraction}
                fillColor={trapLoadFill()?.color}
                tooltipLabel={abilityDropLabel()}
                tooltipVisible={isServerConnected() && isTrapReady()}
                tooltipSide="left"
                uiInputBinding={{ actions: [InputAction.IA_SECONDARY] }}
                onMouseDown={() => { playClickSound() }}
              />
            </UiEntity>
            {/* Boomerang (E) — directly above the native jump button, centred on it */}
            <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: stack.boomerangBottom, right: stack.right }, width: AB_SIZE, height: AB_SIZE, overflow: 'visible' }}>
              <AbilitySlot
                id="e"
                hint="E"
                showHint={false}
                size={AB_SIZE}
                iconSrc={`assets/images/boomerang.${getBoomerangColor()}.png`}
                iconW={(AB_ICON - 8) * 1.134}
                iconH={(AB_ICON - 8) * 1.134}
                showIcon={isServerConnected()}
                dimIcon={isProjectileOnCooldown()}
                fillFraction={projectileLoadFill()?.fraction}
                fillColor={projectileLoadFill()?.color}
                tooltipLabel={abilityThrowLabel()}
                tooltipVisible={isServerConnected() && isProjectileReady()}
                tooltipSide="left"
                uiInputBinding={{ actions: [InputAction.IA_PRIMARY] }}
                onMouseDown={() => { playClickSound() }}
              />
            </UiEntity>
          </UiEntity>
        )
      })()}

      {/* Mobile Scoreboard Overlay */}
      {mobileState.scoreboardVisible && (() => { const M = 1.6 * MOBILE_POPUP_SCALE; return (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}
          onMouseDown={() => { playClickSound(); mobileState.scoreboardVisible = false; notifyOverlayClosed() }}
          >
          <UiEntity uiTransform={{ positionType: 'relative', width: '46%', height: '62%', flexDirection: 'column', alignItems: 'stretch', padding: 22 * M, overflow: 'hidden', borderRadius: 40 }}
            uiBackground={{ color: PANEL_BG }}
          >
            {/* Scoreboard close X — matches HowToPlay / Status style (bold red, centered). */}
            <UiEntity uiTransform={{ positionType: 'absolute', position: { top: -4, right: 3 }, width: 68 * M, height: 68 * M, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
              onMouseDown={() => { playClickSound(); mobileState.scoreboardVisible = false; notifyOverlayClosed() }}
            >
              <Label {...UI_FONT_SYMBOL} value="×" fontSize={60 * M} color={Color4.create(0.9, 0.15, 0.15, 1)} textAlign="middle-center" uiTransform={{ width: '100%', height: '100%' }} />
            </UiEntity>
            <UiEntity uiTransform={{ height: 52 * M, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
              <Label {...UI_FONT_BOLD} value={t('hud.scoreboard')} fontSize={32 * M} color={GOLD} textAlign="middle-center" />
            </UiEntity>
            <UiEntity uiTransform={{ flexGrow: 1, flexDirection: 'column' }}>
              {players.length === 0 ? (
                <UiEntity uiTransform={{ height: 88, justifyContent: 'center', alignItems: 'center' }}>
                  <Label {...UI_FONT_BODY} value={t('hud.waiting')} fontSize={16 * M} color={MUTED} />
                </UiEntity>
              ) : players.map((p, i) => {
                const isPlayerLeader = leaderUserId !== null && p.userId === leaderUserId
                const isSelf = localUserId !== null && p.userId === localUserId
                const isCarrier = carrierUserId !== null && p.userId === carrierUserId
                return (
                  <UiEntity key={`m-sb-${p.userId}-${i}`} uiTransform={{ height: 44 * M, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: { left: 8 * M, right: 8 * M, top: 2 * M, bottom: 2 * M } }}
                    uiBackground={{ color: isPlayerLeader ? Color4.create(0.3, 0.25, 0.1, 0.3) : Color4.create(0, 0, 0, 0) }}
                  >
                    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
                      {isCarrier && <UiEntity uiTransform={{ width: 16 * M, height: 16 * M, margin: { right: 4 * M } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/flag-icon-white.png' }, color: GOLD }} />}
                      <Label {...UI_FONT_BOLD} value={p.name} fontSize={16 * M} color={isPlayerLeader ? BRIGHT_GOLD : isSelf ? BRIGHT_WHITE : LIGHT_GREY} />
                    </UiEntity>
                    <Label {...UI_FONT_BOLD} value={`${p.seconds}`} fontSize={16 * M} color={isPlayerLeader ? GOLD : p.seconds > 0 ? WHITE : MUTED} />
                  </UiEntity>
                )
              })}
            </UiEntity>
          </UiEntity>
        </UiEntity>
      )})()}

      <RoundEndSplash />

      {/* Mobile Status Popup */}
      {leaderboardVisible && <MobileStatusPopup />}
    </UiEntity>
  )
}

function MobileStatusPopup() {
  const localPlayer = getPlayer()
  const localName = localPlayer?.name ?? 'Unknown'
  const coins = getCoinBalance()
  const liveWins = getLocalLifetimeWins()
  const myFlags = earnedState.winsFrozen ? (earnedState.displayedWins ?? liveWins) : liveWins
  const boomerang = getBoomerangColor()
  const boomerangLabel = boomerang === 'r' ? 'Base' : boomerang === 'y' ? 'Dubs' : boomerang === 'b' ? 'Charge' : 'Orbit'

  const M = 1.6 * MOBILE_POPUP_SCALE // match HowToPlay mobile scale (baseline 1.6, scaled by MOBILE_POPUP_SCALE)
  const iconRow = (label: string, value: string, iconSrc: string, valueColor: Color4 = WHITE, iconColor: Color4 = Color4.White(), iconScale: number = 1) => {
    const icoSize = Math.round(30 * iconScale * M)
    const rowH = 48 * M
    return (
      <UiEntity uiTransform={{ width: '100%', height: rowH, flexDirection: 'row', alignItems: 'center', padding: { left: 12 * M, right: 12 * M } }}>
        <Label {...UI_FONT_BOLD} value={label} fontSize={16 * M} color={GREY} uiTransform={{ flexGrow: 1, height: rowH }} textAlign="middle-left" />
        <Label {...UI_FONT_BOLD} value={value} fontSize={16 * M} color={valueColor} uiTransform={{ height: rowH, margin: { right: 6 * M } }} textAlign="middle-right" />
        <UiEntity uiTransform={{ width: icoSize, height: icoSize }} uiBackground={{ textureMode: 'stretch', texture: { src: iconSrc }, color: iconColor }} />
      </UiEntity>
    )
  }

  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}
      onMouseDown={() => { playClickSound(); setLeaderboardOverlayVisible(false); notifyOverlayClosed() }}
      >
      <UiEntity uiTransform={{ width: '24%', height: 500, flexDirection: 'column', alignItems: 'stretch', padding: 22 * M, borderRadius: 40, margin: { top: 50 } }}
        uiBackground={{ color: PANEL_BG }}
      >
        <UiEntity uiTransform={{ flexDirection: 'row', width: '100%', height: 52 * M, alignItems: 'center', justifyContent: 'center', margin: { bottom: 10 * M } }}>
          <Label {...UI_FONT_BOLD} value="Status" fontSize={32 * M} color={GOLD} textAlign="middle-center" />
          {/* Size matches HowToPlay X: 88×88 tap target, 76pt bold red glyph. HowToPlay uses M=1.25*MOBILE_POPUP_SCALE, so we hard-code that scale here (this popup's local M=1.6 would over-size it). */}
          <UiEntity uiTransform={{ positionType: 'absolute', position: { top: -28, right: -20 }, width: 68 * 1.25 * MOBILE_POPUP_SCALE, height: 68 * 1.25 * MOBILE_POPUP_SCALE, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
            onMouseDown={() => { playClickSound(); setLeaderboardOverlayVisible(false); notifyOverlayClosed() }}
          >
            <Label {...UI_FONT_SYMBOL} value="×" fontSize={60 * 1.25 * MOBILE_POPUP_SCALE} color={Color4.create(0.9, 0.15, 0.15, 1)} textAlign="middle-center" uiTransform={{ width: '100%', height: '100%' }} />
          </UiEntity>
        </UiEntity>
        <UiEntity uiTransform={{ height: 24 * M, flexShrink: 0 }} />
        <Label {...UI_FONT_BOLD} value="INVENTORY" fontSize={16 * M} color={GOLD} uiTransform={{ padding: { left: 4 * M, top: 4 * M } }} textAlign="middle-left" />
        {iconRow('Coins', isCoinBalanceLoaded() ? `${coins}` : '--', 'assets/images/coin.png', GOLD, GOLD)}
        {iconRow('Flags', isWinsLoaded() ? `${myFlags}` : '--', 'assets/images/flag-icon-white.png', GOLD, GOLD)}
        <Label {...UI_FONT_BOLD} value="EQUIPMENT" fontSize={16 * M} color={GOLD} uiTransform={{ padding: { left: 4 * M, top: 14 * M } }} textAlign="middle-left" />
        {iconRow('Projectile', boomerangLabel, `assets/images/boomerang.${boomerang}.png`, WHITE, Color4.White(), 1.5)}
        {iconRow('Trap', getLocalUpgrades().equippedTrap === 'bomb' ? 'Bomb' : 'Banana', getLocalUpgrades().equippedTrap === 'bomb' ? 'assets/images/bomb.png' : 'assets/images/banana.png')}
      </UiEntity>
    </UiEntity>
  )
}
