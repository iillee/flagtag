/**
 * idleFollowSystem.ts — after 30 s of idling the scene opens real spectator mode
 * (menu, WASD/E/F, input lock) on the flag, with the old slow 50 s auto-orbit,
 * wall avoidance, and help-mode click-and-drag. The tutorial flag-cam still lives
 * here: every load (and any later "?" reopen) opens the tutorial with the camera
 * on the flag (see shared/tutorialCam.ts). While the tutorial cam is active the
 * idle timer does not run, so idle-spectator will not start over the help view
 * (or any other camera that already owns the view, or a cinematic / death /
 * dungeon blocker).
 *
 * Exit spectator the usual way (the menu close button). Spectator locks movement,
 * so walking does not return you to first person. The shared orbit / wall-avoidance
 * math stays in flagFollowCam.ts and is still used by the tutorial cam.
 *
 * The VirtualCamera is only cleared when MainCamera still points at ours, so a
 * cinematic, spectator, flyover or interior camera that takes over is left alone.
 */
import {
  engine, Transform, VirtualCamera, MainCamera, InputModifier, inputSystem, InputAction, PlayerIdentityData,
  Raycast, RaycastResult, RaycastQueryType, ColliderLayer, PrimaryPointerInfo, UiCanvasInformation,
  type Entity
} from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'
import { getPlayer } from '@dcl/sdk/players'
import { registerSystem } from './systemManager'
import { Flag, FlagState } from '../shared/components'
import { isPlausibleScenePosition } from '../shared/reportedPosition'
import {
  tickIdleFollow, createIdleFollowState, exceededIdleMove,
  type IdleFollowState
} from '../shared/idleFollow'
import {
  FLAG_FOLLOW, HELP_ORBIT, IDLE_ORBIT, lerpFollowLook, flagFollowCameraPos, flagFollowLookAt,
  advanceOrbitAngle, wallTarget, retainWallSamples, windowedWallTarget, applyWallHysteresis,
  createDampState, dampScale, dampRaise, type V3, type WallSample, type WallTarget, type DampState
} from '../shared/flagFollowCam'
import { idleFollowState, markIdleActivity } from '../gameState/idleFollowState'
import { getTutorialOrbitDrag, endTutorialOrbitDrag, resetTutorialOrbitDrag, cancelTutorialOrbitDrag } from '../gameState/tutorialOrbitState'
import { TUTORIAL_ORBIT_DRAG, tickOrbitDrag, wrapAngle, type OrbitDragResult } from '../shared/tutorialOrbitDrag'
import { applySpectatorOrbit, spectatorOrbitActive, type SpectatorOrbitInput } from '../shared/spectatorOrbit'
import { canStartHelpCam, helpInputLockWanted, helpShouldCloseOnDeath } from '../shared/helpMode'
import { FLAG_BASE_POSITION } from '../shared/constants'
import { adoptHelpCameraEntities, isHelpCameraPrimed, consumeHelpGlideSkip } from './helpCameraPrime'
import { isExplorerChromePoint } from '../shared/tutorialClickIgnore'
import { helpModeState } from '../gameState/helpModeState'
import { isCinematicActive } from '../gameState/cinematicState'
import { cinematicState, splashState, hover, notifyOverlayClosed } from '../ui/uiState'
import { getWinConditionOverlayVisible, setWinConditionOverlayVisible } from '../gameState/overlayState'
import { spectatorState } from '../shared/clientState'
import { isSpectatorMode, isSpectatorTransitioning, enterSpectatorMode } from './spectatorSystem'
import { canEnterIdleSpectator } from '../shared/idleSpectator'
import { getIsInInterior } from './interiorSystem'
import { getRespawnCountdown } from './waterSystem'
import { isLightningRespawning } from './lightningSystem'
import { isGhostDeathRespawning } from './ghostSystem'
import {
  TUTORIAL_CAM, createTutorialCamState, tickTutorialCam, isTutorialCamActive,
  glideProgress, blendPose, horizontalDistance, type TutorialCamState, type CamPose
} from '../shared/tutorialCam'

const INPUT_ACTIONS = [
  InputAction.IA_POINTER, InputAction.IA_PRIMARY, InputAction.IA_SECONDARY,
  InputAction.IA_FORWARD, InputAction.IA_BACKWARD, InputAction.IA_LEFT, InputAction.IA_RIGHT,
  InputAction.IA_JUMP, InputAction.IA_WALK,
  InputAction.IA_ACTION_3, InputAction.IA_ACTION_4, InputAction.IA_ACTION_5, InputAction.IA_ACTION_6
]

