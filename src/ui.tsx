/**
 * ui.tsx — Root UI renderer and layout orchestration.
 *
 * This file is the thin shell that composes screens, overlays, and HUD elements.
 * All reusable components live in src/ui/components/.
 * All screen/overlay content lives in src/ui/screens/.
 * All state lives in src/ui/uiState.ts.
 * All ECS systems live in src/ui/uiSystems.ts.
 */
import { Color4 } from '@dcl/sdk/math'
import ReactEcs, { ReactEcsRenderer, UiEntity, Label, Input } from '@dcl/sdk/react-ecs'
import { getHitFlashAlpha } from './gameState/hitFlashState'
import { getPlayer } from '@dcl/sdk/players'
import { executeTask, TouchScreenControls, InputAction } from '@dcl/sdk/ecs'
import { isMobile } from '@dcl/sdk/platform'
import { room } from './shared/messages'
import { UI_FONT_BOLD, UI_FONT_BODY, UI_FONT_SYMBOL } from './shared/uiFonts'
import { fitTextBox } from './shared/textMetrics'


// State & infrastructure

import { registerUiSystems } from './ui/uiSystems'
import { setupAbilityReadySfx } from './ui/abilityHud'
import {
  S, WHITE, BRIGHT_WHITE, BRIGHT_GOLD, MUTED, LIGHT_GREY, GREY, CLOSE_GREY,
  GOLD, SILVER, BRONZE, CORAL_RED,
  PANEL_BG, PANEL_BG_SEMI,
  getUIScaleLabel,
  formatCountdown,
  MOBILE_POPUP_SCALE,
} from './ui/uiConstants'
import {
  cinematicState, setCinematicFade,
  creditsState, CREDIT_LINES,
  blessingState, markBlessingCompleted,
  earnedState,
  notifyOverlayClosed, isAnyOverlayOpen,
  registerOverlayChecks,
  popupState,
  showChestPopup, hideChestPopup,
  showMailboxPopup, hideMailboxPopup,
  showGravestonePopup, hideGravestonePopup,
  getMailboxStatus, setMailboxStatus,
  splashState,
  serverDownState,
  hover,
  scroll,
  getUIScaleFlash,
  mobileState,
  miscState,
  type EarnedUiPhase,
} from './ui/uiState'

// Overlay visibility state
import { getWinConditionOverlayVisible, setWinConditionOverlayVisible, getLeaderboardOverlayVisible, setLeaderboardOverlayVisible } from './gameState/overlayState'

// Game state
import { getPlayersWithHoldTimes, getCurrentFlagCarrierUserId } from './gameState/flagHoldTime'
import { isCinematicActive } from './gameState/cinematicState'
import { refreshUpgradesFromServer } from './gameState/playerUpgradeState'
import { exitSpectatorMode, setSpectatorMode, selectFollowPlayer } from './systems/spectatorSystem'
import { spectatorState, type SpectatorMode } from './shared/clientState'
import { getDrownFraction, isDrownBarVisible, getRespawnCountdown, getDrownFadeOpacity, isDrownTextVisible } from './systems/waterSystem'
import { isLightningRespawning, getLightningFadeOpacity, getLightningRespawnCountdown, isLightningTextVisible, isLightningWarningActive } from './systems/lightningSystem'
import { requestManualDrop } from './systems/flagSystem'
import { isGhostDeathRespawning, getGhostDeathFadeOpacity, getGhostDeathRespawnCountdown, isGhostDeathTextVisible, getScareFraction, isScareBarVisible } from './systems/ghostSystem'
import { getIsUnderwater } from './systems/interiorSystem'

// Reusable components
import { CloseButton } from './ui/components/CloseButton'
import { playClickSound } from './ui/uiSounds'
import { ProgressBar } from './ui/components/ProgressBar'
import { DeathOverlay } from './ui/components/DeathOverlay'

// Screens
import { ChestPopup } from './ui/screens/ChestPopup'

// Layouts
import { DesktopLayout } from './ui/layouts/DesktopLayout'
import { MobileLayout } from './ui/layouts/MobileLayout'
import { USE_NEW_UI, setupUi2 } from './ui2'
import { t } from './shared/i18n'
import { beginOnboarding } from './gameState/flyoverState'

// ═══════════════════════════════════════════════════════════
// RE-EXPORTS — stable public API for other files
// ═══════════════════════════════════════════════════════════
export {
  setCinematicFade,
  notifyOverlayClosed, isAnyOverlayOpen,
  showChestPopup, hideChestPopup,
  showMailboxPopup, hideMailboxPopup,
  showGravestonePopup, hideGravestonePopup,
}

// Re-export state objects for systems that need direct access
export { cinematicState, creditsState, popupState, splashState }

// ═══════════════════════════════════════════════════════════
// SETUP
// ═══════════════════════════════════════════════════════════

export function setupUi() {
  registerOverlayChecks(getWinConditionOverlayVisible, getLeaderboardOverlayVisible)
  registerUiSystems()
  setupAbilityReadySfx()

  // Hide the native mobile E (IA_PRIMARY) and F (IA_SECONDARY) buttons — our
  // custom MobileLayout boomerang/banana buttons drive those actions via
  // uiInputBinding, so we don't want a duplicate native button on the HUD.
  // No-op on desktop.
  try {
    // Keep IA_JUMP visible (essential for chimney climbs / updrafts). Hide the
    // interaction/pointer button and all numbered buttons — our custom UI
    // provides the projectile + trap buttons via uiInputBinding, and the
    // "tap to drop flag" popup replaces the need for a visible IA_ACTION_5.
    TouchScreenControls.hide([
      InputAction.IA_POINTER,
      InputAction.IA_PRIMARY,
      InputAction.IA_SECONDARY,
      InputAction.IA_ACTION_3,
      InputAction.IA_ACTION_4,
      InputAction.IA_ACTION_5,
      InputAction.IA_ACTION_6,
    ])
  } catch (err) {
    console.log('[UI] TouchScreenControls.hide failed:', err)
  }

  if (USE_NEW_UI) {
    setupUi2()
  } else {
    ReactEcsRenderer.setUiRenderer(PlayerListUi)
  }
}

