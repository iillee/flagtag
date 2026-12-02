/**
 * Attaches the help VirtualCamera as early as possible on client load, before
 * any other client await in main(), so the default avatar camera does not flash.
 *
 * Starts at FLAG_BASE_POSITION with the wider HELP_ORBIT. The tutorial system
 * later adopts these entities and smoothly retargets onto the live flag.
 * DCL may still paint one engine frame before main() runs; this is the earliest
 * hook the scene has.
 */
import { engine, Transform, VirtualCamera, MainCamera, type Entity } from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'
import { FLAG_BASE_POSITION } from '../shared/constants'
import { FLAG_FOLLOW, HELP_ORBIT, flagFollowCameraPos, flagFollowLookAt } from '../shared/flagFollowCam'

let camEntity: Entity | 0 = 0
let lookEntity: Entity | 0 = 0
let primed = false
/** Consume-once: the first help start should not glide in from the avatar. */
let skipGlideIn = false

function attach(): void {
  if (!camEntity) return
  try {
    if (MainCamera.has(engine.CameraEntity)) {
      MainCamera.getMutable(engine.CameraEntity).virtualCameraEntity = camEntity
    } else {
      MainCamera.create(engine.CameraEntity, { virtualCameraEntity: camEntity })
    }
  } catch (_e) {
    /* CameraEntity may not be ready in an unusual boot order */
  }
}

/** Create (or re-attach) the help camera at the flag-base orbit. Safe to call more than once. */
export function primeHelpCamera(): void {
  const look = FLAG_BASE_POSITION
  const cam = flagFollowCameraPos(look, FLAG_FOLLOW.defaultAngle, HELP_ORBIT.defaultDist, HELP_ORBIT.defaultHeight)
  const aim = flagFollowLookAt(look)

  if (!camEntity || !lookEntity) {
    lookEntity = engine.addEntity()
    camEntity = engine.addEntity()
    Transform.create(lookEntity, { position: Vector3.create(aim.x, aim.y, aim.z) })
    Transform.create(camEntity, { position: Vector3.create(cam.x, cam.y, cam.z) })
    VirtualCamera.create(camEntity, {
      lookAtEntity: lookEntity,
      // Instant cut: do not blend from the explorer's default avatar camera.
      defaultTransition: { transitionMode: VirtualCamera.Transition.Time(0) }
    })
  } else {
    Transform.getMutable(lookEntity).position = Vector3.create(aim.x, aim.y, aim.z)
    Transform.getMutable(camEntity).position = Vector3.create(cam.x, cam.y, cam.z)
  }

  attach()
  primed = true
  skipGlideIn = true
}

export function isHelpCameraPrimed(): boolean {
  return primed
}

/** Let the tutorial system take over the entities created in primeHelpCamera(). */
export function adoptHelpCameraEntities(): { camEntity: Entity, lookEntity: Entity } | null {
  if (!primed || !camEntity || !lookEntity) return null
  return { camEntity, lookEntity }
}

/** True once for the first help start after a load prime, so it does not glide in from the avatar. */
export function consumeHelpGlideSkip(): boolean {
  if (!skipGlideIn) return false
  skipGlideIn = false
  return true
}