let machine: IdleFollowState = createIdleFollowState()
let camEntity = 0 as ReturnType<typeof engine.addEntity>
let lookEntity = 0 as ReturnType<typeof engine.addEntity>
let look: V3 = { x: FLAG_BASE_POSITION.x, y: FLAG_BASE_POSITION.y, z: FLAG_BASE_POSITION.z }
let lastPlayerPos: V3 | null = null
let lastActivityCount = 0

// Tutorial flag-cam state
let tut: TutorialCamState = createTutorialCamState()
let tutStartPose: CamPose = { cam: { x: 0, y: 0, z: 0 }, look: { x: 0, y: 0, z: 1 } }
let tutOutStart: CamPose = tutStartPose
/** Where the player's own view sits relative to the player, so the glide back lands on it. */
let camOffset: V3 = { x: 0, y: 2.5, z: -4 }
let lookOffset: V3 = { x: 0, y: 2.5, z: 6 }
let tutBaseline: V3 | null = null
let lastPose: CamPose | null = null
/** Set when a primed load start should enter hold instead of gliding in from the avatar. */
let helpStartOnHold = false

// Orbit + wall-avoidance state (reset on every enter/exit)
interface RayInfo { entity: Entity; len: number }
interface RayBurst { rays: RayInfo[]; sentAt: number }
let orbitAngle: number = FLAG_FOLLOW.defaultAngle
let orbitDist: number = FLAG_FOLLOW.defaultDist
let clock = 0            // seconds since following began
let nextBurstAt = 0
let burst: RayBurst | null = null
let gotRayResult = false // true once any raycast has come back
let samples: WallSample[] = []
let held: WallTarget = { scale: 1, raise: 0 }
let scaleDamp: DampState = createDampState(1)
let raiseDamp: DampState = createDampState(0)
let fallbackLogged = false

function anyInputPressed(): boolean {
  for (const a of INPUT_ACTIONS) {
    if (inputSystem.isPressed(a)) return true
  }
  return false
}

function getPlayerPos(): V3 | null {
  if (!Transform.has(engine.PlayerEntity)) return null
  const p = Transform.get(engine.PlayerEntity).position
  if (!isPlausibleScenePosition(p.x, p.y, p.z)) return null
  return { x: p.x, y: p.y, z: p.z }
}

function getAvatarPos(userId: string): V3 | null {
  const id = userId.toLowerCase()
  const me = getPlayer()?.userId?.toLowerCase()
  if (me && id === me) return getPlayerPos()
  for (const [entity] of engine.getEntitiesWith(PlayerIdentityData, Transform)) {
    if (PlayerIdentityData.get(entity).address.toLowerCase() === id) {
      const p = Transform.get(entity).position
      if (!isPlausibleScenePosition(p.x, p.y, p.z)) return null
      return { x: p.x, y: p.y, z: p.z }
    }
  }
  return null
}

interface FlagInfo {
  pos: V3
  carried: boolean
  carriedByMe: boolean
}

/** Flag world position, or the carrier's position when it's carried. */
function getFlagInfo(): FlagInfo | null {
  for (const [entity, flag] of engine.getEntitiesWith(Flag, Transform)) {
    if (flag.state === FlagState.Carried && flag.carrierPlayerId) {
      const me = getPlayer()?.userId?.toLowerCase()
      const byMe = !!me && flag.carrierPlayerId.toLowerCase() === me
      const carrierPos = getAvatarPos(flag.carrierPlayerId)
      if (carrierPos) return { pos: carrierPos, carried: true, carriedByMe: byMe }
    }
    const p = Transform.get(entity).position
    if (!isPlausibleScenePosition(p.x, p.y, p.z)) return null
    return { pos: { x: p.x, y: p.y, z: p.z }, carried: flag.state === FlagState.Carried, carriedByMe: false }
  }
  return null
}

function isLocalPlayerDead(): boolean {
  return getRespawnCountdown() > 0 || isLightningRespawning() || isGhostDeathRespawning()
}

/** Same overlay teardown as the tutorial red X (no click sound). */
function closeHelpOverlay(): void {
  if (!getWinConditionOverlayVisible()) return
  setWinConditionOverlayVisible(false)
  hover.closeWinCondition = false
  notifyOverlayClosed()
}