// ═══════════════════════════════════════════════════════════
// MAILBOX ACTION
// ═══════════════════════════════════════════════════════════

let feedbackText = ''
let feedbackListenerRegistered = false

function sendFeedback() {
  if (!feedbackText.trim()) { setMailboxStatus('Please type a message first.'); return }
  if (!feedbackListenerRegistered) {
    feedbackListenerRegistered = true
    room.onMessage('feedbackResult', (data) => { setMailboxStatus(data.message) })
  }
  setMailboxStatus('Sending...')
  room.send('sendFeedback', { message: feedbackText.trim() })
  feedbackText = ''
}

// ═══════════════════════════════════════════════════════════
// DROWN / SCARE BARS
// ═══════════════════════════════════════════════════════════

function DrownBar() {
  const mobile = isMobile()
  const fraction = getDrownFraction()
  const fillColor = fraction < 0.25 ? Color4.create(1, 0.3, 0.3, 0.95) : Color4.create(0.2, 0.5, 1.0, 0.95)
  return <ProgressBar fraction={fraction} fillColor={fillColor} bottomOffset={mobile ? 20 : S(110)} />
}

function ScareBar() {
  const mobile = isMobile()
  const fraction = getScareFraction()
  const fillColor = fraction > 0.75 ? Color4.create(1, 0.3, 0.3, 0.95) : Color4.create(0.55, 0.55, 0.55, 0.95)
  const bottomOffset = isDrownBarVisible() ? (mobile ? 50 : S(128)) : (mobile ? 20 : S(110))
  return <ProgressBar fraction={fraction} fillColor={fillColor} bottomOffset={bottomOffset} />
}

// ═══════════════════════════════════════════════════════════
// ROOT RENDERER
// ═══════════════════════════════════════════════════════════

// Section-scoped render. When `sections` is provided, only the named sections
// paint (used by UI2 to slice PlayerListUi into individual DUCK layers).
// When omitted, everything renders (legacy behaviour).
export type PlayerListUiSection =
  | 'layout' | 'hitFlash' | 'underwater' | 'cinematicFade'
  | 'blessing' | 'blessingCompleted' | 'serverDown'
  | 'mailbox' | 'gravestone' | 'chest' | 'drownBar' | 'scareBar'
  | 'uiScaleToast' | 'lightningWarning' | 'deathOverlays'
  | 'spectator' | 'titleSplash'
