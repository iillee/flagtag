import ReactEcs from '@dcl/sdk/react-ecs'
import { Layer, ZoneType } from '@stom66/dcl-ui-component-kit'
import { isMobile } from '@dcl/sdk/platform'
import { Compass } from '../../ui/components/Compass'

// MARK: CompassLayer
// Compass bar at the very top of the screen. Shows N/E/S/W markers that slide
// as the camera rotates, with a gold caret at center indicating the current
// heading. Registered on mobile only (see mobile.ts). Desktop has no compass,
// so the round timer can sit flush with the top edge.
export class CompassLayer extends Layer {
  constructor() {
    super({
      id: 'flagtag-compass',
      zone: ZoneType.TopCenter,
      canBeHidden: false,
      startHidden: false,
    })
  }

  protected body() {
    if (!isMobile()) return null
    return [<Compass key="compass" />]
  }
}

export const compassLayer = new CompassLayer()