function isBlocked(): boolean {
  return (
    isCinematicActive() ||
    cinematicState.fadeOpacity > 0 ||
    cinematicState.showing ||
    // Title splash (skipped on load; still blocked if it is ever shown again).
    cinematicState.titleSplashVisible ||
    splashState.visible ||
    isSpectatorMode() ||
    spectatorState.active ||
    isSpectatorTransitioning() ||
    getIsInInterior() ||
    isLocalPlayerDead()
  )
}

function ensureEntities(): void {
  if (camEntity) return
  const primed = adoptHelpCameraEntities()
  if (primed) {
    camEntity = primed.camEntity
    lookEntity = primed.lookEntity
    return
  }
  lookEntity = engine.addEntity()
  Transform.create(lookEntity, { position: Vector3.create(0, 0, 0) })
  camEntity = engine.addEntity()
  Transform.create(camEntity, { position: Vector3.create(0, 0, 0) })
  VirtualCamera.create(camEntity, {
    lookAtEntity: lookEntity,
    defaultTransition: { transitionMode: VirtualCamera.Transition.Speed(IDLE_ORBIT.camTransitionSpeed) }
  })
}

// ── Wall avoidance: async raycasts from the look point toward the desired camera ──
// Each burst fires several rays (current orbit angle + look-aheads up to a few seconds) with
// CL_PHYSICS, reads their RaycastResult on later frames, and feeds the closest hit through a
// short min-window + hysteresis so the target itself doesn't jitter. Scale and raise then
// SmoothDamp toward that target (about 2 s in, 3.5 s out) with no first-result snap.

/** During the tutorial, click-drag can raise/lower the camera; idle follow stays at the default. */
function orbitHeightNow(): number {
  return isTutorialCamActive(tut) ? getTutorialOrbitDrag().height : FLAG_FOLLOW.defaultHeight
}

function resetHelpOrbit(): void {
  resetOrbit()
  orbitDist = HELP_ORBIT.defaultDist
  resetTutorialOrbitDrag(HELP_ORBIT.defaultHeight)
}

function attachHelpCamera(): void {
  if (!camEntity) return
  try {
    if (MainCamera.has(engine.CameraEntity)) {
      MainCamera.getMutable(engine.CameraEntity).virtualCameraEntity = camEntity
    } else {
      MainCamera.create(engine.CameraEntity, { virtualCameraEntity: camEntity })
    }
  } catch (_e) { /* camera entity may not have MainCamera on mobile */ }
}

function desiredCam(angle: number): V3 {
  return flagFollowCameraPos(look, angle, orbitDist, orbitHeightNow())
}

function removeBurst(): void {
  if (!burst) return
  for (const r of burst.rays) {
    try { engine.removeEntity(r.entity) } catch (_e) { /* already gone */ }
  }
  burst = null
}

function fireBurst(): void {
  const origin = flagFollowLookAt(look)
  const rays: RayInfo[] = []
  const angles = [orbitAngle]
  for (let i = 1; i <= IDLE_ORBIT.lookAheadSamples; i++) {
    angles.push(advanceOrbitAngle(orbitAngle, IDLE_ORBIT.lookAheadSec * (i / IDLE_ORBIT.lookAheadSamples)))
  }
  for (const a of angles) {
    const cam = desiredCam(a)
    const dx = cam.x - origin.x
    const dy = cam.y - origin.y
    const dz = cam.z - origin.z
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz)
    if (!(len > 0.5)) continue
    const entity = engine.addEntity()
    Transform.create(entity, { position: Vector3.create(origin.x, origin.y, origin.z) })
    Raycast.create(entity, {
      direction: { $case: 'globalDirection', globalDirection: Vector3.create(dx / len, dy / len, dz / len) },
      maxDistance: len,
      queryType: RaycastQueryType.RQT_HIT_FIRST,
      collisionMask: ColliderLayer.CL_PHYSICS,
      continuous: false
    })
    rays.push({ entity, len })
  }
  burst = rays.length > 0 ? { rays, sentAt: clock } : null
}