export function PlayerListUi({ sections }: { sections?: PlayerListUiSection[] } = {}) {
  const show = (name: PlayerListUiSection) => !sections || sections.includes(name)
  const mobile = isMobile()
  const underwaterVisible = getIsUnderwater()
  const cinematicFadeOpacity = cinematicState.fadeOpacity
  const cinematicShowing = cinematicState.showing
  const nextRoundStartingVisible = creditsState.nextRoundVisible
  const noScorersCreditsVisible = creditsState.noScorersVisible
  const activeRoundEarnings = earnedState.activeRoundEarnings
  const earnedUiPhase = earnedState.phase
  const earnedCoinsFlyProgress = earnedState.coinsFlyProgress
  const creditsCountdown = creditsState.countdown

  return (
    <UiEntity uiTransform={{ width: '100%', height: '100%', positionType: 'relative', pointerFilter: 'none' }}>
      {show('layout') && (mobile ? <MobileLayout /> : <DesktopLayout />)}

      {/* Hit flash overlay — oversized + negative offset so it bleeds past the
         platform's safe-area border and covers the whole physical screen. */}
      {show('hitFlash') && getHitFlashAlpha() > 0 && (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { top: '-10%', left: '-10%' }, width: '120%', height: '120%', pointerFilter: 'none' }}
          uiBackground={{ color: Color4.create(0.8, 0, 0, getHitFlashAlpha()) }}
        />
      )}

      {/* Underwater overlay */}
      {show('underwater') && underwaterVisible && (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }}
          uiBackground={{ color: Color4.create(0.15, 0.35, 0.55, 0.45) }}
        />
      )}

      {/* Cinematic fade overlay — oversized + negative offset (same reason as hit flash). */}
      {show('cinematicFade') && cinematicFadeOpacity > 0 && (
        <UiEntity
          uiTransform={{ positionType: 'absolute', position: { top: '-10%', left: '-10%' }, width: '120%', height: '120%', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}
          uiBackground={{ color: Color4.create(0, 0, 0, cinematicFadeOpacity) }}
          onMouseDown={() => {}}
        >
          {cinematicState.roundOverVisible && (
            <Label {...UI_FONT_BOLD} value={t('hud.roundOver')} fontSize={mobile ? 64 : S(52)} color={Color4.create(1, 0.84, 0, 1)} />
          )}
          {(noScorersCreditsVisible || (nextRoundStartingVisible && !cinematicShowing)) && (
            <CreditsScreen
              activeRoundEarnings={activeRoundEarnings}
              earnedUiPhase={earnedUiPhase}
              earnedCoinsFlyProgress={earnedCoinsFlyProgress}
              creditsCountdown={creditsCountdown}
              mobile={mobile}
            />
          )}
        </UiEntity>
      )}

      {/* Blessing overlay (no background — see through to emoting player) */}
      {show('blessing') && (blessingState.active || blessingState.fadeOut > 0) && (() => {
        const opacity = blessingState.active ? 1 : blessingState.fadeOut
        const goldFaded = Color4.create(GOLD.r, GOLD.g, GOLD.b, opacity)
        const greyFaded = Color4.create(LIGHT_GREY.r, LIGHT_GREY.g, LIGHT_GREY.b, opacity)
        return (
          <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', flexDirection: 'column', alignItems: 'center', pointerFilter: 'none' }}
            >
            <UiEntity uiTransform={{ positionType: 'absolute', width: '100%', position: { top: '18%' }, flexDirection: 'column', alignItems: 'center', pointerFilter: 'none' }}>
              <UiEntity uiTransform={{ padding: { top: mobile ? 24 : S(18), bottom: mobile ? 24 : S(18), left: mobile ? 40 : S(32), right: mobile ? 40 : S(32) }, flexDirection: 'column', alignItems: 'center', borderRadius: mobile ? 16 : S(12) }}
                uiBackground={{ color: Color4.create(0, 0, 0, 0.6 * opacity) }}>
                <Label {...UI_FONT_BODY} value="Receiving the blessing of..." fontSize={mobile ? 52 : S(34)} color={goldFaded} />
                <UiEntity uiTransform={{ height: mobile ? 14 : S(12) }} />
                {blessingState.lineIndex >= 0 && CREDIT_LINES.slice(0, blessingState.lineIndex + 1).map((line, i) => (
                  <Label {...UI_FONT_BODY} key={i} value={line} fontSize={mobile ? 32 : S(20)} color={greyFaded} uiTransform={{ margin: { top: mobile ? 6 : S(4) } }} />
                ))}
              </UiEntity>
            </UiEntity>
          </UiEntity>
        )
      })()}

      {/* Blessing completed notification */}
      {show('blessingCompleted') && blessingState.completed && (() => {
        const coinProgress = blessingState.coinProgress
        return (
          <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', pointerFilter: 'none' }}
            >
            <UiEntity uiTransform={{ width: mobile ? 420 : S(340), padding: { top: mobile ? 32 : S(24), bottom: mobile ? 32 : S(24), left: mobile ? 24 : S(20), right: mobile ? 24 : S(20) }, flexDirection: 'column', alignItems: 'center', borderRadius: mobile ? 20 : S(20) }}
              uiBackground={{ color: PANEL_BG }}
            >
              {blessingState.failedMessage ? (
                <Label {...UI_FONT_BODY} value={blessingState.failedMessage} fontSize={mobile ? 36 : S(24)} color={MUTED} />
              ) : blessingState.alreadyUsed ? (
                <Label {...UI_FONT_BODY} value="You have already received the blessing today" fontSize={mobile ? 36 : S(24)} color={MUTED} />
              ) : (
                <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
                  <Label {...UI_FONT_BOLD} value="Blessing Received!" fontSize={mobile ? 56 : S(38)} color={GOLD} />
                  <UiEntity uiTransform={{ height: mobile ? 16 : S(12) }} />
                  <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
                    <UiEntity uiTransform={{ width: mobile ? 40 : S(36), height: mobile ? 40 : S(36), margin: { right: mobile ? 10 : S(8) } }}
                      uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/coin.png' }, color: Color4.White() }} />
                    <Label {...UI_FONT_BOLD} value="+6" fontSize={mobile ? 72 : S(50)} color={GOLD} />
                  </UiEntity>
                  {/* Flying coins */}
                  {(() => {
                    const coins = []
                    for (let i = 0; i < 5; i++) {
                      const angle = (i / 5) * Math.PI * 2
                      const startX = Math.cos(angle) * 60
                      const startY = 40 + Math.sin(angle) * 30
                      const progress = Math.min(1, coinProgress * 1.5 - (i * 0.08))
                      const cp = Math.max(0, Math.min(1, progress))
                      const eased = 1 - Math.pow(1 - cp, 3)
                      const x = startX * (1 - eased)
                      const y = startY * (1 - eased) - (250 * eased)
                      const opacity = cp < 0.1 ? cp * 10 : (cp > 0.85 ? (1 - cp) * 6.67 : 1)
                      coins.push(
                        <UiEntity key={`bless-coin-${i}`} uiTransform={{ positionType: 'absolute', position: { top: y, left: x + (mobile ? 180 : S(140)) }, width: mobile ? 28 : S(24), height: mobile ? 28 : S(24) }}
                          uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/coin.png' }, color: Color4.create(1, 1, 1, Math.max(0, Math.min(1, opacity))) }} />
                      )
                    }
                    return <UiEntity uiTransform={{ positionType: 'relative', width: 1, height: 1, pointerFilter: 'none' }}>{coins}</UiEntity>
                  })()}
                </UiEntity>
              )}
            </UiEntity>
          </UiEntity>
        )
      })()}

      {/* Server-down overlay */}
      {show('serverDown') && serverDownState.visible && (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}
          onMouseDown={() => { playClickSound(); serverDownState.dismissedAt = Date.now(); serverDownState.visible = false }}
        >
          <UiEntity uiTransform={{ width: mobile ? 900 : S(460), flexDirection: 'column', alignItems: 'center', borderRadius: mobile ? 40 : S(20), padding: mobile ? { top: 64, bottom: 48, left: 48, right: 48 } : { top: S(36), bottom: S(28), left: S(40), right: S(40) } }}
            uiBackground={{ color: PANEL_BG }}
          >
            {mobile ? (
              <UiEntity uiTransform={{ positionType: 'absolute', position: { top: -12, right: -5 }, width: 88, height: 88, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', pointerFilter: 'block' }}
                onMouseEnter={() => { hover.closeServerDown = true }}
                onMouseLeave={() => { hover.closeServerDown = false }}
                onMouseDown={() => { playClickSound(); serverDownState.dismissedAt = Date.now(); serverDownState.visible = false; hover.closeServerDown = false }}
              >
                <Label {...UI_FONT_SYMBOL} value="×" fontSize={76} color={hover.closeServerDown ? Color4.create(1, 0.4, 0.4, 1) : Color4.create(0.9, 0.15, 0.15, 1)} textAlign="middle-center" uiTransform={{ width: '100%', height: '100%' }} />
              </UiEntity>
            ) : (
              <CloseButton hoverKey="closeServerDown" onClose={() => { serverDownState.dismissedAt = Date.now(); serverDownState.visible = false }} />
            )}
            <Label {...UI_FONT_BOLD} value="Server Disconnected" fontSize={mobile ? 64 : S(32)} color={GOLD} uiTransform={{ margin: { bottom: mobile ? 20 : S(8) } }} />
            <Label {...UI_FONT_BODY} value={`all players please leave scene\nfor 5 minutes while server resets`} fontSize={mobile ? 32 : S(18)} color={LIGHT_GREY} uiTransform={{ width: mobile ? '95%' : S(380), height: mobile ? 96 : S(48) }} textAlign="middle-center" />
          </UiEntity>
        </UiEntity>
      )}

      {/* Mailbox popup */}
      {show('mailbox') && popupState.mailbox && (() => {
        // Match chest UI mobile scale.
        const MB = 1.5 // 2 -> 1.5 to match chest (25% reduction, mobile pass 2026-07-30)
        const mb = (v: number) => Math.round(v * MB)
        return (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', pointerFilter: 'none' }}
          >
          <UiEntity uiTransform={{ width: mobile ? mb(540) : S(480), flexDirection: 'column', alignItems: 'center', padding: mobile ? { top: mb(36), bottom: mb(36), left: mb(28), right: mb(28) } : { top: S(24), bottom: S(24), left: S(24), right: S(24) }, borderRadius: mobile ? mb(20) : S(20), margin: { top: mobile ? mb(50) : 0 } }}
            uiBackground={{ color: PANEL_BG }}
          >
            <CloseButton
              hoverKey="closeMailbox"
              onClose={() => { hideMailboxPopup(); notifyOverlayClosed() }}
              topOffset={mobile ? -22 : undefined}
              rightOffset={mobile ? -5 : undefined}
            />
            <Label {...UI_FONT_BOLD} value="Leave a Message" fontSize={mobile ? mb(42) : S(28)} color={Color4.create(0.2, 0.6, 1, 1)} uiTransform={{ margin: { bottom: mobile ? mb(8) : S(8) } }} />
            <Label {...UI_FONT_BODY} value="Leave feedback, report a bug, or just say hi!" fontSize={mobile ? mb(24) : S(16)} color={LIGHT_GREY} uiTransform={{ margin: { top: mobile ? mb(6) : S(4), bottom: mobile ? mb(16) : S(12) }, width: mobile ? '95%' : S(420), height: mobile ? mb(65) : S(28) }} textAlign="middle-center" />
            <Input {...UI_FONT_BODY}
              placeholder="Type your message..."
              fontSize={mobile ? mb(22) : S(15)}
              color={Color4.White()}
              placeholderColor={Color4.create(0.6, 0.6, 0.6, 1)}
              uiTransform={{ width: mobile ? '95%' : S(420), height: mobile ? mb(54) : S(40), margin: { bottom: mobile ? mb(16) : S(12) }, borderRadius: mobile ? mb(10) : S(8), padding: { left: mobile ? mb(12) : S(8), right: mobile ? mb(12) : S(8) } }}
              uiBackground={{ color: Color4.create(0.15, 0.15, 0.2, 1) }}
              onChange={(val) => { feedbackText = val }}
              onSubmit={(val) => { feedbackText = val; sendFeedback() }}
              value={feedbackText}
            />
            <UiEntity uiTransform={{ width: mobile ? mb(240) : S(200), height: mobile ? mb(54) : S(44), borderRadius: mobile ? mb(10) : S(8), justifyContent: 'center', alignItems: 'center' }}
              uiBackground={{ color: Color4.create(0.2, 0.6, 1, 1) }}
              onMouseDown={() => { sendFeedback() }}
            >
              <Label {...UI_FONT_BOLD} value="Send" fontSize={mobile ? mb(24) : S(18)} color={Color4.White()} uiTransform={{ width: '100%', height: '100%' }} textAlign="middle-center" />
            </UiEntity>
            {getMailboxStatus() ? <Label {...UI_FONT_BODY} value={getMailboxStatus()} fontSize={mobile ? mb(16) : S(13)} color={LIGHT_GREY} uiTransform={{ margin: { top: mobile ? mb(12) : S(12) }, width: mobile ? '95%' : S(360) }} textAlign="middle-center" /> : null}
          </UiEntity>
        </UiEntity>
        )
      })()}

      {/* Gravestone popup */}
      {show('gravestone') && popupState.gravestone && (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', pointerFilter: 'none' }}
          >
          <UiEntity uiTransform={{ width: mobile ? 480 : S(340), flexDirection: 'column', alignItems: 'center', padding: mobile ? { top: 36, bottom: 36, left: 28, right: 28 } : { top: S(24), bottom: S(24), left: S(24), right: S(24) }, borderRadius: mobile ? 20 : S(20) }}
            uiBackground={{ color: PANEL_BG }}
          >
            <CloseButton hoverKey="closeWinCondition" onClose={() => { hideGravestonePopup(); notifyOverlayClosed() }} topOffset={mobile ? -25 : undefined} rightOffset={mobile ? -5 : undefined} />
            <Label {...UI_FONT_BOLD} value="Here Lies" fontSize={mobile ? 38 : S(24)} color={LIGHT_GREY} uiTransform={{ margin: { top: mobile ? 12 : S(8) } }} />
            <Label {...UI_FONT_BOLD} value="Schneeflocke1" fontSize={mobile ? 42 : S(28)} color={WHITE} uiTransform={{ margin: { top: mobile ? 8 : S(4), bottom: mobile ? 12 : S(8) } }} />
          </UiEntity>
        </UiEntity>
      )}

      {/* Chest / Store popup */}
      {show('chest') && popupState.chest && <ChestPopup />}

      {/* Boombox / Tape popup */}

      {/* Progress bars */}
      {show('drownBar') && isDrownBarVisible() && <DrownBar />}
      {show('scareBar') && isScareBarVisible() && <ScareBar />}

      {/* UI Scale toast */}
      {show('uiScaleToast') && getUIScaleFlash() && (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: S(140), left: '50%' }, margin: { left: S(-80) }, width: S(160), height: S(32), flexDirection: 'row', justifyContent: 'center', alignItems: 'center', borderRadius: S(8), pointerFilter: 'none' }}
          uiBackground={{ color: PANEL_BG }}
        >
          <Label {...UI_FONT_BOLD} value={`UI: ${getUIScaleLabel()}`} fontSize={S(16)} color={WHITE} />
        </UiEntity>
      )}

      {/* Lightning warning tooltip — visible to flag carrier when sparks start */}
      {show('lightningWarning') && isLightningWarningActive() && (() => {
        const localPlayer = getPlayer()
        const carrierId = getCurrentFlagCarrierUserId()
        const isCarrier = localPlayer && carrierId && localPlayer.userId?.toLowerCase() === carrierId.toLowerCase()
        return isCarrier ? (
          mobile ? (
            <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: 140 }, width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}>
              <UiEntity uiTransform={{ padding: { top: 16, bottom: 16, left: 32, right: 32 }, borderRadius: 14 }}
                uiBackground={{ color: Color4.create(0.15, 0.1, 0.05, 0.92) }}
                onMouseDown={() => { requestManualDrop() }}
              >
                <Label {...UI_FONT_BOLD} value={t('lightning.dropMobile')} fontSize={38} color={Color4.create(1, 0.9, 0.3, 1)} />
              </UiEntity>
            </UiEntity>
          ) : (
            <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: S(180) }, width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', pointerFilter: 'none' }}>
              <UiEntity uiTransform={{ padding: { top: S(10), bottom: S(10), left: S(20), right: S(20) }, borderRadius: S(10) }}
                uiBackground={{ color: Color4.create(0.1, 0.1, 0.15, 0.9) }}
              >
                <Label {...UI_FONT_BOLD} value={t('lightning.dropDesktop')} fontSize={S(24)} color={Color4.create(1, 0.9, 0.3, 1)} />
              </UiEntity>
            </UiEntity>
          )
        ) : null
      })()}

      {/* Death overlays */}
      {show('deathOverlays') && <DeathOverlay visible={getRespawnCountdown() > 0} message={t('death.drowned')} fadeOpacity={getDrownFadeOpacity()} showText={isDrownTextVisible()} respawnCountdown={getRespawnCountdown()} />}
      {show('deathOverlays') && <DeathOverlay visible={isLightningRespawning()} message={t('death.lightning')} fadeOpacity={getLightningFadeOpacity()} showText={isLightningTextVisible()} respawnCountdown={getLightningRespawnCountdown()} />}
      {show('deathOverlays') && <DeathOverlay visible={isGhostDeathRespawning()} message={t('death.ghost')} fadeOpacity={getGhostDeathFadeOpacity()} showText={isGhostDeathTextVisible()} respawnCountdown={getGhostDeathRespawnCountdown()} />}

      {/* Spectator mode */}
      {show('spectator') && spectatorState.active && <SpectatorHUD mobile={mobile} />}

      {/* Title Splash */}
      {show('titleSplash') && cinematicState.titleSplashVisible && (() => {
        const mobile = isMobile()
        const M = 1.5 * MOBILE_POPUP_SCALE // mobile scale (baseline 1.5, scaled by MOBILE_POPUP_SCALE)
        const s = mobile ? (v: number) => Math.round(v * M) : S
        const radius = mobile ? 40 : S(16)
        return (
        <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: 0 }, width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}
          onMouseDown={() => { cinematicState.titleSplashVisible = false; beginOnboarding() }}
        >
          <UiEntity uiTransform={{ padding: { top: s(24), bottom: s(24), left: s(32), right: s(32) }, borderRadius: radius, flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}
            uiBackground={{ color: PANEL_BG }}
          >
            <Label {...UI_FONT_BOLD} value="FLAG TAG!" fontSize={s(72)} color={GOLD} textAlign="middle-center" uiTransform={{ width: s(380), height: s(88), margin: { bottom: s(12) } }} />
            <Label {...UI_FONT_BODY} value={t('title.tagline')} fontSize={s(16)} color={MUTED} textAlign="middle-center" uiTransform={{ width: s(300), height: s(22), margin: { bottom: s(28) } }} />
            <Label {...UI_FONT_BODY} value={t('title.continue')} fontSize={s(14)} color={Color4.create(1, 1, 1, 0.5)} textAlign="middle-center" uiTransform={{ width: s(300), height: s(20) }} />
          </UiEntity>
        </UiEntity>
        )
      })()}
    </UiEntity>
  )
}

