import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { Layer, ZoneType } from '@stom66/dcl-ui-component-kit'

import { TUTORIAL_ATLAS } from '../../shared/tutorialCards'

// MARK: TutorialPreloadLayer
// Always-mounted 1px off-canvas sample of the tutorial atlas, so the UI texture
// cache starts the fetch even if the help overlay is hidden, and so every panel's
// icons share one already-loaded sheet.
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
    return [
      <UiEntity
        key="atlas"
        uiTransform={{ width: 1, height: 1, pointerFilter: 'none' }}
        uiBackground={{
          textureMode: 'stretch',
          texture: { src: TUTORIAL_ATLAS.src, wrapMode: 'clamp' },
          color: Color4.create(1, 1, 1, 0.01),
        }}
      />,
    ]
  }
}

export const tutorialPreloadLayer = new TutorialPreloadLayer()
