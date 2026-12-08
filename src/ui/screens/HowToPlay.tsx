/**
 * HowToPlay — 4-step tutorial strip along the BOTTOM of the screen.
 * Shared between desktop and mobile. Every load starts with it open; "?" reopens it later.
 *
 * While it is open the camera sits on the flag (systems/idleFollowSystem.ts). Each card is
 * COMPOSED from DUCK components (UiBox / Background): a dark rounded panel with a white
 * border, a live white '1/4' badge, a vertical divider, a live yellow title and icon sprites
 * sampled from 1024×1024 atlases via UV quads. All sheets are preloaded at
 * scene start so first-time players see the art and chevrons.
 *
 * Layout: [ Back pill | EN/ES/PT stacked | banner + close X | Next pill ]
 *         [           |                  | body (hover / mobile tap) ]
 * There is no outer grey box. Body text drops down under the banner only while the
 * pointer hovers it (or after a tap on mobile), at one uniform font that scales with
 * the strip. Long copy wraps to two lines on a text-hugging pill; it does not shrink.
 * The pills and languages do not move.
 * Back is hidden on the first panel, with its space reserved so the language stack does
 * not shift. The Next pill pulses clearly (scale plus a fading glow).
 * WASD and click-and-drag steer the flag camera (like spectator) and do not close
 * help. Help closes only from the red X on every banner, or from Start on the last card.
 *
 * SCALING: shared/tutorialLayout.ts lays everything out in design units and returns ONE
 * scale (~35% of the canvas width on desktop, capped on ultrawide). Text uses the SDK
 * Label (not the DUCK Label, whose font-size boost would fight the scale).
 * DCL Labels do not reserve height on their own, so every text row has an explicit height.
 */
import ReactEcs, { UiEntity, Label } from '@dcl/sdk/react-ecs'
import { engine, UiCanvasInformation } from '@dcl/sdk/ecs'
import { Color4 } from '@dcl/sdk/math'
import { isMobile } from '@dcl/sdk/platform'
import { Background, UiBox } from '@stom66/dcl-ui-component-kit'
import { WHITE, hudCornerRadius, HUD_PANEL_BG } from '../uiConstants'
import { playClickSound } from '../uiSounds'
import { markIdleActivity } from '../../gameState/idleFollowState'
import { beginTutorialOrbitDrag, endTutorialOrbitDrag } from '../../gameState/tutorialOrbitState'
import { hover, notifyOverlayClosed } from '../uiState'
import { setWinConditionOverlayVisible, getTutorialPage, setTutorialPage, getHelpMenuAnim, markHelpMenuAnimStarted, isHelpMenuClosing, finishHelpMenuClose } from '../../gameState/overlayState'
import { TUTORIAL_ATLAS, TUTORIAL_CARDS, TUTORIAL_NAV, CARD1_ANIM_LEFT_EXTEND, CARD2_ANIM_LEFT_EXTEND, card1RowsAt, card2RowsAt, card3RowsAt, tutorialWarmupSprites, tutorialBodyCopies, type IconItem, type IconRow, type TutorialCard } from '../../shared/tutorialCards'
import {
  TL, tutorialMetrics, tutorialSkinnyBody, tutorialBodySlotHeight, BODY_PILL, navChevronSize, iconGroupSize, iconGroupScale, balancedTwoLineTitle, tutorialBadgeLeft, tutorialBadgeBoxW
} from '../../shared/tutorialLayout'
import { t, getLang, LANGS, LANG_LABEL } from '../../shared/i18n'
import { chooseLang } from '../../gameState/langPreference'
import { stepBodyReveal, TUTORIAL_BODY_LEAVE_GRACE_MS, tutorialNavPulseScale, tutorialNavPulseWave, TUTORIAL_NAV_PULSE, centeredPulseBox } from '../../shared/tutorialHover'
import { tutorialDragCatcherRects } from '../../shared/tutorialClickIgnore'
import { mobileHelpDock } from '../../shared/mobileLayout'
import { cardSlideProgress, cardSlideX, helpMenuOffsetY, startNavProgress, startNavTargetWidth, startNavWidth, startNavFont, startNavPickLabel } from '../../shared/helpMenuAnim'
import { UI_FONT_BOLD, UI_FONT_BODY, UI_FONT_SYMBOL } from '../../shared/uiFonts'


