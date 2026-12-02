import {
  engine, Transform, inputSystem, InputAction,
  GltfContainer, AudioSource,
  VirtualCamera, MainCamera, InputModifier, pointerEventsSystem,
  PlayerIdentityData, Raycast, RaycastResult, RaycastQueryType, ColliderLayer,
  PrimaryPointerInfo, UiCanvasInformation, type Entity
} from '@dcl/sdk/ecs'
import { Vector3, Quaternion } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { setIdleMusicActive } from './musicSetup'

import { spectatorState, type SpectatorMode } from '../shared/clientState'
import { registerSystem } from './systemManager'
import { Flag, FlagState } from '../shared/components'
import { getPlayersWithHoldTimes, getCurrentFlagCarrierUserId } from '../gameState/flagHoldTime'
import {
  FLAG_FOLLOW, IDLE_ORBIT, spectatorOpeningOrbit, lerpFollowLook, flagFollowCameraPos, flagFollowLookAt,
  advanceOrbitAngle, wallTarget, retainWallSamples, windowedWallTarget, applyWallHysteresis,
  createDampState, dampScale, dampRaise, type V3, type WallSample, type WallTarget, type DampState
} from '../shared/flagFollowCam'
import { applySpectatorOrbit, spectatorOrbitActive, type SpectatorOrbitInput } from '../shared/spectatorOrbit'
import {
  TUTORIAL_ORBIT_DRAG, tickOrbitDrag, wrapAngle, createTutorialOrbitDragState,
  beginOrbitDrag, endOrbitDrag, type TutorialOrbitDragState, type OrbitDragResult
} from '../shared/tutorialOrbitDrag'
import { idleSpectatorShouldAutoOrbit, idleSpectatorKeyExit, idleSpectatorShouldExit } from '../shared/idleSpectator'

// ── Constants ──
const CASTLE_CENTER = Vector3.create(372.75, 59, 349.5)

// ── Follow-orbit State ──
let followAngle: number = FLAG_FOLLOW.defaultAngle
let followDist: number = FLAG_FOLLOW.defaultDist
let followHeight: number = FLAG_FOLLOW.defaultHeight
let followLookX = 256
let followLookY = 10
let followLookZ = 256

/** True when spectator was opened by the 30 s idle timer (slow auto-orbit + wall avoidance). */
let fromIdle = false
let idlePointerDown = false
let drag: TutorialOrbitDragState = createTutorialOrbitDragState()

// Wall avoidance (same math as the help / old idle orbit; only used while fromIdle in flag mode)
let wallClock = 0
let nextBurstAt = 0
let burst: { rays: { entity: Entity; len: number }[]; sentAt: number } | null = null
let gotRayResult = false
let samples: WallSample[] = []
let held: WallTarget = { scale: 1, raise: 0 }
let scaleDamp: DampState = createDampState(1)
let raiseDamp: DampState = createDampState(0)
let fallbackLogged = false
let camTransitionIsDrag = false

// ── Entities ──
let spectatorCamEntity: ReturnType<typeof engine.addEntity>
let lookTargetEntity: ReturnType<typeof engine.addEntity>
let binocularsSoundEntity: ReturnType<typeof engine.addEntity> | null = null

let exitGracePeriod = 0

function playBinocularsSound() {
  if (!binocularsSoundEntity) {
    binocularsSoundEntity = engine.addEntity()
    Transform.create(binocularsSoundEntity, { position: Vector3.create(0, 0, 0) })
    AudioSource.create(binocularsSoundEntity, {
      audioClipUrl: 'assets/sounds/binoculars.mp3',
      playing: false, loop: false, volume: 1.0, global: true
    })
  }
  AudioSource.createOrReplace(binocularsSoundEntity, {
    audioClipUrl: 'assets/sounds/binoculars.mp3',
    playing: true, loop: false, volume: 1, global: true
  })
}

export function isSpectatorMode(): boolean {
  return spectatorState.active
}

export function isSpectatorTransitioning(): boolean {
  return exitGracePeriod > 0
}