// ═══════════════════════════════════════════════════════════
// SPECTATOR HUD
// ═══════════════════════════════════════════════════════════

const SPEC_MODES: { key: SpectatorMode; label: string }[] = [
  { key: 'flag', label: 'Follow Flag' },
  { key: 'player', label: 'Follow Player' },
]

function SpectatorHUD({ mobile }: { mobile: boolean }) {
  const mode = spectatorState.mode
  const players = getPlayersWithHoldTimes()
  const carrierUserId = getCurrentFlagCarrierUserId()

  const controlsHint = 'W/S = Zoom  |  A/D = Orbit  |  E/F = Up/Down'

  const TAB_BG = Color4.create(0.2, 0.2, 0.25, 0.9)
  const TAB_ACTIVE = Color4.create(0.9, 0.75, 0.2, 1)
  const PANEL = Color4.create(0.08, 0.08, 0.1, 0.94)

  // Mobile scale multiplier for the spectator HUD.
  const SS = 1.5
  const sm = (v: number) => Math.round(v * SS)

  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { bottom: mobile ? sm(20) : S(16), left: 0 }, width: '100%', flexDirection: 'column', alignItems: 'center', pointerFilter: 'none' }}>
      {/* Mobile player picker (above bar) */}
      {mobile && mode === 'player' && spectatorState.playerPickerOpen && players.length > 0 && (
        <UiEntity uiTransform={{ flexDirection: 'column', width: sm(280), maxHeight: sm(260), margin: { bottom: sm(4) }, borderRadius: sm(10), padding: { top: sm(6), bottom: sm(6) } }}
          uiBackground={{ color: PANEL }}
        >
          {players.map((p, i) => {
            const isCarrier = carrierUserId !== null && p.userId.toLowerCase() === carrierUserId.toLowerCase()
            const isSelected = spectatorState.followPlayerId?.toLowerCase() === p.userId.toLowerCase()
            return (
              <UiEntity key={`sp-${i}`}
                uiTransform={{ height: sm(38), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: { left: sm(12), right: sm(12) }, borderRadius: sm(6), margin: { left: sm(4), right: sm(4), top: sm(2), bottom: sm(2) } }}
                uiBackground={{ color: isSelected ? Color4.create(0.9, 0.75, 0.2, 0.25) : Color4.create(0, 0, 0, 0) }}
                onMouseDown={() => { selectFollowPlayer(p.userId, p.name) }}
              >
                <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
                  {isCarrier && <UiEntity uiTransform={{ width: sm(16), height: sm(16), margin: { right: sm(4) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/flag-icon-white.png' }, color: GOLD }} />}
                  <Label {...UI_FONT_BOLD} value={p.name} fontSize={sm(18)} color={isSelected ? TAB_ACTIVE : LIGHT_GREY} />
                </UiEntity>
              </UiEntity>
            )
          })}
        </UiEntity>
      )}

      {/* Main bar */}
      {mobile ? (
        <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', borderRadius: sm(18), padding: { top: sm(12), bottom: sm(12), left: sm(12), right: sm(12) } }}
          uiBackground={{ color: PANEL }}
        >
          {[...SPEC_MODES, { key: 'exit' as any, label: '×' }].map((m, i) => {
            const isExit = m.key === 'exit'
            const isActive = !isExit && mode === m.key
            return (
              <UiEntity key={`tab-${i}`}
                uiTransform={{ height: sm(60), width: isExit ? sm(60) : undefined, padding: isExit ? undefined : { left: sm(24), right: sm(24) }, margin: { left: i > 0 ? sm(6) : 0 }, borderRadius: sm(12), justifyContent: 'center', alignItems: 'center' }}
                uiBackground={{ color: isActive ? TAB_ACTIVE : TAB_BG }}
                onMouseDown={() => {
                  if (isExit) {
                    exitSpectatorMode()
                  } else if (m.key === 'player' && mode === 'player') {
                    spectatorState.playerPickerOpen = !spectatorState.playerPickerOpen
                  } else {
                    setSpectatorMode(m.key)
                  }
                }}
              >
                <Label {...(isExit ? UI_FONT_SYMBOL : UI_FONT_BOLD)} value={m.label} fontSize={isExit ? sm(60) : sm(26)} color={isExit ? Color4.create(0.9, 0.15, 0.15, 1) : (isActive ? Color4.Black() : Color4.White())} uiTransform={isExit ? { margin: { top: sm(-12) } } : undefined} />
              </UiEntity>
            )
          })}
        </UiEntity>
      ) : (
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'stretch' }}>
          {/* Desktop player picker (above bar, same width) */}
          {mode === 'player' && spectatorState.playerPickerOpen && players.length > 0 && (
            <UiEntity uiTransform={{ flexDirection: 'column', maxHeight: S(240), borderRadius: S(10), padding: { top: S(4), bottom: S(4) }, margin: { bottom: S(4) } }}
              uiBackground={{ color: PANEL }}
            >
              {players.map((p, i) => {
                const isCarrier = carrierUserId !== null && p.userId.toLowerCase() === carrierUserId.toLowerCase()
                const isSelected = spectatorState.followPlayerId?.toLowerCase() === p.userId.toLowerCase()
                return (
                  <UiEntity key={`sp-${i}`}
                    uiTransform={{ height: S(32), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: { left: S(10), right: S(10) }, borderRadius: S(6), margin: { left: S(4), right: S(4), top: S(1), bottom: S(1) } }}
                    uiBackground={{ color: isSelected ? Color4.create(0.9, 0.75, 0.2, 0.25) : Color4.create(0, 0, 0, 0) }}
                    onMouseDown={() => { selectFollowPlayer(p.userId, p.name) }}
                  >
                    <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
                      {isCarrier && <UiEntity uiTransform={{ width: S(14), height: S(14), margin: { right: S(4) } }} uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/flag-icon-white.png' }, color: GOLD }} />}
                      <Label {...UI_FONT_BOLD} value={p.name} fontSize={S(15)} color={isSelected ? TAB_ACTIVE : LIGHT_GREY} />
                    </UiEntity>
                  </UiEntity>
                )
              })}
            </UiEntity>
          )}

          {/* Main bar */}
          <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center', borderRadius: S(14), padding: { top: S(10), bottom: S(10), left: S(10), right: S(10) } }}
            uiBackground={{ color: PANEL }}
          >
            {/* Mode tabs + close button in one row */}
            <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { bottom: S(6) } }}>
              {SPEC_MODES.map((m, i) => {
                const isActive = mode === m.key
                return (
                  <UiEntity key={`tab-${i}`}
                    uiTransform={{ height: S(34), padding: { left: S(16), right: S(16) }, margin: { left: i > 0 ? S(4) : 0 }, borderRadius: S(10), justifyContent: 'center', alignItems: 'center' }}
                    uiBackground={{ color: isActive ? TAB_ACTIVE : TAB_BG }}
                    onMouseDown={() => {
                      if (m.key === 'player') {
                        if (mode !== 'player') {
                          setSpectatorMode(m.key)
                        } else {
                          spectatorState.playerPickerOpen = !spectatorState.playerPickerOpen
                        }
                      } else {
                        setSpectatorMode(m.key)
                      }
                    }}
                  >
                    <Label {...UI_FONT_BOLD} value={m.label} fontSize={S(14)} color={isActive ? Color4.Black() : Color4.White()} />
                  </UiEntity>
                )
              })}
              {/* Close button */}
              <UiEntity
                uiTransform={{ height: S(34), width: S(34), margin: { left: S(4) }, borderRadius: S(10), justifyContent: 'center', alignItems: 'center' }}
                uiBackground={{ color: hover.closeSpectator ? Color4.create(0.35, 0.3, 0.3, 0.95) : TAB_BG }}
                onMouseEnter={() => { hover.closeSpectator = true }}
                onMouseLeave={() => { hover.closeSpectator = false }}
                onMouseDown={() => { playClickSound(); exitSpectatorMode(); hover.closeSpectator = false }}
              >
                <Label {...UI_FONT_SYMBOL} value="×" fontSize={S(28)} color={hover.closeSpectator ? Color4.create(1, 0.4, 0.4, 1) : Color4.create(0.9, 0.15, 0.15, 1)} textAlign="middle-center" uiTransform={{ width: '100%', height: '100%', margin: { top: S(-4), left: S(2) } }} />
              </UiEntity>
            </UiEntity>

            {/* Controls hint */}
            <Label {...UI_FONT_BODY} value={controlsHint} fontSize={S(12)} color={Color4.create(1, 1, 1, 0.6)} />
          </UiEntity>
        </UiEntity>
      )}
    </UiEntity>
  )
}