function updateWallAvoidance(dt: number): void {
  clock += dt

  if (burst) {
    const results = burst.rays.map((r) => RaycastResult.getOrNull(r.entity))
    if (results.every((r) => !!r)) {
      let s = 1
      let up = 0
      burst.rays.forEach((ray, i) => {
        const res = results[i]!
        let hit: number | null = null
        for (const h of res.hits) {
          if (hit === null || h.length < hit) hit = h.length
        }
        const wt = wallTarget(ray.len, [hit])
        s = Math.min(s, wt.scale)
        up = Math.max(up, wt.raise)
      })
      gotRayResult = true
      samples.push({ scale: s, raise: up, at: clock })
      samples = retainWallSamples(samples, clock)
      const filtered = windowedWallTarget(samples, clock)
      if (filtered) held = applyWallHysteresis(held, filtered)
      removeBurst()
    } else if (clock - burst.sentAt > IDLE_ORBIT.rayTimeoutSec) {
      removeBurst() // no answer — drop it and try again next interval
    }
  }

  if (!burst && clock >= nextBurstAt) {
    fireBurst()
    nextBurstAt = clock + IDLE_ORBIT.rayIntervalSec
  }

  // Raycasts never answered: fall back to a closer, higher (more top-down) pose.
  if (!gotRayResult && clock > IDLE_ORBIT.noResultFallbackSec) {
    if (!fallbackLogged) {
      fallbackLogged = true
      console.log('[IdleFollow] no raycast results; using fixed fallback camera offset')
    }
    held = applyWallHysteresis(held, { scale: IDLE_ORBIT.fallbackScale, raise: IDLE_ORBIT.fallbackRaise })
  }

  dampScale(scaleDamp, held.scale, dt)
  dampRaise(raiseDamp, held.raise, dt)
}

function resetOrbit(): void {
  removeBurst()
  orbitAngle = FLAG_FOLLOW.defaultAngle
  orbitDist = FLAG_FOLLOW.defaultDist
  clock = 0
  nextBurstAt = 0
  gotRayResult = false
  samples = []
  held = { scale: 1, raise: 0 }
  scaleDamp = createDampState(1)
  raiseDamp = createDampState(0)
  fallbackLogged = false
}

/** The orbit pose: wall-avoiding scale/raise applied to the slow orbit around `look`. */
function orbitPose(): CamPose {
  const cam = flagFollowCameraPos(
    look,
    orbitAngle,
    orbitDist * scaleDamp.value,
    orbitHeightNow() * scaleDamp.value + raiseDamp.value
  )
  return { cam, look: flagFollowLookAt(look) }
}

function setPose(p: CamPose): void {
  Transform.getMutable(camEntity).position = Vector3.create(p.cam.x, p.cam.y, p.cam.z)
  Transform.getMutable(lookEntity).position = Vector3.create(p.look.x, p.look.y, p.look.z)
  lastPose = p
}

function applyPose(): void {
  setPose(orbitPose())
}

/** Clear OUR virtual camera only (never someone else's). */
function releaseCamera(): void {
  try {
    const mc = MainCamera.getOrNull(engine.CameraEntity)
    if (mc && mc.virtualCameraEntity === camEntity) {
      MainCamera.getMutable(engine.CameraEntity).virtualCameraEntity = undefined as any
    }
  } catch (_e) { /* camera entity may not have MainCamera on mobile */ }
}

function enterFollow(target: V3): boolean {
  try {
    ensureEntities()
    look = { x: target.x, y: target.y, z: target.z }
    resetOrbit()
    applyPose()
    MainCamera.getMutable(engine.CameraEntity).virtualCameraEntity = camEntity
    idleFollowState.active = true
    // Tutorial carousel open? Tuck it away (the "?" buttons reopen it) so the player sees the flag.
    if (getWinConditionOverlayVisible()) {
      setWinConditionOverlayVisible(false)
      hover.closeWinCondition = false
      notifyOverlayClosed()
      lastActivityCount = idleFollowState.activityCount // our own close isn't player input
    }
    console.log('[IdleFollow] following the flag')
    return true
  } catch (e) {
    console.error('[IdleFollow] enter failed:', e)
    idleFollowState.active = false
    resetOrbit()
    releaseCamera()
    return false
  }
}

function exitFollow(reason: 'input' | 'block' | 'stolen' | 'error'): void {
  idleFollowState.active = false
  resetOrbit()
  if (reason !== 'stolen') releaseCamera()
  console.log(`[IdleFollow] ended (${reason})`)
}

// ── Tutorial flag-cam ──