const DARK_TEXT = Color4.create(0.08, 0.08, 0.1, 1)
const BTN_BG = HUD_PANEL_BG
/** Composed panel: the dark navy of the original art, with a white border. */
const PANEL_BG = Color4.create(2 / 255, 15 / 255, 26 / 255, 0.97)
const PANEL_BORDER = Color4.create(1, 1, 1, 1)
/** Thin line between the two icon rows (card 2), and the badge divider. */
const PANEL_LINE = Color4.create(0.48, 0.77, 0.89, 1)
/** Subtle backing just behind the floating body text (no outer grey strip). */
const BODY_BACK = Color4.create(0.04, 0.05, 0.07, 0.5)
const BODY_TEXT = Color4.create(0.92, 0.93, 0.95, 1)
/** Practically invisible full-screen catcher so clicks near the strip don't reach the 3D world. */
const CATCHER_BG = Color4.create(0, 0, 0, 0.004)
/** Title / active-pill yellow, matching the panel art (#FFD400). */
const TITLE_YELLOW = Color4.create(1, 212 / 255, 0, 1)
/** Nav pill yellow, sampled from Luke's reference (#FFE250). */
const NAV_YELLOW = Color4.create(255 / 255, 226 / 255, 80 / 255, 1)
let bodyHover = false
let bodyTapped = false
let bodyReveal = 0
let bodyHideAt = 0
let bodyPage = -1
let card1AnimStartedAt = -1
let card2AnimStartedAt = -1
let card3AnimStartedAt = -1
let bodyRevealAt = 0
let cardSlideFrom = 0
let cardSlideDir: 1 | -1 = 1
let cardSlideStartedAt = 0
let startNavFrom = 0
let startNavTo = 0
let startNavStartedAt = 0

function resetBodyForPage(page: number): void {
  if (bodyPage === page) return
  bodyPage = page
  bodyHover = false
  bodyTapped = false
  bodyReveal = 0
  bodyHideAt = 0
}

const atlasBg = (uvs: readonly number[], src: string = TUTORIAL_ATLAS.src) => ({
  textureMode: 'stretch' as const,
  texture: { src, wrapMode: 'clamp' as const },
  uvs: uvs as number[],
  color: Color4.White(),
})