// ═══════════════════════════════════════════════════════════
// CREDITS SCREEN (round-end "You Earned" + credits)
// ═══════════════════════════════════════════════════════════

import type { RoundEarnings } from './gameState/roundEarnings'

export function CreditsScreen({ activeRoundEarnings, earnedUiPhase, earnedCoinsFlyProgress, creditsCountdown, mobile }: {
  activeRoundEarnings: RoundEarnings | null; earnedUiPhase: EarnedUiPhase; earnedCoinsFlyProgress: number; creditsCountdown: number; mobile: boolean
}) {
  // Mobile: Interstate is wider than the engine's text measure, so the "You Earned" panel is sized
  // from the real text widths (ES/PT rows like "Tiempo con la bandera: +25" overflowed the old
  // fixed 420 panel) and every row is a fitted single-line box. Desktop is untouched.
  const earnedTitleText = t('hud.youEarned')
  const earnedRows: string[] = []
  if (activeRoundEarnings) {
    earnedRows.push(t('hud.participation', { n: activeRoundEarnings.participation }))
    if (activeRoundEarnings.holdTime > 0) earnedRows.push(t('hud.holdTime', { n: activeRoundEarnings.holdTime }))
    if (activeRoundEarnings.placement > 0) earnedRows.push(t(activeRoundEarnings.rank === 1 ? 'hud.place1' : activeRoundEarnings.rank === 2 ? 'hud.place2' : 'hud.place3', { n: activeRoundEarnings.placement }))
    if (activeRoundEarnings.rank === 1) earnedRows.push(t('hud.winningFlag'))
  }
  const earnedContentW = Math.max(
    fitTextBox(earnedTitleText, 56, true).width,
    ...earnedRows.map((r) => fitTextBox(r, 34, false).width),
    activeRoundEarnings ? fitTextBox(`+${activeRoundEarnings.total}`, 76, true).width + 62 : 0
  )
  const earnedPanelW = Math.max(420, earnedContentW + 48 + 12)
  const mobileText = (value: string, font: number, bold: boolean) =>
    mobile ? { textWrap: 'nowrap' as const, uiTransform: fitTextBox(value, font, bold) } : {}
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', pointerFilter: 'none' }}>
      {/* No earnings fallback */}
      {!activeRoundEarnings && (
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
          <Label {...UI_FONT_BOLD} value={t('hud.roundOver')} fontSize={mobile ? 72 : S(46)} color={GOLD} />
          <UiEntity uiTransform={{ height: mobile ? 16 : S(12) }} />
          <Label {...UI_FONT_BODY} value={t('hud.noCoins')} fontSize={mobile ? 38 : S(24)} color={MUTED} />
        </UiEntity>
      )}

      {/* Earnings breakdown */}
      {activeRoundEarnings && (
        <UiEntity uiTransform={{ flexDirection: 'column', alignItems: 'center' }}>
          <UiEntity uiTransform={{ width: mobile ? earnedPanelW : S(320), padding: { top: mobile ? 20 : S(22), bottom: mobile ? 24 : S(28), left: mobile ? 24 : S(18), right: mobile ? 24 : S(18) }, flexDirection: 'column', alignItems: 'center' }}
            uiBackground={{ textureMode: 'nine-slices', texture: { src: 'assets/images/rounded-outline.png' }, textureSlices: { top: 0.25, bottom: 0.25, left: 0.25, right: 0.25 }, color: Color4.White() }}
          >
            <Label {...UI_FONT_BOLD} value={earnedTitleText} fontSize={mobile ? 56 : S(46)} color={GOLD} {...mobileText(earnedTitleText, 56, true)} />
            <UiEntity uiTransform={{ height: mobile ? 16 : S(18) }} />
            <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center' }}>
              <UiEntity uiTransform={{ width: mobile ? 48 : S(48), height: mobile ? 48 : S(48), margin: { right: mobile ? 14 : S(14) } }}
                uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/coin.png' }, color: Color4.White() }} />
              <Label {...UI_FONT_BOLD} value={`+${activeRoundEarnings.total}`} fontSize={mobile ? 76 : S(62)} color={GOLD} />
            </UiEntity>
            <UiEntity uiTransform={{ height: mobile ? 20 : S(20) }} />
            <Label {...UI_FONT_BODY} value={t('hud.participation', { n: activeRoundEarnings.participation })} fontSize={mobile ? 34 : S(21)} color={LIGHT_GREY} {...mobileText(t('hud.participation', { n: activeRoundEarnings.participation }), 34, false)} />
            {activeRoundEarnings.holdTime > 0 && <Label {...UI_FONT_BODY} value={t('hud.holdTime', { n: activeRoundEarnings.holdTime })} fontSize={mobile ? 34 : S(21)} color={LIGHT_GREY} {...mobileText(t('hud.holdTime', { n: activeRoundEarnings.holdTime }), 34, false)} />}
            {activeRoundEarnings.placement > 0 && <Label {...UI_FONT_BODY} value={t(activeRoundEarnings.rank === 1 ? 'hud.place1' : activeRoundEarnings.rank === 2 ? 'hud.place2' : 'hud.place3', { n: activeRoundEarnings.placement })} fontSize={mobile ? 34 : S(21)} color={activeRoundEarnings.rank === 1 ? GOLD : activeRoundEarnings.rank === 2 ? SILVER : BRONZE} {...mobileText(t(activeRoundEarnings.rank === 1 ? 'hud.place1' : activeRoundEarnings.rank === 2 ? 'hud.place2' : 'hud.place3', { n: activeRoundEarnings.placement }), 34, false)} />}
            {activeRoundEarnings.rank === 1 && <Label {...UI_FONT_BODY} value={t('hud.winningFlag')} fontSize={mobile ? 34 : S(21)} color={GOLD} {...mobileText(t('hud.winningFlag'), 34, false)} />}
          </UiEntity>

          {/* Flying coins */}
          {(earnedUiPhase === 'coins' || earnedUiPhase === 'fly') && (() => {
            const numCoins = Math.min(activeRoundEarnings.total, 10)
            // Mobile flying coins scaled up for visibility.
            const CS = mobile ? 2 : 1
            const radiusX = 80 * CS
            const radiusY = 40 * CS
            const startYBase = 60 * CS
            const riseHeight = 300 * CS
            const coinSize = mobile ? 56 : S(24)
            const centerLeft = mobile ? Math.round(earnedPanelW / 2) : S(200) // horizontal center of panel (420+ on mobile, grows with the text)
            const coins = []
            for (let i = 0; i < numCoins; i++) {
              const angle = (i / numCoins) * Math.PI * 2
              const startX = Math.cos(angle) * radiusX
              const startY = startYBase + Math.sin(angle) * radiusY
              const progress = Math.min(1, earnedCoinsFlyProgress * 1.5 - (i * 0.05))
              const cp = Math.max(0, Math.min(1, progress))
              const eased = 1 - Math.pow(1 - cp, 3)
              const x = startX * (1 - eased)
              const y = startY * (1 - eased) - (riseHeight * eased)
              const opacity = cp < 0.1 ? cp * 10 : (cp > 0.85 ? (1 - cp) * 6.67 : 1)
              coins.push(
                <UiEntity key={`fly-coin-${i}`} uiTransform={{ positionType: 'absolute', position: { top: y, left: x + centerLeft }, width: coinSize, height: coinSize }}
                  uiBackground={{ textureMode: 'stretch', texture: { src: 'assets/images/coin.png' }, color: Color4.create(1, 1, 1, Math.max(0, Math.min(1, opacity))) }} />
              )
            }
            return <UiEntity uiTransform={{ positionType: 'relative', width: 1, height: 1 }}>{coins}</UiEntity>
          })()}
        </UiEntity>
      )}

      {!mobile && creditsCountdown > 0 && (
        <Label {...UI_FONT_BOLD} value={t('hud.nextRound', { n: Math.ceil(creditsCountdown) })} fontSize={S(26)} color={GOLD} uiTransform={{ positionType: 'absolute', position: { bottom: '3%' }, width: '100%', justifyContent: 'center' }} />
      )}
    </UiEntity>
  )
}