/** True when the current spectator session was started by the idle timer. */
export function isIdleSpectator(): boolean {
  return spectatorState.active && fromIdle
}

// ── Scope placement helper ──
function createScope(pos: { x: number; y: number; z: number }, rotY: number) {
  const entity = engine.addEntity()
  Transform.create(entity, {
    position: Vector3.create(pos.x, pos.y, pos.z),
    scale: Vector3.create(4.5, 4.5, 4.5),
    rotation: Quaternion.fromEulerDegrees(0, rotY, 0)
  })
  GltfContainer.create(entity, {
    src: 'assets/models/scope.glb',
    visibleMeshesCollisionMask: 3,
    invisibleMeshesCollisionMask: 0
  })
  pointerEventsSystem.onPointerDown(
    { entity, opts: { button: InputAction.IA_POINTER, hoverText: 'Spectate', maxDistance: 12 } },
    () => { if (!spectatorState.active) { playBinocularsSound(); enterSpectatorMode() } }
  )
}

export function setupSpectator() {
  // Place scopes
  createScope({ x: 337.1, y: 60.1, z: 387.3 }, 180)
  createScope({ x: 350.7, y: 65.1, z: 393.8 }, 300)
  createScope({ x: 381.7, y: 95.1, z: 397.9 }, 0)
  createScope({ x: 372, y: 65.1, z: 309.6 }, 0)

  // Look-at target entity
  lookTargetEntity = engine.addEntity()
  Transform.create(lookTargetEntity, { position: Vector3.create(CASTLE_CENTER.x, CASTLE_CENTER.y, CASTLE_CENTER.z) })

  // Virtual camera
  spectatorCamEntity = engine.addEntity()
  Transform.create(spectatorCamEntity, { position: Vector3.create(378, 128, 350) })
  VirtualCamera.create(spectatorCamEntity, {
    lookAtEntity: lookTargetEntity,
    defaultTransition: { transitionMode: VirtualCamera.Transition.Speed(50.0) }
  })

  registerSystem(spectatorMovementSystem)
}

function resetIdleOrbitAid(): void {
  removeBurst()
  wallClock = 0
  nextBurstAt = 0
  gotRayResult = false
  samples = []
  held = { scale: 1, raise: 0 }
  scaleDamp = createDampState(1)
  raiseDamp = createDampState(0)
  fallbackLogged = false
  camTransitionIsDrag = false
  drag = createTutorialOrbitDragState(followHeight)
}

/**
 * Open spectator mode (menu, WASD/E/F, input lock). Pass `{ fromIdle: true }` when
 * the 30 s idle timer starts it — the camera then auto-orbits the flag like the
 * old idle follow, with wall avoidance and click-and-drag. A short click or any
 * keystroke exits and restores control. Scope clicks omit that flag so the view
 * stays player-steered only (drag still works; exit is the close button).
 */
export function enterSpectatorMode(opts?: { fromIdle?: boolean }) {
  spectatorState.active = true
  spectatorState.mode = 'flag'
  spectatorState.followPlayerId = null
  spectatorState.followPlayerName = ''
  spectatorState.playerPickerOpen = false
  fromIdle = !!opts?.fromIdle
  idlePointerDown = false
  if (fromIdle) setIdleMusicActive(true)
  else setIdleMusicActive(false)

  // Reset follow-orbit
  followAngle = FLAG_FOLLOW.defaultAngle
  const opening = spectatorOpeningOrbit(fromIdle)
  followDist = opening.dist
  followHeight = opening.height
  followLookX = 256; followLookY = 10; followLookZ = 256
  resetIdleOrbitAid()

  // Point look target at castle initially
  const lt = Transform.getMutable(lookTargetEntity)
  lt.position = Vector3.create(CASTLE_CENTER.x, CASTLE_CENTER.y, CASTLE_CENTER.z)

  syncCamTransition(false)
  updateCamTransform()
  MainCamera.getMutable(engine.CameraEntity).virtualCameraEntity = spectatorCamEntity
  InputModifier.createOrReplace(engine.PlayerEntity, {
    mode: InputModifier.Mode.Standard({ disableAll: true })
  })
}