function readSpectatorOrbitInput(): SpectatorOrbitInput {
  return {
    left: inputSystem.isPressed(InputAction.IA_LEFT),
    right: inputSystem.isPressed(InputAction.IA_RIGHT),
    forward: inputSystem.isPressed(InputAction.IA_FORWARD),
    backward: inputSystem.isPressed(InputAction.IA_BACKWARD),
    primary: inputSystem.isPressed(InputAction.IA_PRIMARY),
    secondary: inputSystem.isPressed(InputAction.IA_SECONDARY)
  }
}

/** True while we have locked avatar movement for help mode. */
let helpInputLocked = false

function setHelpInputLock(on: boolean): void {
  applyHelpInputLock(on)
  helpModeState.active = helpInputLocked // ability systems (E / F) read this
}

function applyHelpInputLock(on: boolean): void {
  if (helpInputLocked === on) return
  // Never steal or drop spectator's own modifier.
  if (!on && (isSpectatorMode() || spectatorState.active)) {
    helpInputLocked = false
    return
  }
  try {
    if (on) {
      InputModifier.createOrReplace(engine.PlayerEntity, {
        mode: InputModifier.Mode.Standard({ disableAll: true })
      })
      helpInputLocked = true
    } else if (InputModifier.has(engine.PlayerEntity)) {
      InputModifier.deleteFrom(engine.PlayerEntity)
      helpInputLocked = false
    } else {
      helpInputLocked = false
    }
  } catch (_e) {
    helpInputLocked = false
  }
}

/**
 * Lock avatar movement while help is up and we own (or are waiting to own) the
 * camera. Always released on close, during the glide back, on death / cinematic
 * / spectator, after a stolen camera, and after the 3-minute cap.
 */
function helpShouldLockInput(): boolean {
  return helpInputLockWanted({
    overlayVisible: getWinConditionOverlayVisible(),
    blocked: isBlocked(),
    spectator: isSpectatorMode() || spectatorState.active,
    camPhase: tut.phase
  })
}

function syncHelpInputLock(): void {
  setHelpInputLock(helpShouldLockInput())
}

/** Camera pose of the player's own view, and its offsets from the avatar (for the glide back). */
function capturePlayerView(playerPos: V3, useRealCamera: boolean): CamPose {
  let camPos: V3 = { x: playerPos.x, y: playerPos.y + 2.5, z: playerPos.z }
  let fwd: V3 = { x: 0, y: 0, z: 1 }
  const rotSource = useRealCamera && Transform.has(engine.CameraEntity) ? engine.CameraEntity : engine.PlayerEntity
  if (Transform.has(rotSource)) {
    const f = Vector3.rotate(Vector3.Forward(), Transform.get(rotSource).rotation)
    if (Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.z)) fwd = { x: f.x, y: f.y, z: f.z }
  }
  const behind: V3 = { x: playerPos.x - fwd.x * 4, y: playerPos.y + 2.5, z: playerPos.z - fwd.z * 4 }
  camPos = behind
  if (useRealCamera && Transform.has(engine.CameraEntity)) {
    const cp = Transform.get(engine.CameraEntity).position
    const dx = cp.x - playerPos.x, dy = cp.y - playerPos.y, dz = cp.z - playerPos.z
    const near = Math.sqrt(dx * dx + dy * dy + dz * dz) < 40
    if (near && (cp.x !== 0 || cp.y !== 0 || cp.z !== 0)) camPos = { x: cp.x, y: cp.y, z: cp.z }
  }
  return {
    cam: camPos,
    look: { x: camPos.x + fwd.x * 10, y: camPos.y + fwd.y * 10, z: camPos.z + fwd.z * 10 }
  }
}