export function HowToPlayOverlay() {
  const mobile = isMobile()
  const canvas = UiCanvasInformation.getOrNull(engine.RootEntity)
  const cw = canvas && canvas.width > 0 ? canvas.width : 1920
  const ch = canvas && canvas.height > 0 ? canvas.height : 1080
  // Landscape phone: the strip is docked at the bottom, between the Explorer's emote button
  // (bottom-left) and jump button (bottom-right). Desktop and portrait are untouched.
  const dock = mobile ? mobileHelpDock(cw, ch) : null
  const m = tutorialMetrics(cw, ch, { mobile, maxStripW: dock ? dock.maxStripW : undefined })
  const docked = dock !== null && !m.stacked
  const u = (v: number) => Math.round(v * m.scale)

  const total = TUTORIAL_CARDS.length
  const page = Math.max(0, Math.min(total - 1, getTutorialPage()))
  const card = TUTORIAL_CARDS[page]
  const isFirst = page === 0
  const isLast = page === total - 1
  const bodyKey = mobile && card.bodyMobile ? card.bodyMobile : card.body
  const titleFont = Math.max(1, Math.round(m.titleFont * m.scale))
  const titleLineH = Math.max(titleFont, Math.ceil(titleFont * TL.titleLine))
  const bodyText = t(bodyKey)
  const bodyPill = tutorialSkinnyBody(bodyText, m.bodyW, m.bodyFont, BODY_PILL.lineHeight, mobile, m.scale)
  const bodyFont = bodyPill.font
  const swallowUi = () => { markIdleActivity() }

  const closing = isHelpMenuClosing()
  const close = () => {
    if (closing) return
    playClickSound()
    markIdleActivity()
    setWinConditionOverlayVisible(false)
    hover.closeWinCondition = false
    notifyOverlayClosed()
  }
  const goNext = () => {
    if (closing) return
    if (isLast) close()
    else {
      playClickSound()
      markIdleActivity()
      cardSlideFrom = page
      cardSlideDir = 1
      cardSlideStartedAt = Date.now()
      setTutorialPage(page + 1)
    }
  }
  const goBack = () => {
    if (closing || isFirst) return
    playClickSound()
    markIdleActivity()
    cardSlideFrom = page
    cardSlideDir = -1
    cardSlideStartedAt = Date.now()
    setTutorialPage(page - 1)
  }

  resetBodyForPage(page)
  const nowMs = Date.now()
  const slideElapsed = cardSlideStartedAt > 0 ? (nowMs - cardSlideStartedAt) / 1000 : 1
  const slideP = cardSlideProgress(slideElapsed)
  const sliding = cardSlideStartedAt > 0 && slideP < 1
  if (!sliding && cardSlideStartedAt > 0) cardSlideStartedAt = 0
  const slidePages = sliding ? [cardSlideFrom, page] : [page]
  if (slidePages.includes(0)) {
    if (card1AnimStartedAt < 0) card1AnimStartedAt = nowMs
  } else {
    card1AnimStartedAt = -1
  }
  if (slidePages.includes(1)) {
    if (card2AnimStartedAt < 0) card2AnimStartedAt = nowMs
  } else {
    card2AnimStartedAt = -1
  }
  if (slidePages.includes(2)) {
    if (card3AnimStartedAt < 0) card3AnimStartedAt = nowMs
  } else {
    card3AnimStartedAt = -1
  }
  if (bodyHideAt > 0 && nowMs >= bodyHideAt) { bodyHover = false; bodyHideAt = 0 }
  if (bodyRevealAt === 0) bodyRevealAt = nowMs
  const revealDt = Math.min(0.05, Math.max(0, (nowMs - bodyRevealAt) / 1000))
  bodyRevealAt = nowMs
  const bodyWanted = mobile ? bodyTapped : bodyHover
  bodyReveal = stepBodyReveal(bodyReveal, bodyWanted, revealDt)
  const onCardEnter = () => { bodyHideAt = 0; bodyHover = true }
  const onCardLeave = () => { bodyHideAt = nowMs + TUTORIAL_BODY_LEAVE_GRACE_MS }
  const onCardDown = () => {
    markIdleActivity()
    if (mobile) bodyTapped = !bodyTapped
  }
  const pulseScale = tutorialNavPulseScale(nowMs / 1000)
  const pulseWave = tutorialNavPulseWave(nowMs / 1000)

  const wantStart = isLast ? 1 : 0
  if (wantStart !== startNavTo) {
    startNavFrom = startNavProgress(startNavFrom, startNavTo, (nowMs - startNavStartedAt) / 1000)
    startNavTo = wantStart
    startNavStartedAt = nowMs
  }
  const startT = startNavProgress(startNavFrom, startNavTo, (nowMs - startNavStartedAt) / 1000)
  const startTargetW = startNavTargetWidth(m.navW, m.navH, cw, u(m.stripW), m.scale)
  const rightDesign = startNavWidth(m.navW, startTargetW, startT)
  const rightW = Math.max(1, Math.round(rightDesign * m.scale))

  // ── Composed panel ───────────────────────────────────────────────────────

  const renderFace = (pageIndex: number) => {
    const faceCard: TutorialCard = TUTORIAL_CARDS[pageIndex]
    const faceTitle = balancedTwoLineTitle(t(faceCard.title))
    const faceRows = pageIndex === 0
      ? card1RowsAt(nowMs - card1AnimStartedAt)
      : pageIndex === 1
        ? card2RowsAt(nowMs - card2AnimStartedAt)
        : pageIndex === 2
          ? card3RowsAt(nowMs - card3AnimStartedAt)
          : faceCard.rows
    const extend = !m.stacked && pageIndex === 0
      ? CARD1_ANIM_LEFT_EXTEND
      : !m.stacked && pageIndex === 1
        ? CARD2_ANIM_LEFT_EXTEND
        : 0
    const iconK = iconGroupScale(faceCard, m.iconAreaW + extend, m.iconAreaH)
    const iconGroup = iconGroupSize(faceCard)

    const renderIcon = (item: IconItem, i: number, row: IconRow, ri: number) => {
      const margin = i > 0 ? { left: u(row.gap * iconK) } : undefined
      if (item.kind === 'sprite') {
        return (
          <UiBox
            key={`face-${pageIndex}-icon-${ri}-${i}`}
            width={u(item.w * iconK)}
            height={u(item.h * iconK)}
            flexShrink={0}
            margin={margin}
            uiBackground={atlasBg(item.uvs, item.src)}
          />
        )
      }
      const sub = item.subKey ? t(item.subKey) : ''
      const subFont = item.subFont ?? Math.round(item.font * 0.5)
      const titleLabel = (
        <Label {...UI_FONT_BOLD}
          value={`<b>${item.text}</b>`}
          fontSize={u(item.font * iconK)}
          color={TITLE_YELLOW}
          textAlign="middle-center"
          uiTransform={{ width: '100%', height: u(item.font * 1.1 * iconK) }}
        />
      )
      if (sub) {
        return (
          <UiBox
            key={`face-${pageIndex}-icon-${ri}-${i}`}
            width={u(item.w * iconK)}
            height={u(item.h * iconK)}
            flexShrink={0}
            margin={margin}
            justifyContent="center"
            alignItems="center"
            uiTransform={{ flexDirection: 'column' }}
          >
            {titleLabel}
            <Label {...UI_FONT_BOLD}
              value={`<b>${sub}</b>`}
              fontSize={u(subFont * iconK)}
              color={WHITE}
              textAlign="middle-center"
              textWrap="nowrap"
              uiTransform={{ width: '100%', height: u(subFont * 1.2 * iconK) }}
            />
          </UiBox>
        )
      }
      return (
        <UiBox
          key={`face-${pageIndex}-icon-${ri}-${i}`}
          width={u(item.w * iconK)}
          height={u(item.h * iconK)}
          flexShrink={0}
          margin={margin}
          justifyContent="center"
          alignItems="center"
        >
          {titleLabel}
        </UiBox>
      )
    }

    const groupW = u(iconGroup.w * iconK)
    const iconRows = faceRows.flatMap((row, ri) => {
      const rowH = Math.max(...row.items.map((it) => it.h))
      const parts = []
      if (ri > 0) {
        parts.push(
          <UiBox
            key={`face-${pageIndex}-line-${ri}`}
            width={groupW}
            height={u(TL.rowLineH * iconK)}
            flexShrink={0}
            margin={{ top: u(TL.rowGap * iconK), bottom: u(TL.rowGap * iconK) }}
            backgroundColor={PANEL_LINE}
          />
        )
      }
      const behind = row.behind ?? []
      parts.push(
        <UiBox
          key={`face-${pageIndex}-row-${ri}`}
          width={groupW}
          height={u(rowH * iconK)}
          flexShrink={0}
          justifyContent={faceCard.align === 'start' ? 'flex-start' : 'center'}
          alignItems="center"
          uiTransform={{ flexDirection: 'row', positionType: 'relative' }}
        >
          {behind.map((layer, li) => {
            const top = layer.y ?? Math.max(0, rowH - layer.item.h)
            return (
              <UiBox
                key={`face-${pageIndex}-behind-${ri}-${li}`}
                width={u(layer.item.w * iconK)}
                height={u(layer.item.h * iconK)}
                flexShrink={0}
                uiBackground={atlasBg(layer.item.uvs, layer.item.src)}
                uiTransform={{
                  positionType: 'absolute',
                  position: { left: u(layer.x * iconK), top: u(top * iconK) }
                }}
              />
            )
          })}
          {row.items.map((item, i) => renderIcon(item, i, row, ri))}
        </UiBox>
      )
      return parts
    })

    const iconGroupBox = (
      <UiBox
        width={groupW}
        height={u(iconGroup.h * iconK)}
        flexShrink={0}
        justifyContent="center"
        uiTransform={{ flexDirection: 'column' }}
      >
        {iconRows}
      </UiBox>
    )

    const headPx = u(m.headH)
    const badgeLabelH = u(m.badgeLabelH)
    const badgeTop = u(m.badgeTopPad)
    const titleBlockH = 2 * titleLineH
    const titleTop = Math.max(0, Math.round((headPx - titleBlockH) / 2))
    const dividerTop = Math.max(0, Math.round((headPx - u(m.dividerH)) / 2))
    const headInnerW = m.stacked ? m.panelW : (m.padLeft + m.badgeW + m.dividerW + m.titleGap + m.titleW)
    const badgeLeft = u(tutorialBadgeLeft(m.borderW))
    const badgeBoxW = u(tutorialBadgeBoxW(m.padLeft, m.badgeW, m.borderW))

    const headRow = (
      <UiEntity
        uiTransform={{
          width: u(headInnerW),
          height: headPx,
          flexShrink: 0,
        }}
      >
        <Label {...UI_FONT_BOLD}
          value={`<b>${pageIndex + 1}/${total}</b>`}
          fontSize={u(m.badgeFont)}
          color={WHITE}
          textAlign="middle-center"
          uiTransform={{
            positionType: 'absolute',
            position: { top: badgeTop, left: badgeLeft },
            width: badgeBoxW,
            height: badgeLabelH,
          }}
        />
        <UiBox
          width={u(m.dividerW)}
          height={u(m.dividerH)}
          uiTransform={{
            positionType: 'absolute',
            position: { top: dividerTop, left: u(m.padLeft + m.badgeW) },
          }}
          backgroundColor={Color4.create(0.96, 0.96, 0.96, 1)}
        />
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { top: titleTop, left: u(m.padLeft + m.badgeW + m.dividerW + m.titleGap) },
            width: u(m.titleW),
            height: titleBlockH,
            flexDirection: 'column',
          }}
        >
          <Label {...UI_FONT_BOLD}
            value={faceTitle.line1}
            fontSize={titleFont}
            color={TITLE_YELLOW}
            textAlign="middle-left"
            uiTransform={{ width: '100%', height: titleLineH }}
          />
          <Label {...UI_FONT_BOLD}
            value={faceTitle.line2}
            fontSize={titleFont}
            color={TITLE_YELLOW}
            textAlign="middle-left"
            uiTransform={{ width: '100%', height: titleLineH }}
          />
        </UiEntity>
      </UiEntity>
    )

    const iconArea = m.stacked ? (
      <UiBox width="100%" height={u(m.iconAreaH)} flexShrink={0} justifyContent="center" alignItems="center">
        {iconGroupBox}
      </UiBox>
    ) : (
      <UiBox
        flexGrow={1}
        height="100%"
        justifyContent="center"
        alignItems="center"
        padding={{ left: u(TL.wide.iconGap), right: u(TL.wide.iconPadRight) }}
        margin={{ left: u(-extend) }}
      >
        {iconGroupBox}
      </UiBox>
    )

    return (
      <UiEntity
        key={`face-${pageIndex}-inner`}
        uiTransform={{
          positionType: 'absolute',
          position: { top: 0, left: 0 },
          width: u(m.panelW),
          height: u(m.panelH),
          flexDirection: m.stacked ? 'column' : 'row',
          alignItems: 'center',
        }}
      >
        {headRow}
        {iconArea}
      </UiEntity>
    )
  }

  // Key each face by page index (not recycled "in"/"out"). Reusing the same
  // Label entities and swapping their value made the yellow title flicker when
  // a slide started. Keep the position wrapper in the tree even when idle so
  // the outgoing face can keep its identity and only its left offset changes.
  const slide = sliding ? cardSlideX(slideP, cardSlideDir, u(m.panelW)) : null

  const panelChrome = (
    <Background
      backgroundColor={PANEL_BG}
      borderColor={PANEL_BORDER}
      borderWidth={u(m.borderW)}
      borderRadius={hudCornerRadius()}
    />
  )

  // Inset far enough to sit inside the banner border, and shrink the hit
  // if needed so the button cannot hang off the panel edge.
  const closeInset = Math.max(8, u(m.borderW + 10))
  const closeTop = Math.max(8, u(m.borderW + 6))
  const closeHit = Math.min(
    Math.max(40, u(56)),
    Math.max(24, u(m.panelH) - 2 * closeInset)
  )
  const closeFont = Math.round(closeHit * 0.74)
  const closeBtn = (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: closeTop, right: closeInset },
        width: closeHit,
        height: closeHit,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: hudCornerRadius(closeHit / 2),
      }}
      onMouseDown={() => { close() }}
    >
      <Label {...UI_FONT_SYMBOL}
        value="<b>×</b>"
        fontSize={closeFont}
        color={Color4.create(0.9, 0.15, 0.15, 1)}
        textAlign="middle-center"
        uiTransform={{ width: '100%', height: '100%' }}
      />
    </UiEntity>
  )

  const faceSlots: { pageIndex: number, x: number }[] = []
  if (sliding && slide) faceSlots.push({ pageIndex: cardSlideFrom, x: slide.outX })
  faceSlots.push({ pageIndex: page, x: slide ? slide.inX : 0 })
  const positionedFaces = faceSlots.map(({ pageIndex, x }) => (
    <UiEntity
      key={`face-${pageIndex}`}
      uiTransform={{
        positionType: 'absolute',
        position: { top: 0, left: Math.round(x) },
        width: u(m.panelW),
        height: u(m.panelH),
      }}
    >
      {renderFace(pageIndex)}
    </UiEntity>
  ))

  const panel = (
    <UiBox
      width={u(m.panelW)}
      height={u(m.panelH)}
      flexShrink={0}
      alignItems="center"
      uiTransform={{ positionType: 'relative', overflow: 'hidden', flexDirection: 'row' }}
      onMouseEnter={onCardEnter}
      onMouseLeave={onCardLeave}
      onMouseDown={onCardDown}
    >
      {panelChrome}
      {positionedFaces}
    </UiBox>
  )

  // X sits on top of the banner, as a sibling, so it does not start a drag,
  // does not toggle the body text, and does not count as hovering the card.
  const panelWrap = (
    <UiBox
      width={u(m.panelW)}
      height={u(m.panelH)}
      flexShrink={0}
      uiTransform={{ positionType: 'relative' }}
    >
      {panel}
      {closeBtn}
    </UiBox>
  )

  // ── Languages (vertical stack between Back and the banner) ───────────────

  const langStack = (
    <UiBox
      width={u(m.leftColW)}
      height={u(m.panelH)}
      flexShrink={0}
      justifyContent="space-between"
      alignItems="center"
      backgroundColor={CATCHER_BG}
      uiTransform={{ flexDirection: 'column' }}
      onMouseDown={swallowUi}
    >
      {LANGS.map((lang) => {
        const active = getLang() === lang
        return (
          <UiBox
            key={`lang-${lang}`}
            width={u(m.pillW)}
            height={u(m.pillH)}
            flexShrink={0}
            justifyContent="center"
            alignItems="center"
            borderRadius={hudCornerRadius(Math.min(u(m.pillW), u(m.pillH)) / 2)}
            backgroundColor={active ? TITLE_YELLOW : BTN_BG}
            onMouseDown={() => { playClickSound(); markIdleActivity(); chooseLang(lang) }}
          >
            <Label {...UI_FONT_BOLD}
              value={LANG_LABEL[lang]}
              fontSize={u(m.langFont)}
              color={active ? DARK_TEXT : WHITE}
              textAlign="middle-center"
            />
          </UiBox>
        )
      })}
    </UiBox>
  )

  const bodyBox = (
    <UiBox
      width={bodyPill.width}
      height={bodyPill.height}
      flexShrink={0}
      justifyContent="center"
      alignItems="center"
      overflow="hidden"
      padding={{ left: bodyPill.padX, right: bodyPill.padX, top: bodyPill.padY, bottom: bodyPill.padY }}
      borderRadius={bodyPill.radius}
      backgroundColor={Color4.create(BODY_BACK.r, BODY_BACK.g, BODY_BACK.b, BODY_BACK.a * bodyReveal)}
      onMouseEnter={onCardEnter}
      onMouseLeave={onCardLeave}
      onMouseDown={() => { markIdleActivity() }}
    >
      <Label {...UI_FONT_BODY}
        value={bodyText}
        fontSize={bodyFont}
        color={Color4.create(BODY_TEXT.r, BODY_TEXT.g, BODY_TEXT.b, bodyReveal)}
        textAlign="middle-center"
        textWrap="wrap"
        uiTransform={{ width: Math.max(1, bodyPill.width - 2 * bodyPill.padX), height: bodyPill.lines * bodyPill.lineH }}
      />
    </UiBox>
  )

  const navButton = (side: 'left' | 'right') => {
    const hidden = side === 'left' && isFirst
    const asStart = side === 'right' && startT > 0.001
    const pulse = side === 'right'
    const onClick = side === 'left' ? goBack : goNext
    const chev = side === 'left' ? TUTORIAL_NAV.chevronLeft : TUTORIAL_NAV.chevronRight
    const size = navChevronSize(m.navW, m.navH)
    const scale = pulse ? pulseScale : 1
    const haloScale = pulse
      ? 1 + (TUTORIAL_NAV_PULSE.haloScale - 1) * pulseWave
      : 1
    const haloAlpha = pulse ? TUTORIAL_NAV_PULSE.haloMaxAlpha * pulseWave : 0
    const chevW = Math.round(u(size.w) * scale)
    const chevH = Math.round(u(size.h) * scale)
    const layoutW = u(m.navW)
    const visualW = side === 'right' ? rightW : layoutW
    const restH = u(m.navH)
    const pillW = Math.round(visualW * scale)
    const pillH = Math.round(restH * scale)
    const haloW = Math.round(visualW * haloScale)
    const haloH = Math.round(restH * haloScale)
    const capR = Math.min(layoutW, restH) / 2
    const squareR = Math.max(u(16), Math.min(visualW, restH) * 0.14)
    const radius = capR + (squareR - capR) * startT
    const haloPos = centeredPulseBox(visualW, restH, haloW, haloH)
    const pillPos = centeredPulseBox(visualW, restH, pillW, pillH)
    const startFont = startNavFont(rightDesign)
    const startWord = startNavPickLabel(t('ui.start'), t('ui.start.short'), startFont, Math.max(8, rightDesign - 16))
    // Flex slot stays at navW so expanding Start cannot shift or resize the centered
    // strip. The visual + hit box grow to the right (overflow visible). Pulse is
    // centered on the visual button so the ring grows evenly as the pill scales.
    return (
      <UiBox
        width={layoutW}
        height={restH}
        flexShrink={0}
        overflow="visible"
        backgroundColor={hidden ? CATCHER_BG : undefined}
        uiTransform={{ positionType: 'relative' }}
        onMouseDown={hidden ? swallowUi : undefined}
      >
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { left: 0, top: 0 },
            width: visualW,
            height: restH,
          }}
          onMouseDown={hidden ? swallowUi : onClick}
        >
        {!hidden && pulse && haloAlpha > 0.02 && (
          <UiEntity
            uiTransform={{
              positionType: 'absolute',
              position: { left: haloPos.left, top: haloPos.top },
              width: haloW,
              height: haloH,
            }}
          >
            <UiBox
              width={haloW}
              height={haloH}
              borderRadius={radius * haloScale}
              backgroundColor={Color4.create(1, 1, 0.82, haloAlpha)}
            />
          </UiEntity>
        )}
        {!hidden && (
          <UiEntity
            uiTransform={{
              positionType: 'absolute',
              position: { left: pillPos.left, top: pillPos.top },
              width: pillW,
              height: pillH,
            }}
          >
            <UiBox
              width={pillW}
              height={pillH}
              flexShrink={0}
              justifyContent="center"
              alignItems="center"
              borderRadius={(side === 'right' ? radius : Math.min(layoutW, restH) / 2) * scale}
              backgroundColor={NAV_YELLOW}
            >
              {(!asStart || startT < 0.85) && (
                <UiBox
                  width={chevW}
                  height={chevH}
                  flexShrink={0}
                  uiBackground={atlasBg(chev.uvs, chev.src)}
                />
              )}
              {asStart && (
                <Label {...UI_FONT_BOLD}
                  value={`<b>${startWord}</b>`}
                  fontSize={Math.max(1, u(startFont))}
                  color={Color4.create(0.08, 0.08, 0.1, Math.min(1, startT * 1.4))}
                  textAlign="middle-center"
                  uiTransform={{ width: '100%', height: Math.max(1, Math.round(u(startFont) * 1.2)) }}
                />
              )}
            </UiBox>
          </UiEntity>
        )}
        </UiEntity>
      </UiBox>
    )
  }

  const spacer = (w: number) => (
    <UiBox
      width={u(w)}
      height="100%"
      flexShrink={0}
      backgroundColor={CATCHER_BG}
      onMouseDown={swallowUi}
    />
  )

  const bodyLeft = u(m.navW + m.gap + m.leftColW + m.gap) + Math.round((u(m.bodyW) - bodyPill.width) / 2)
  const bodyTop = u(m.panelH + m.gap)
  const dropH = Math.max(1, Math.round(bodyPill.height * bodyReveal))
  // Docked at the bottom there is no room under the banner, so the body pill opens upward.
  const bodyTopPos = docked ? -(dropH + u(m.gap)) : bodyTop
  // Reserved for the tallest body in any language, so the strip never jumps when
  // the card or language changes. The pill still hugs its own text and grows down.
  const bodySlotH = docked ? 0 : tutorialBodySlotHeight(tutorialBodyCopies(), m.bodyW, m.bodyFont, BODY_PILL.lineHeight, mobile, m.scale)

  const menuAnim = getHelpMenuAnim()
  if (menuAnim.kind !== 'idle' && menuAnim.startedAt === 0) markHelpMenuAnimStarted(nowMs)
  const animStarted = menuAnim.startedAt === 0 ? nowMs : menuAnim.startedAt
  // Docked (landscape phone): the strip sits dock.bottomGap above the bottom edge, no body slot under it.
  const travel = docked && dock
    ? u(m.panelH) + dock.bottomGap + u(40)
    : u(m.panelH) + u(TL.bottomMargin + m.gap) + bodySlotH + u(40)
  const menuMotion = helpMenuOffsetY(menuAnim.kind, (nowMs - animStarted) / 1000, travel)
  if (menuAnim.kind === 'exit' && menuMotion.done) finishHelpMenuClose()

  const stripBody = (
    <UiBox width={u(m.stripW)} backgroundColor={CATCHER_BG} uiTransform={{ flexDirection: 'column', positionType: 'relative', overflow: 'visible', margin: { bottom: Math.round(-menuMotion.y) } }} onMouseDown={swallowUi}>
      <UiBox
        width="100%"
        height={u(m.panelH)}
        flexShrink={0}
        alignItems="center"
        overflow="visible"
        uiTransform={{ flexDirection: 'row' }}
      >
        {navButton('left')}
        {spacer(m.gap)}
        {langStack}
        {spacer(m.gap)}
        {panelWrap}
        {spacer(m.gap)}
        {navButton('right')}
      </UiBox>
      {bodyReveal > 0.01 && (
        <UiEntity
          uiTransform={{
            positionType: 'absolute',
            position: { left: bodyLeft, top: bodyTopPos },
            width: bodyPill.width,
            height: dropH,
            overflow: 'hidden',
            ...(docked ? ({ flexDirection: 'column', justifyContent: 'flex-end' } as const) : {}),
          }}
        >
          {bodyBox}
        </UiEntity>
      )}
    </UiBox>
  )

  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: 0, top: 0 },
        width: '100%',
        height: '100%',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        alignItems: 'center',
        padding: { bottom: u(TL.bottomMargin + m.gap) + bodySlotH },
        // Landscape phone: dock at the bottom, between the emote and jump buttons.
        ...(docked && dock ? { padding: { bottom: dock.bottomGap, left: dock.padLeft, right: dock.padRight } } : {}),
      }}
    >
      {/* Behind the strip: click-and-drag to orbit. Leaves the Explorer sidebar and chat uncovered. Buttons and HUD sit on top and keep their own hits. A short click does not close help. */}
      {tutorialDragCatcherRects(cw, ch).map((r, i) => (
        <UiEntity
          key={`tut-catcher-${i}`}
          uiTransform={{
            positionType: 'absolute',
            position: { left: r.left, top: r.top },
            width: r.width,
            height: r.height,
          }}
          uiBackground={{ color: CATCHER_BG }}
          onMouseDown={() => { beginTutorialOrbitDrag() }}
          onMouseUp={() => { endTutorialOrbitDrag() }}
        />
      ))}
      {stripBody}
      {tutorialWarmupSprites().map((s, i) => (
        <UiEntity
          key={`tut-warm-${i}`}
          uiTransform={{
            positionType: 'absolute',
            position: { left: -80 - i * 40, top: -80 },
            width: 32,
            height: 32,
            pointerFilter: 'none',
          }}
          uiBackground={{
            textureMode: 'stretch',
            texture: { src: s.src, wrapMode: 'clamp' },
            uvs: s.uvs as number[],
            color: Color4.White(),
          }}
        />
      ))}
    </UiEntity>
  )
}
