/**
 * Start fetching the tutorial atlas as soon as the client boots, before the UI
 * is on screen. The explorer loads a texture when a Material first references it,
 * so a tiny, almost-transparent plane below the map kicks off that fetch during
 * the remaining main() imports. By the time the help strip appears, the sheet is
 * much more likely to already be in cache — one file instead of 16 separate icons.
 *
 * A matching 1px UI entity in TutorialPreloadLayer covers the case where the 3D
 * and UI texture caches are separate.
 */
import { engine, Transform, MeshRenderer, Material } from '@dcl/sdk/ecs'
import { Vector3, Color4 } from '@dcl/sdk/math'
import { TUTORIAL_ATLAS } from '../shared/tutorialCards'

export function preloadTutorialTextures(): void {
  const e = engine.addEntity()
  Transform.create(e, {
    position: Vector3.create(2, -40, 2),
    scale: Vector3.create(0.05, 0.05, 0.05)
  })
  MeshRenderer.setPlane(e)
  Material.setPbrMaterial(e, {
    texture: Material.Texture.Common({ src: TUTORIAL_ATLAS.src }),
    albedoColor: Color4.create(1, 1, 1, 0.01)
  })
}