function startTutorialCam(info: FlagInfo, playerPos: V3): boolean {
  try {
    ensureEntities()
    const fromIdle = machine.phase === 'following' && !!lastPose
    // The player's own view is where the glide back lands (the real camera when we're not already
    // on the idle camera, otherwise a spot just behind the avatar).
    const view = capturePlayerView(playerPos, !fromIdle)
    camOffset = { x: view.cam.x - playerPos.x, y: view.cam.y - playerPos.y, z: view.cam.z - playerPos.z }
    lookOffset = { x: view.look.x - playerPos.x, y: view.look.y - playerPos.y, z: view.look.z - playerPos.z }
    tutStartPose = fromIdle && lastPose ? { cam: lastPose.cam, look: lastPose.look } : view

    const skipGlide = consumeHelpGlideSkip()
    resetHelpOrbit()
    if (skipGlide) {
      // Already on the primed help orbit at the flag base. Keep that look and
      // retarget smoothly when the live flag position is known.
      look = { x: FLAG_BASE_POSITION.x, y: FLAG_BASE_POSITION.y, z: FLAG_BASE_POSITION.z }
      applyPose()
      helpStartOnHold = true
    } else {
      look = { x: info.pos.x, y: info.pos.y, z: info.pos.z }
      // Start the orbit on the player's side of the flag so the glide reads as "from you, to the flag".
      const a = Math.atan2(playerPos.x - look.x, playerPos.z - look.z)
      orbitAngle = Number.isFinite(a) ? (a + Math.PI * 2) % (Math.PI * 2) : FLAG_FOLLOW.defaultAngle
      setPose(tutStartPose)
      helpStartOnHold = false
    }
    if (!fromIdle) attachHelpCamera()
    // Idle follow (if it was running) hands over to the tutorial cam.
    machine.phase = 'watching'
    machine.idleSec = 0
    idleFollowState.active = false
    tutBaseline = playerPos
    resetTutorialOrbitDrag(HELP_ORBIT.defaultHeight)
    console.log('[TutorialCam] started' + (fromIdle ? ' (from idle follow)' : ''))
    return true
  } catch (e) {
    console.error('[TutorialCam] start failed, using the normal camera:', e)
    resetOrbit()
    releaseCamera()
    return false
  }
}

function finishTutorialCam(why: string, release: boolean): void {
  if (release) releaseCamera() // clears MainCamera only while it still points at OUR camera
  resetOrbit()
  endTutorialOrbitDrag()
  resetTutorialOrbitDrag()
  syncCamTransition(false)
  setHelpInputLock(false)
  tutBaseline = null
  machine.phase = 'watching'
  machine.idleSec = 0
  console.log(`[TutorialCam] ended (${why})`)
}

function readPrimaryPointer(): { screenCoordinates?: { x: number; y: number }; screenDelta?: { x: number; y: number } } | null {
  const root = PrimaryPointerInfo.getOrNull(engine.RootEntity)
  if (root) return root
  for (const [, info] of engine.getEntitiesWith(PrimaryPointerInfo)) return info
  return null
}

/**
 * Apply click-and-drag orbit while the tutorial flag-cam is up.
 * Uses PrimaryPointerInfo.screenDelta when the explorer reports it, and falls back
 * to screen-coordinate differences (needed on some touch paths). A press on a
 * tutorial button never calls beginTutorialOrbitDrag, so those clicks do not orbit.
 */
function tickTutorialPointerOrbit(dt: number): OrbitDragResult {
  const s = getTutorialOrbitDrag()
  const pointerDown = inputSystem.isPressed(InputAction.IA_POINTER)
  const canvas = UiCanvasInformation.getOrNull(engine.RootEntity)
  const canvasW = canvas && canvas.width > 0 ? canvas.width : 1920
  const canvasH = canvas && canvas.height > 0 ? canvas.height : 1080
  let dx = 0
  let dy = 0
  let x: number | undefined
  let y: number | undefined
  const info = readPrimaryPointer()
  if (info) {
    if (info.screenCoordinates) {
      x = info.screenCoordinates.x
      y = info.screenCoordinates.y
    }
    const delta = info.screenDelta
    if (delta && (delta.x !== 0 || delta.y !== 0)) {
      dx = delta.x
      dy = delta.y
    }
    // Prefer the larger of screenDelta vs coordinate difference so a small or
    // frame-scaled delta is not used when the pointer clearly moved further.
    // Never add the two (that would double-count).
    if (s.sampled && x !== undefined && y !== undefined) {
      const cdx = x - s.lastX
      const cdy = y - s.lastY
      if (Math.hypot(cdx, cdy) > Math.hypot(dx, dy) * 1.05) {
        dx = cdx
        dy = cdy
      }
    }
  }
  // Clicks on the Explorer sidebar or chat must not start an orbit drag.
  if (s.held && !s.dragging && x !== undefined && y !== undefined && isExplorerChromePoint(x, y, canvasW, canvasH)) {
    cancelTutorialOrbitDrag()
    return { yawDelta: 0, height: s.height, dragged: false, autoOrbit: true, clickClose: false }
  }
  return tickOrbitDrag(s, { dt, pointerDown, canvasW, canvasH, dx, dy, x, y })
}

/** True while VirtualCamera is on the short drag transition (vs the normal auto-orbit speed). */
let camTransitionIsDrag = false

