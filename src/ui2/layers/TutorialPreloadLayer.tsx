import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { Layer, ZoneType } from '@stom66/dcl-ui-component-kit'

import { tutorialWarmupSprites } from '../../shared/tutorialCards'

// MARK: TutorialPreloadLayer
// Always-mounted 32px off-canvas samples of every tutorial atlas, using the
// same UVs as card 1, so the UI texture cache starts the fetch even if the
// help overlay is hidden. 1px / near-zero alpha samples can be skipped by
// the renderer, so these are opaque and large enough to sample.
export class TutorialPreloadLayer extends Layer {
  constructor() {
    super({
      id: 'flagtag-tutorial-preload',
      zone: ZoneType.FullScreen,
      canBeHidden: false,
      startHidden: false,
      uiTransform: {
        width: 1,
        height: 1,
        positionType: 'absolute',
        position: { left: -8, top: -8 },
        pointerFilter: 'none',
      },
    })
  }

  protected body() {
    return tutorialWarmupSprites().map((s, i) => (
      <UiEntity
        key={`atlas-${i}`}
        uiTransform={{
          width: 32,
          height: 32,
          pointerFilter: 'none',
          positionType: 'absolute',
          position: { left: -80 - i * 40, top: -80 },
        }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: s.src, wrapMode: 'clamp' },
          uvs: s.uvs as number[],
          color: Color4.White(),
        }}
      />
    ))
  }
}

export const tutorialPreloadLayer = new TutorialPreloadLayer()