/** Switch spectator mode (called from UI) */
export function setSpectatorMode(mode: SpectatorMode) {
  if (!spectatorState.active) return
  spectatorState.mode = mode
  spectatorState.playerPickerOpen = false

  if (mode === 'player') {
    spectatorState.playerPickerOpen = true
    // Auto-select flag carrier if any
    const carrier = getCurrentFlagCarrierUserId()
    if (carrier) {
      const players = getPlayersWithHoldTimes()
      const p = players.find(pl => pl.userId.toLowerCase() === carrier.toLowerCase())
      if (p) {
        spectatorState.followPlayerId = p.userId
        spectatorState.followPlayerName = p.name
        spectatorState.playerPickerOpen = false
      }
    }
  }
  updateCamTransform()
}

/** Select a player to follow (called from UI) */
export function selectFollowPlayer(userId: string, name: string) {
  spectatorState.followPlayerId = userId
  spectatorState.followPlayerName = name
  spectatorState.playerPickerOpen = false
}

export function exitSpectatorMode(opts?: { handoff?: boolean }) {
  if (!spectatorState.active) return
  const wasIdle = fromIdle
  spectatorState.active = false
  spectatorState.playerPickerOpen = false
  fromIdle = false
  if (wasIdle) setIdleMusicActive(false)
  if (drag.held) endOrbitDrag(drag)
  resetIdleOrbitAid()
  // A handoff into help must not leave the 1s exit grace, which blocks the tutorial camera.
  exitGracePeriod = opts?.handoff ? 0 : 1.0

  try {
    MainCamera.getMutable(engine.CameraEntity).virtualCameraEntity = undefined as any
  } catch (_e) { /* camera entity may not have MainCamera on mobile */ }
  try {
    if (InputModifier.has(engine.PlayerEntity)) {
      InputModifier.deleteFrom(engine.PlayerEntity)
    }
  } catch (_e) { /* guard against missing component */ }
}

/** Pointer went down on the spectator drag catcher (not a HUD or menu button). */
export function beginSpectatorOrbitDrag(x: number = 0, y: number = 0): void {
  if (!spectatorState.active) return
  if (fromIdle) {
    exitSpectatorMode()
    return
  }
  beginOrbitDrag(drag, x, y)
}

/** Pointer was released from the spectator drag catcher. Idle mode exits on press, not on release. */
export function endSpectatorOrbitDrag(): void {
  if (!drag.held) return
  endOrbitDrag(drag)
}

// ── Get flag world position ──
function getFlagPosition(): { x: number; y: number; z: number } | null {
  for (const [entity, flag] of engine.getEntitiesWith(Flag, Transform)) {
    if (flag.state === FlagState.Carried && flag.carrierPlayerId) {
      const carrierPos = getPlayerAvatarPosition(flag.carrierPlayerId)
      if (carrierPos) return carrierPos
    }
    const t = Transform.get(entity)
    return { x: t.position.x, y: t.position.y, z: t.position.z }
  }
  return null
}

function getPlayerAvatarPosition(userId: string): { x: number; y: number; z: number } | null {
  for (const [entity] of engine.getEntitiesWith(PlayerIdentityData, Transform)) {
    const pid = PlayerIdentityData.get(entity)
    if (pid.address.toLowerCase() === userId.toLowerCase()) {
      const t = Transform.get(entity)
      return { x: t.position.x, y: t.position.y, z: t.position.z }
    }
  }
  return null
}

function lookPoint(): V3 {
  return { x: followLookX, y: followLookY, z: followLookZ }
}

function wallAidActive(): boolean {
  return fromIdle && spectatorState.mode === 'flag'
}

function currentScale(): number {
  return wallAidActive() ? scaleDamp.value : 1
}

function currentRaise(): number {
  return wallAidActive() ? raiseDamp.value : 0
}

