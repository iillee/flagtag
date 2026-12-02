import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { Layer, ZoneType } from '@stom66/dcl-ui-component-kit'

import { HowToPlayOverlay } from '../../ui/screens/HowToPlay'
import { getHelpMenuUiVisible } from '../../gameState/overlayState'

// MARK: HowToPlayLayer
// Full-screen overlay hosting the HowToPlay / tutorial strip.
// Visibility mirrors getHelpMenuUiVisible(). Every load starts with
// the tutorial open (and the camera on the flag); "?" reopens it later.
export class HowToPlayLayer extends Layer {
  constructor() {
    super({
      id: 'flagtag-howtoplay',
      zone: ZoneType.FullScreen,
      canBeHidden: true,
      startHidden: false,
      uiTransform: { width: '100%', height: '100%', pointerFilter: 'none' },
    })
  }

  protected body() {
    return [
      <UiEntity
        key="popup"
        uiTransform={{
          positionType: 'absolute',
          position: { top: 0, right: 0, bottom: 0, left: 0 },
          width: '100%', height: '100%',
          pointerFilter: 'none',
        }}
      >
        <HowToPlayOverlay />
      </UiEntity>,
    ]
  }
}

export const howToPlayLayer = new HowToPlayLayer()

export function updateHowToPlayLayerVisibility() {
  if (getHelpMenuUiVisible()) howToPlayLayer.show(0)
  else howToPlayLayer.hide(0)
}
