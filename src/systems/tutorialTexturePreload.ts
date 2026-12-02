/**
 * Start fetching the tutorial atlases as soon as the client boots, before the UI
 * is on screen. The explorer loads a texture when a Material first references it,
 * so a tiny opaque plane below the map kicks off that fetch during the remaining
 * main() imports. Opaque 32px off-canvas UI samples in TutorialPreloadLayer and
 * HowToPlay cover the case where the 3D and UI texture caches are separate.
 */
import { engine, Transform, MeshRenderer, Material } from '@dcl/sdk/ecs'
import { Vector3, Color4 } from '@dcl/sdk/math'
import { tutorialAtlasSources } from '../shared/tutorialCards'

export function preloadTutorialTextures(): void {
  let x = 2
  for (const src of tutorialAtlasSources()) {
    const e = engine.addEntity()
    Transform.create(e, {
      position: Vector3.create(x, -40, 2),
      scale: Vector3.create(0.05, 0.05, 0.05)
    })
    MeshRenderer.setPlane(e)
    Material.setPbrMaterial(e, {
      texture: Material.Texture.Common({ src }),
      albedoColor: Color4.create(1, 1, 1, 1)
    })
    x += 0.1
  }
}