// ── Camera transform helpers ──
function updateCamTransform() {
  const pos = flagFollowCameraPos(
    lookPoint(),
    followAngle,
    followDist * currentScale(),
    followHeight * currentScale() + currentRaise()
  )
  const t = Transform.getMutable(spectatorCamEntity)
  t.position = Vector3.create(pos.x, pos.y, pos.z)
}

function removeBurst(): void {
  if (!burst) return
  for (const r of burst.rays) {
    try { engine.removeEntity(r.entity) } catch (_e) { /* already gone */ }
  }
  burst = null
}

function desiredCamAt(angle: number): V3 {
  return flagFollowCameraPos(lookPoint(), angle, followDist, followHeight)
}

function fireBurst(): void {
  const origin = flagFollowLookAt(lookPoint())
  const rays: { entity: Entity; len: number }[] = []
  const angles = [followAngle]
  for (let i = 1; i <= IDLE_ORBIT.lookAheadSamples; i++) {
    angles.push(advanceOrbitAngle(followAngle, IDLE_ORBIT.lookAheadSec * (i / IDLE_ORBIT.lookAheadSamples)))
  }
  for (const a of angles) {
    const cam = desiredCamAt(a)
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
  burst = rays.length > 0 ? { rays, sentAt: wallClock } : null
}

function updateWallAvoidance(dt: number): void {
  wallClock += dt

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
      samples.push({ scale: s, raise: up, at: wallClock })
      samples = retainWallSamples(samples, wallClock)
      const filtered = windowedWallTarget(samples, wallClock)
      if (filtered) held = applyWallHysteresis(held, filtered)
      removeBurst()
    } else if (wallClock - burst.sentAt > IDLE_ORBIT.rayTimeoutSec) {
      removeBurst()
    }
  }

  if (!burst && wallClock >= nextBurstAt) {
    fireBurst()
    nextBurstAt = wallClock + IDLE_ORBIT.rayIntervalSec
  }

  if (!gotRayResult && wallClock > IDLE_ORBIT.noResultFallbackSec) {
    if (!fallbackLogged) {
      fallbackLogged = true
      console.log('[Spectator] no raycast results; using fixed fallback camera offset')
    }
    held = applyWallHysteresis(held, { scale: IDLE_ORBIT.fallbackScale, raise: IDLE_ORBIT.fallbackRaise })
  }

  dampScale(scaleDamp, held.scale, dt)
  dampRaise(raiseDamp, held.raise, dt)
}

function readPrimaryPointer(): { screenCoordinates?: { x: number; y: number }; screenDelta?: { x: number; y: number } } | null {
  const root = PrimaryPointerInfo.getOrNull(engine.RootEntity)
  if (root) return root
  for (const [, info] of engine.getEntitiesWith(PrimaryPointerInfo)) return info
  return null
}

function tickSpectatorPointerOrbit(dt: number): OrbitDragResult {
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
    if (drag.sampled && x !== undefined && y !== undefined) {
      const cdx = x - drag.lastX
      const cdy = y - drag.lastY
      if (Math.hypot(cdx, cdy) > Math.hypot(dx, dy) * 1.05) {
        dx = cdx
        dy = cdy
      }
    }
  }
  return tickOrbitDrag(drag, { dt, pointerDown, canvasW, canvasH, dx, dy, x, y })
}

function syncCamTransition(dragging: boolean): void {
  if (!spectatorCamEntity || camTransitionIsDrag === dragging) return
  try {
    const cam = VirtualCamera.getMutable(spectatorCamEntity)
    const speed = fromIdle ? IDLE_ORBIT.camTransitionSpeed : 50
    cam.defaultTransition = dragging
      ? { transitionMode: VirtualCamera.Transition.Time(TUTORIAL_ORBIT_DRAG.dragTransitionSec) }
      : { transitionMode: VirtualCamera.Transition.Speed(speed) }
    camTransitionIsDrag = dragging
  } catch (_e) {
    /* camera entity not ready */
  }
}

