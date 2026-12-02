/**
 * uiSystems.ts — All ECS systems that drive UI state.
 *
 * Keeps engine.addSystem() calls out of the render file.
 * Call `registerUiSystems()` once from main() or setupUi().
 */
import { engine, AudioSource, Transform, inputSystem, InputAction, PointerEventType, Entity } from '@dcl/sdk/ecs'
import { registerSystem } from '../systems/systemManager'
import { Vector3 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'

import { getCountdownSeconds, CountdownTimer } from '../shared/components'
import { room } from '../shared/messages'
import { getKnownPlayerName } from '../gameState/flagHoldTime'
import { consumePendingRoundEarnings } from '../gameState/roundEarnings'
import { applyDeferredBalance } from '../shared/clientState'
import { spectatorState } from '../shared/clientState'


import { getServerConnectionStatus, cycleUIScale } from './uiConstants'
import { clearCinematicSnapshot } from '../gameState/flagHoldTime'
import { playTickSound } from './uiSounds'
import {
  cinematicState,
  creditsState, CREDIT_LINES, CREDIT_LINE_DURATION,
  blessingState, markBlessingCompleted,
  earnedState, EARNED_TEXT_DELAY, EARNED_COIN_DELAY, COIN_SOUND_INTERVAL,
  splashState, SPLASH_DURATION_MS,
  serverDownState, SERVER_DOWN_GRACE_SEC, SERVER_DOWN_CONFIRM_SEC, SERVER_DOWN_RESHOW_SEC,
  countdownState,
  notifyOverlayClosed, isAnyOverlayOpen,
  flashUIScale,
  popupState, mobileState,
} from './uiState'
import {
  getWinConditionOverlayVisible, setWinConditionOverlayVisible,
  getLeaderboardOverlayVisible, setLeaderboardOverlayVisible,

} from '../gameState/overlayState'
import { toggleMusic } from './screens/boomboxState'

let _registered = false

// ── Round-end coin "cha-ching" pool ──
// Blessing/earnings play a rapid sequence of coin sounds. Creating a fresh
// AudioSource entity per coin leaked ~30 live entities/round and drove the
// engine toward its ~19k create/destroy renderer break. Instead reuse a small
// fixed pool (round-robin, capped) via AudioSource.createOrReplace like uiSounds.
const COIN_CHIME_POOL_SIZE = 4
const coinChimeEntities: Entity[] = []
let coinChimeIndex = 0

function playCoinChime(): void {
  if (coinChimeEntities.length < COIN_CHIME_POOL_SIZE) {
    const e = engine.addEntity()
    Transform.create(e, { position: Vector3.Zero() })
    coinChimeEntities.push(e)
  }
  const entity = coinChimeEntities[coinChimeIndex % coinChimeEntities.length]
  coinChimeIndex = (coinChimeIndex + 1) % COIN_CHIME_POOL_SIZE
  AudioSource.createOrReplace(entity, {
    audioClipUrl: 'assets/sounds/coin.mp3',
    playing: true,
    volume: 0.7,
    loop: false,
    global: true,
  })
}

export function registerUiSystems() {
  if (_registered) return
  _registered = true

  // ── All UI systems consolidated into ONE managed system ──
  const BLESSING_FADE_DURATION = 2.0
  const BLESSING_COIN_COUNT = 6
  const BLESSING_COIN_SOUND_INTERVAL = 0.18
  const BLESSING_FLY_DURATION = 1.2

  registerSystem((dt: number) => {
    // ── Credit line rotation ──
    if (creditsState.nextRoundVisible || creditsState.noScorersVisible) {
      creditsState.lineTimer += dt
      if (creditsState.lineTimer >= CREDIT_LINE_DURATION && creditsState.lineIndex < CREDIT_LINES.length - 1) {
        creditsState.lineTimer = 0
        creditsState.lineIndex++
      }
    } else {
      creditsState.lineTimer = 0
      creditsState.lineIndex = 0
    }

    // ── Blessing timer countdown ──
    if (blessingState.active) {
      blessingState.timer -= dt
      if (blessingState.timer <= 0) {
        // Ritual finished — ask the server to grant it, but DON'T celebrate yet:
        // the reward UI only plays once blessingResult confirms the award was
        // durably committed (a failed/indeterminate transaction used to hide
        // behind an already-played success animation). pedestalSystem owns the
        // response and timeout handling for awaitingResult.
        blessingState.active = false
        blessingState.timer = 0
        blessingState.fadeOut = 1
        blessingState.awaitingResult = true
        blessingState.awaitingSince = Date.now()
        room.send('requestBlessing', { t: 0 })
      }
    }

    // ── Blessing text fade-out ──
    if (blessingState.fadeOut > 0) {
      const next = blessingState.fadeOut - dt / BLESSING_FADE_DURATION
      blessingState.fadeOut = next <= 0.01 ? 0 : next
    }

    // ── Blessing completed: coin sounds + fly animation + auto-dismiss ──
    if (blessingState.completed) {
      const elapsed = (Date.now() - blessingState.completedAt) / 1000

      if (blessingState.alreadyUsed || blessingState.failedMessage) {
        // Text-only popups (already used / ritual failed): no coin celebration.
        if (elapsed > 4) {
          blessingState.completed = false
          blessingState.failedMessage = ''
          blessingState.coinProgress = 0
          blessingState.coinSoundsPlayed = 0
        }
      } else {
        blessingState.coinProgress = Math.min(1, elapsed / BLESSING_FLY_DURATION)

        const soundsDue = Math.min(BLESSING_COIN_COUNT, Math.floor(elapsed / BLESSING_COIN_SOUND_INTERVAL) + 1)
        if (blessingState.coinSoundsPlayed < soundsDue) {
          blessingState.coinSoundsPlayed = soundsDue
          playCoinChime()
        }

        if (elapsed > 4) {
          blessingState.completed = false
          blessingState.coinProgress = 0
          blessingState.coinSoundsPlayed = 0
        }
      }
    }

    // ── Round earnings UI timing ──
    {
      const pending = consumePendingRoundEarnings()
      if (pending) {
        earnedState.pendingLocal = pending
        earnedState.winsFrozen = true
      }

      const creditsShowing = creditsState.nextRoundVisible && !cinematicState.showing
      const wasVisible = earnedState.wasNextRoundVisible

      if (!wasVisible && creditsShowing && earnedState.pendingLocal) {
        clearCinematicSnapshot() // reset scoreboard to live (zero) scores
        earnedState.activeRoundEarnings = earnedState.pendingLocal
        earnedState.pendingLocal = null
        earnedState.visible = true
        earnedState.timer = 0
        earnedState.phase = 'text'
        earnedState.coinsFlyProgress = 0
        earnedState.soundPlayed = false
      }

      if (wasVisible && !creditsShowing && earnedState.visible) {
        earnedState.phase = 'done'
        earnedState.visible = false
        earnedState.activeRoundEarnings = null
      }
      earnedState.wasNextRoundVisible = creditsShowing

      if (earnedState.visible && earnedState.activeRoundEarnings) {
        earnedState.timer += dt
        const earnings = earnedState.activeRoundEarnings!

        if (earnedState.phase === 'text' && earnedState.timer >= EARNED_TEXT_DELAY + EARNED_COIN_DELAY) {
          earnedState.phase = 'coins'
          earnedState.timer = 0
          earnedState.coinSoundsPlayed = 0
          earnedState.coinSoundTimer = 0
          if (!earnedState.soundPlayed) {
            earnedState.soundPlayed = true
            applyDeferredBalance(earnings.newBalance)
            earnedState.winsFrozen = false
            earnedState.displayedWins = null
          }
        } else if (earnedState.phase === 'coins') {
          const totalCoins = earnings.total
          const totalSoundDuration = Math.max(1.0, totalCoins * COIN_SOUND_INTERVAL)
          earnedState.coinSoundTimer += dt
          if (earnedState.coinSoundsPlayed < totalCoins && earnedState.coinSoundTimer >= COIN_SOUND_INTERVAL) {
            earnedState.coinSoundTimer -= COIN_SOUND_INTERVAL
            earnedState.coinSoundsPlayed++
            playCoinChime()
          }
          earnedState.coinsFlyProgress = Math.min(1, earnedState.timer / totalSoundDuration)
          if (earnedState.coinsFlyProgress >= 1) {
            earnedState.phase = 'fly'
            earnedState.timer = 0
          }
        }
      }
    }

    // ── Round-end splash ──
    {
      const now = Date.now()
      for (const [, timer] of engine.getEntitiesWith(CountdownTimer)) {
        if (timer.roundEndTriggered && timer.roundWinnerJson && timer.roundWinnerJson !== splashState.lastRoundWinnerJson) {
          splashState.lastRoundWinnerJson = timer.roundWinnerJson
          splashState.visible = true
          splashState.hideTime = now + SPLASH_DURATION_MS

          try {
            const serverData = JSON.parse(timer.roundWinnerJson) as Array<{ userId?: string; name: string; seconds: number; place?: number }>
            // `place` is the server's shared rank (ties share a place); older payloads fall back to list order.
            splashState.players = serverData.slice(0, 3).map((p, i) => ({
              name: (p.userId ? getKnownPlayerName(p.userId) : null) || p.name,
              seconds: p.seconds,
              place: typeof p.place === 'number' && p.place >= 1 ? p.place : i + 1,
            }))
            splashState.winnerUserId = (serverData.length > 0 && serverData[0].userId) ? serverData[0].userId : null
          } catch {
            splashState.players = []
            splashState.winnerUserId = null
          }

          // Trumpet sound is deferred until cinematic camera starts (cinematicState.showing = true)
        }
        break
      }

      // Play trumpet when cinematic camera starts — only if someone actually scored
      const hasScorers = splashState.players.length > 0 && splashState.players.some(p => p.seconds > 0)
      if (splashState.visible && cinematicState.showing && !splashState.trumpetPlayed && hasScorers) {
        splashState.trumpetPlayed = true
        const trumpet = splashState.trumpetEntity
        if (trumpet) engine.removeEntity(trumpet)
        const t = engine.addEntity()
        Transform.create(t, { position: Vector3.Zero() })
        AudioSource.create(t, {
          audioClipUrl: 'assets/sounds/trumpets.mp3',
          playing: true,
          volume: 0.8,
          loop: false,
          global: true,
        })
        splashState.trumpetEntity = t
      }

      if (splashState.visible && !cinematicState.showing && now >= splashState.hideTime) {
        splashState.visible = false
        splashState.players = []
        splashState.winnerUserId = null
        splashState.trumpetPlayed = false
        const trumpet = splashState.trumpetEntity
        if (trumpet) {
          engine.removeEntity(trumpet)
          splashState.trumpetEntity = null
        }
      }
    }

    // ── Countdown tick (last 10 seconds) ──
    {
      const seconds = getCountdownSeconds()
      if (seconds > 0 && seconds <= 10 && seconds !== countdownState.lastTickSecond) {
        countdownState.lastTickSecond = seconds
        playTickSound()
      }
      if (seconds > 30) countdownState.lastTickSecond = -1
    }

    // ── Server-down detection ──
    {
      serverDownState.sceneLoadElapsed += dt
      if (serverDownState.sceneLoadElapsed >= SERVER_DOWN_GRACE_SEC) {
        const connected = getServerConnectionStatus() === 'Y'
        if (connected) {
          serverDownState.timer = 0
          serverDownState.visible = false
          serverDownState.dismissedAt = 0
        } else {
          serverDownState.timer += dt
          if (serverDownState.timer >= SERVER_DOWN_CONFIRM_SEC) {
            // Only act on the *transition* into visible — previously this
            // branch fired every frame while `visible` stayed true, which
            // slammed every overlay closed on the next frame after the user
            // opened one. Guard with `!serverDownState.visible` so the flip
            // happens once per outage.
            if (serverDownState.dismissedAt === 0 && !serverDownState.visible) {
              serverDownState.visible = true
              closeNonEssentialOverlays()
            } else if (
              serverDownState.dismissedAt !== 0 &&
              !serverDownState.visible &&
              Date.now() - serverDownState.dismissedAt >= SERVER_DOWN_RESHOW_SEC * 1000
            ) {
              serverDownState.visible = true
              serverDownState.dismissedAt = 0
              closeNonEssentialOverlays()
            }
          }
        }
      }
    }

    // ── Key inputs (1=UI scale, 2=toggle music, 4=close overlay) ──
    if (inputSystem.isTriggered(InputAction.IA_ACTION_4, PointerEventType.PET_DOWN)) {
      toggleMusic()
    }

    if (inputSystem.isTriggered(InputAction.IA_ACTION_3, PointerEventType.PET_DOWN)) {
      if (!spectatorState.active && !isMobile()) {
        cycleUIScale()
        flashUIScale()
      }
    }

    if (inputSystem.isTriggered(InputAction.IA_ACTION_6, PointerEventType.PET_DOWN)) {
      let closed = false
      if (getWinConditionOverlayVisible()) { setWinConditionOverlayVisible(false); closed = true }
      if (getLeaderboardOverlayVisible()) { setLeaderboardOverlayVisible(false); closed = true }
      if (closed) { notifyOverlayClosed() }
    }
  })
}

/** Close all pop-up overlays except HUD, death screens, and end-round sequences */
function closeNonEssentialOverlays(): void {
  setWinConditionOverlayVisible(false)
  setLeaderboardOverlayVisible(false)
  popupState.chest = false
  popupState.mailbox = false
  popupState.gravestone = false
  mobileState.scoreboardVisible = false
}
