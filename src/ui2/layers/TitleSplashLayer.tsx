import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { Background, Layer, ZoneType, getTheme } from '@stom66/dcl-ui-component-kit'
import { UI_FONT_BOLD, UI_FONT_BODY } from '../../shared/uiFonts'

import { S, GOLD, MUTED, WHITE } from '../../ui/uiConstants'
import { playClickSound } from '../../ui/uiSounds'
import { cinematicState } from '../../ui/uiState'
import { beginOnboarding } from '../../gameState/flyoverState'
import { t, getLang, setLang, LANGS, LANG_LABEL } from '../../shared/i18n'

// MARK: TitleSplashLayer
// "FLAG TAG!" splash. Skipped on load: the scene starts in the tutorial with the
// camera on the flag (see overlayState / idleFollowSystem). This layer is kept so
// the splash can be shown again later. If it is, click-anywhere dismisses it and
// opens the tutorial. Language can also be switched on the tutorial itself.
export class TitleSplashLayer extends Layer {
  constructor() {
    super({
      id: 'flagtag-title-splash',
      zone: ZoneType.FullScreen,
      canBeHidden: true,
      startHidden: true,
      uiTransform: { width: '100%', height: '100%', pointerFilter: 'none' },
    })
  }

  protected body() {
    if (!cinematicState.titleSplashVisible) return null
    const theme = getTheme()
    const dismiss = () => {
      cinematicState.titleSplashVisible = false
      beginOnboarding()
    }

    return [
      // Click-anywhere backdrop. The visible panel is a SIBLING (not a child) with pointerFilter
      // 'none', so clicks on its text fall through to the backdrop, while the language pills inside
      // it handle their own clicks and never dismiss the splash.
      <UiEntity
        key="backdrop"
        uiTransform={{ positionType: 'absolute', position: { top: 0, left: 0 }, width: '100%', height: '100%' }}
        onMouseDown={dismiss}
      />,
      <UiEntity
        key="wrap"
        uiTransform={{
          positionType: 'absolute',
          position: { top: 0, left: 0 },
          width: '100%', height: '100%',
          flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
          pointerFilter: 'none',
        }}
      >
        <UiEntity
          uiTransform={{
            padding: { top: S(24), bottom: S(24), left: S(32), right: S(32) },
            flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
            pointerFilter: 'none',
          }}
        >
          <Background backgroundColor={theme.colors.body} borderRadius={theme.border.radiusLarge} />
          <Label {...UI_FONT_BOLD} value="FLAG TAG!" fontSize={S(72)} color={GOLD} textAlign="middle-center"
            uiTransform={{ width: S(380), height: S(88), margin: { bottom: S(12) } }} />
          <Label {...UI_FONT_BODY} value={t('title.tagline')} fontSize={S(16)} color={MUTED} textAlign="middle-center"
            uiTransform={{ width: S(520), height: S(44), margin: { bottom: S(16) } }} />
          <UiEntity uiTransform={{ flexDirection: 'row', alignItems: 'center', margin: { bottom: S(18) } }}>
            {LANGS.map((lang) => {
              const active = getLang() === lang
              return (
                <UiEntity
                  key={`lang-${lang}`}
                  uiTransform={{
                    width: S(64), height: S(40), margin: { left: S(5), right: S(5) },
                    justifyContent: 'center', alignItems: 'center', borderRadius: S(10),
                  }}
                  uiBackground={{ color: active ? GOLD : Color4.create(0.25, 0.25, 0.3, 1) }}
                  onMouseDown={() => { playClickSound(); setLang(lang) }}
                >
                  <Label {...UI_FONT_BOLD} value={LANG_LABEL[lang]} fontSize={S(20)} color={active ? Color4.create(0.08, 0.08, 0.1, 1) : WHITE} textAlign="middle-center" />
                </UiEntity>
              )
            })}
          </UiEntity>
          <Label {...UI_FONT_BODY} value={t('title.continue')} fontSize={S(14)} color={Color4.create(1, 1, 1, 0.5)} textAlign="middle-center"
            uiTransform={{ width: S(420), height: S(20) }} />
        </UiEntity>
      </UiEntity>,
    ]
  }
}

export const titleSplashLayer = new TitleSplashLayer()

export function updateTitleSplashLayerVisibility() {
  if (cinematicState.titleSplashVisible) titleSplashLayer.show(0)
  else titleSplashLayer.hide(0)
}