function spectatorMovementSystem(dt: number) {
  if (exitGracePeriod > 0) exitGracePeriod -= dt
  if (!spectatorState.active) return

  const mode = spectatorState.mode

  // Get target position based on mode
  let targetPos: { x: number; y: number; z: number } | null = null
  if (mode === 'player' && spectatorState.followPlayerId) {
    targetPos = getPlayerAvatarPosition(spectatorState.followPlayerId)
  }
  if (!targetPos) {
    targetPos = getFlagPosition()
  }
  if (!targetPos) {
    targetPos = { x: CASTLE_CENTER.x, y: CASTLE_CENTER.y, z: CASTLE_CENTER.z }
  }

  // Smooth the look-at target (same lerp as idle flag-follow)
  const next = lerpFollowLook({ x: followLookX, y: followLookY, z: followLookZ }, targetPos, dt)
  followLookX = next.x
  followLookY = next.y
  followLookZ = next.z

  // Orbit controls: A/D rotate, W/S zoom, E/F height (manual spectator only).
  const keys: SpectatorOrbitInput = {
    left: inputSystem.isPressed(InputAction.IA_LEFT),
    right: inputSystem.isPressed(InputAction.IA_RIGHT),
    forward: inputSystem.isPressed(InputAction.IA_FORWARD),
    backward: inputSystem.isPressed(InputAction.IA_BACKWARD),
    primary: inputSystem.isPressed(InputAction.IA_PRIMARY),
    secondary: inputSystem.isPressed(InputAction.IA_SECONDARY)
  }
  const keyExit = idleSpectatorKeyExit({
    ...keys,
    jump: inputSystem.isPressed(InputAction.IA_JUMP),
    walk: inputSystem.isPressed(InputAction.IA_WALK),
    action3: inputSystem.isPressed(InputAction.IA_ACTION_3),
    action4: inputSystem.isPressed(InputAction.IA_ACTION_4),
    action5: inputSystem.isPressed(InputAction.IA_ACTION_5),
    action6: inputSystem.isPressed(InputAction.IA_ACTION_6)
  })
  const heightLimits = fromIdle
    ? { minHeight: TUTORIAL_ORBIT_DRAG.minHeight, maxHeight: TUTORIAL_ORBIT_DRAG.maxHeight }
    : undefined
  // Idle-entered spectator exits on any key; WASD/E/F do not steer it.
  const steered = !fromIdle && spectatorOrbitActive(keys)
  if (steered) {
    const orbit = applySpectatorOrbit(
      { angle: followAngle, dist: followDist, height: followHeight },
      keys,
      dt,
      heightLimits
    )
    followAngle = orbit.angle
    followDist = orbit.dist
    followHeight = orbit.height
    drag.height = followHeight
    drag.idleSec = 0
  }

  const pointerDown = inputSystem.isPressed(InputAction.IA_POINTER)
  let clickClose = false
  if (fromIdle) {
    if (pointerDown && !idlePointerDown) clickClose = true
    idlePointerDown = pointerDown
  } else {
    idlePointerDown = false
    const dragTick = tickSpectatorPointerOrbit(dt)
    if (dragTick.dragged) {
      followAngle = wrapAngle(followAngle + dragTick.yawDelta)
      followHeight = dragTick.height
    } else if (dragTick.yawDelta) {
      followAngle = wrapAngle(followAngle + dragTick.yawDelta)
    }
    syncCamTransition(dragTick.dragged || steered)
  }
  // Manual spectator still exits only via the menu close button.
  if (idleSpectatorShouldExit({ fromIdle, clickClose, keyPressed: keyExit })) {
    exitSpectatorMode()
    return
  }

  const autoOrbit = idleSpectatorShouldAutoOrbit({ fromIdle, mode })
  if (autoOrbit) followAngle = advanceOrbitAngle(followAngle, dt)

  if (fromIdle) syncCamTransition(false)

  if (wallAidActive()) updateWallAvoidance(dt)

  // Update look-at entity
  const aim = flagFollowLookAt({ x: followLookX, y: followLookY, z: followLookZ })
  const lt = Transform.getMutable(lookTargetEntity)
  lt.position = Vector3.create(aim.x, aim.y, aim.z)

  updateCamTransform()
}