function syncCamTransition(dragging: boolean): void {
  if (!camEntity || camTransitionIsDrag === dragging) return
  try {
    const cam = VirtualCamera.getMutable(camEntity)
    cam.defaultTransition = dragging
      ? { transitionMode: VirtualCamera.Transition.Time(TUTORIAL_ORBIT_DRAG.dragTransitionSec) }
      : { transitionMode: VirtualCamera.Transition.Speed(IDLE_ORBIT.camTransitionSpeed) }
    camTransitionIsDrag = dragging
  } catch (_e) {
    /* camera entity not ready */
  }
}

/** Returns true while the tutorial cam owns the camera this frame (idle follow is then skipped). */
function runTutorialCam(dt: number, playerPos: V3 | null, info: FlagInfo | null): boolean {
  const overlay = getWinConditionOverlayVisible()
  const wasActive = isTutorialCamActive(tut)
  if (!wasActive && !overlay && !tut.latched) return false // nothing to do (hot path)
  try {
    const mc = MainCamera.getOrNull(engine.CameraEntity)
    const stolen = wasActive && (!mc || mc.virtualCameraEntity !== camEntity)

    const ev = tickTutorialCam(tut, {
      dt,
      overlayVisible: overlay,
      blocked: isBlocked(),
      // Holding the flag yourself is fine: the orbit circles the avatar that carries it.
      hasFlag: canStartHelpCam(!!info, !!playerPos),
      stolen
    })

    if (ev === 'start') {
      if (!info || !playerPos || !startTutorialCam(info, playerPos)) {
        // Missing target: wait and try again next frame. Latch only if start() itself failed.
        // The primed VirtualCamera stays attached so the avatar view does not return.
        tut.phase = 'off'
        if (info && playerPos) tut.latched = true
        return isHelpCameraPrimed()
      }
      if (helpStartOnHold) {
        tut.phase = 'hold'
        helpStartOnHold = false
      }
    } else if (ev === 'restart') {
      if (lastPose) tutStartPose = { cam: lastPose.cam, look: lastPose.look }
    } else if (ev === 'out') {
      if (lastPose) tutOutStart = { cam: lastPose.cam, look: lastPose.look }
    } else if (ev === 'end-done') {
      finishTutorialCam('done', true)
      return false
    } else if (ev === 'end-block') {
      finishTutorialCam('blocked', true)
      return false
    } else if (ev === 'end-stolen') {
      finishTutorialCam('stolen', false)
      return false
    }

    if (!isTutorialCamActive(tut)) return false
    if (!playerPos) return true

    // Track a moving flag/carrier; keep the last look point if it vanishes briefly.
    if (info) look = lerpFollowLook(look, info.pos, dt)
    const drag = tickTutorialPointerOrbit(dt)
    if (drag.dragged) markIdleActivity()
    const keys = readSpectatorOrbitInput()
    const steered = spectatorOrbitActive(keys)
    if (steered) {
      markIdleActivity()
      const d = getTutorialOrbitDrag()
      const next = applySpectatorOrbit(
        { angle: orbitAngle, dist: orbitDist, height: d.height },
        keys,
        dt,
        { minHeight: TUTORIAL_ORBIT_DRAG.minHeight, maxHeight: TUTORIAL_ORBIT_DRAG.maxHeight }
      )
      orbitAngle = next.angle
      orbitDist = next.dist
      d.height = next.height
    }
    syncCamTransition(drag.dragged || steered)
    if (drag.autoOrbit && !steered) orbitAngle = advanceOrbitAngle(orbitAngle, dt)
    if (drag.yawDelta) orbitAngle = wrapAngle(orbitAngle + drag.yawDelta)
    updateWallAvoidance(dt)
    const orbit = orbitPose()
    let pose: CamPose
    if (tut.phase === 'out') {
      const back: CamPose = {
        cam: { x: playerPos.x + camOffset.x, y: playerPos.y + camOffset.y, z: playerPos.z + camOffset.z },
        look: { x: playerPos.x + lookOffset.x, y: playerPos.y + lookOffset.y, z: playerPos.z + lookOffset.z }
      }
      pose = blendPose(tutOutStart, back, glideProgress(tut))
    } else if (tut.phase === 'in') {
      pose = blendPose(tutStartPose, orbit, glideProgress(tut))
    } else {
      pose = orbit
    }
    setPose(pose)
    machine.phase = 'watching'
    machine.idleSec = 0
    syncHelpInputLock()
    return true
  } catch (e) {
    console.error('[TutorialCam] system error, ending:', e)
    tut.phase = 'off'
    tut.latched = overlay
    finishTutorialCam('error', true)
    return false
  }
}

function idleFollowSystem(dt: number): void {
  try {
    if (helpShouldCloseOnDeath({
      overlayVisible: getWinConditionOverlayVisible(),
      dead: isLocalPlayerDead(),
    })) {
      closeHelpOverlay()
    }
    const playerPos = getPlayerPos()
    let moved = false
    if (playerPos && lastPlayerPos) {
      moved = exceededIdleMove(
        playerPos.x - lastPlayerPos.x,
        playerPos.y - lastPlayerPos.y,
        playerPos.z - lastPlayerPos.z
      )
    }
    if (playerPos) lastPlayerPos = playerPos

    const flagInfo = getFlagInfo()
    const flag = flagInfo ? flagInfo.pos : null
    const blocked = isBlocked() || !playerPos
    const uiActivity = idleFollowState.activityCount !== lastActivityCount
    lastActivityCount = idleFollowState.activityCount

    // The tutorial flag-cam (tutorial open) owns the camera; idle follow waits until it is over.
    if (runTutorialCam(dt, playerPos, flagInfo)) return
    syncHelpInputLock()

    const ev = tickIdleFollow(machine, {
      dt,
      hasInput: anyInputPressed() || uiActivity,
      moved,
      blocked,
      hasFlag: !!flag
    })

    if (ev === 'enter') {
      // Open real spectator instead of the old idle-only follow camera.
      const mc = MainCamera.getOrNull(engine.CameraEntity)
      const cameraOwned = !!(mc && mc.virtualCameraEntity)
      if (!flag || !canEnterIdleSpectator({
        alreadySpectating: isSpectatorMode() || spectatorState.active,
        cameraOwned,
        blocked
      })) {
        // Flag missing or the camera is busy — go back to watching and keep the
        // idle clock so a later tick can retry, rather than waiting another 30 s.
        machine.phase = 'watching'
        idleFollowState.active = false
        return
      }
      try {
        enterSpectatorMode({ fromIdle: true })
        machine.phase = 'watching'
        machine.idleSec = 0
        idleFollowState.active = false
        console.log('[IdleFollow] entered spectator mode')
      } catch (e) {
        console.error('[IdleFollow] spectator enter failed:', e)
        machine.phase = 'watching'
        idleFollowState.active = false
      }
      return
    }
    if (ev === 'exit-input') {
      exitFollow('input')
      return
    }
    if (ev === 'exit-block') {
      // A cinematic/spectator/interior camera has taken (or is about to take) over.
      // releaseCamera() is a no-op if MainCamera no longer points at us.
      exitFollow('block')
      return
    }

    if (machine.phase !== 'following') return

    // Someone else took the camera: stay out of their way.
    const mc = MainCamera.getOrNull(engine.CameraEntity)
    if (!mc || mc.virtualCameraEntity !== camEntity) {
      machine.phase = 'watching'
      machine.idleSec = 0
      exitFollow('stolen')
      return
    }

    // Track a moving flag/carrier; keep the last look point if it vanishes briefly.
    if (flag) look = lerpFollowLook(look, flag, dt)
    orbitAngle = advanceOrbitAngle(orbitAngle, dt)
    updateWallAvoidance(dt)
    applyPose()
  } catch (e) {
    console.error('[IdleFollow] system error, ending:', e)
    machine.phase = 'watching'
    machine.idleSec = 0
    if (idleFollowState.active) exitFollow('error')
  }
}

export function isIdleFollowActive(): boolean {
  return machine.phase === 'following'
}

export function setupIdleFollowSystem(): void {
  machine = createIdleFollowState()
  lastPlayerPos = null
  lastActivityCount = idleFollowState.activityCount
  tut = createTutorialCamState()
  tutBaseline = null
  lastPose = null
  helpStartOnHold = false
  if (isHelpCameraPrimed()) {
    ensureEntities()
    look = { x: FLAG_BASE_POSITION.x, y: FLAG_BASE_POSITION.y, z: FLAG_BASE_POSITION.z }
    resetHelpOrbit()
    applyPose()
    attachHelpCamera()
  } else {
    resetOrbit()
    resetTutorialOrbitDrag()
  }
  idleFollowState.active = false
  setHelpInputLock(false)
  registerSystem(idleFollowSystem)
}