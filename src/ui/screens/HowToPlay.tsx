/**
 * HowToPlay — 4-step tutorial strip along the BOTTOM of the screen.
 * Shared between desktop and mobile. Every load starts with it open; "?" reopens it later.
 *
 * While it is open the camera sits on the flag (systems/idleFollowSystem.ts). Each card is
 * COMPOSED from DUCK components (UiBox / Background): a dark rounded panel with a white
 * border, a live white '1/4' badge, a vertical divider, a live yellow title and icon sprites
 * sampled from a single atlas (assets/images/tutorial/atlas-v2.png) via UV quads. The atlas is
 * also preloaded at scene start so the icons do not pop in late.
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
 * help. Help closes only from the red X on every banner, or from Next on the last card.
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
import { TUTORIAL_ATLAS, TUTORIAL_CARDS, TUTORIAL_NAV, CARD1_ANIM_LEFT_EXTEND, card1RowsAt, type IconItem, type IconRow, type TutorialCard } from '../../shared/tutorialCards'
import {
  TL, tutorialMetrics, tutorialSkinnyBody, BODY_PILL, navChevronSize, iconGroupSize, iconGroupScale, balancedTwoLineTitle, tutorialBadgeLeft, tutorialBadgeBoxW
} from '../../shared/tutorialLayout'
import { t, getLang, LANGS, LANG_LABEL } from '../../shared/i18n'
import { chooseLang } from '../../gameState/langPreference'
import { stepBodyReveal, TUTORIAL_BODY_LEAVE_GRACE_MS, tutorialNavPulseScale, tutorialNavPulseWave, TUTORIAL_NAV_PULSE, centeredPulseBox } from '../../shared/tutorialHover'
import { tutorialDragCatcherRects } from '../../shared/tutorialClickIgnore'
import { FONT_INTERSTATE, FONT_INTERSTATE_BOLD } from '../../shared/uiFonts'
import { cardSlideProgress, cardSlideX, helpMenuOffsetY } from '../../shared/helpMenuAnim'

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
let bodyRevealAt = 0
let cardSlideFrom = 0
let cardSlideDir: 1 | -1 = 1
let cardSlideStartedAt = 0

function resetBodyForPage(page: number): void {
  if (bodyPage === page) return
  bodyPage = page
  bodyHover = false
  bodyTapped = false
  bodyReveal = 0
  bodyHideAt = 0
}

const atlasBg = (uvs: readonly number[]) => ({
  textureMode: 'stretch' as const,
  texture: { src: TUTORIAL_ATLAS.src, wrapMode: 'clamp' as const },
  uvs: uvs as number[],
  color: Color4.White(),
})

export function HowToPlayOverlay() {
  const mobile = isMobile()
  const canvas = UiCanvasInformation.getOrNull(engine.RootEntity)
  const cw = canvas && canvas.width > 0 ? canvas.width : 1920
  const ch = canvas && canvas.height > 0 ? canvas.height : 1080
  const m = tutorialMetrics(cw, ch, { mobile })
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

  // ── Composed panel ───────────────────────────────────────────────────────

  const renderFace = (pageIndex: number, keyPrefix: string) => {
    const faceCard: TutorialCard = TUTORIAL_CARDS[pageIndex]
    const faceTitle = balancedTwoLineTitle(t(faceCard.title))
    const faceRows = pageIndex === 0 ? card1RowsAt(nowMs - card1AnimStartedAt) : faceCard.rows
    const extend = (!m.stacked && pageIndex === 0) ? CARD1_ANIM_LEFT_EXTEND : 0
    const iconK = iconGroupScale(faceCard, m.iconAreaW + extend, m.iconAreaH)
    const iconGroup = iconGroupSize(faceCard)

    const renderIcon = (item: IconItem, i: number, row: IconRow, ri: number) => {
      const margin = i > 0 ? { left: u(row.gap * iconK) } : undefined
      if (item.kind === 'sprite') {
        return (
          <UiBox
            key={`${keyPrefix}-icon-${ri}-${i}`}
            width={u(item.w * iconK)}
            height={u(item.h * iconK)}
            flexShrink={0}
            margin={margin}
            uiBackground={atlasBg(item.uvs)}
          />
        )
      }
      const sub = item.subKey ? t(item.subKey) : ''
      const subFont = item.subFont ?? Math.round(item.font * 0.5)
      const titleLabel = (
        <Label
          value={`<b>${item.text}</b>`}
          fontSize={u(item.font * iconK)}
          color={TITLE_YELLOW}
          font="sans-serif"
          fontSrc={FONT_INTERSTATE_BOLD}
          textAlign="middle-center"
          uiTransform={{ width: '100%', height: u(item.font * 1.1 * iconK) }}
        />
      )
      if (sub) {
        return (
          <UiBox
            key={`${keyPrefix}-icon-${ri}-${i}`}
            width={u(item.w * iconK)}
            height={u(item.h * iconK)}
            flexShrink={0}
            margin={margin}
            justifyContent="center"
            alignItems="center"
            uiTransform={{ flexDirection: 'column' }}
          >
            {titleLabel}
            <Label
              value={`<b>${sub}</b>`}
              fontSize={u(subFont * iconK)}
              color={WHITE}
              font="sans-serif"
              fontSrc={FONT_INTERSTATE}
              textAlign="middle-center"
              uiTransform={{ width: '100%', height: u(subFont * 1.2 * iconK) }}
            />
          </UiBox>
        )
      }
      return (
        <UiBox
          key={`${keyPrefix}-icon-${ri}-${i}`}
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
            key={`${keyPrefix}-line-${ri}`}
            width={groupW}
            height={u(TL.rowLineH * iconK)}
            flexShrink={0}
            margin={{ top: u(TL.rowGap * iconK), bottom: u(TL.rowGap * iconK) }}
            backgroundColor={PANEL_LINE}
          />
        )
      }
      parts.push(
        <UiBox
          key={`${keyPrefix}-row-${ri}`}
          width={groupW}
          height={u(rowH * iconK)}
          flexShrink={0}
          justifyContent={faceCard.align === 'start' ? 'flex-start' : 'center'}
          alignItems="center"
          uiTransform={{ flexDirection: 'row' }}
        >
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
        <Label
          value={`<b>${pageIndex + 1}/${total}</b>`}
          fontSize={u(m.badgeFont)}
          color={WHITE}
          font="sans-serif"
          fontSrc={FONT_INTERSTATE_BOLD}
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
          <Label
            value={faceTitle.line1}
            fontSize={titleFont}
            color={TITLE_YELLOW}
            font="sans-serif"
            fontSrc={FONT_INTERSTATE_BOLD}
            textAlign="middle-left"
            uiTransform={{ width: '100%', height: titleLineH }}
          />
          <Label
            value={faceTitle.line2}
            fontSize={titleFont}
            color={TITLE_YELLOW}
            font="sans-serif"
            fontSrc={FONT_INTERSTATE_BOLD}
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
        key={keyPrefix}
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

  const slide = sliding ? cardSlideX(slideP, cardSlideDir, u(m.panelW)) : null
  const incomingFace = renderFace(page, 'in')
  const outgoingFace = sliding ? renderFace(cardSlideFrom, 'out') : null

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
  const closeHit = Math.min(
    Math.max(40, u(56)),
    Math.max(24, u(m.panelH) - 2 * closeInset)
  )
  const closeFont = Math.round(closeHit * 0.74)
  const closeBtn = (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { top: closeInset, right: closeInset },
        width: closeHit,
        height: closeHit,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: hudCornerRadius(closeHit / 2),
      }}
      onMouseDown={() => { close() }}
    >
      <Label
        value="<b>×</b>"
        fontSize={closeFont}
        color={Color4.create(0.9, 0.15, 0.15, 1)}
        font="sans-serif"
        textAlign="middle-center"
        uiTransform={{ width: '100%', height: '100%' }}
      />
    </UiEntity>
  )

  const positionedIn = slide ? (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: Math.round(slide.inX) }, width: u(m.panelW), height: u(m.panelH) }}>
      {incomingFace}
    </UiEntity>
  ) : incomingFace
  const positionedOut = slide && outgoingFace ? (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { top: 0, left: Math.round(slide.outX) }, width: u(m.panelW), height: u(m.panelH) }}>
      {outgoingFace}
    </UiEntity>
  ) : null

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
      {positionedOut}
      {positionedIn}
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
            <Label
              value={LANG_LABEL[lang]}
              fontSize={u(m.langFont)}
              color={active ? DARK_TEXT : WHITE}
              font="sans-serif"
              fontSrc={FONT_INTERSTATE_BOLD}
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
      <Label
        value={bodyText}
        fontSize={bodyFont}
        color={Color4.create(BODY_TEXT.r, BODY_TEXT.g, BODY_TEXT.b, bodyReveal)}
        font="sans-serif"
        fontSrc={FONT_INTERSTATE}
        textAlign="middle-center"
        textWrap="wrap"
        uiTransform={{ width: Math.max(1, bodyPill.width - 2 * bodyPill.padX), height: bodyPill.lines * bodyPill.lineH }}
      />
    </UiBox>
  )

  const navButton = (side: 'left' | 'right') => {
    const hidden = side === 'left' && isFirst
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
    const restW = u(m.navW)
    const restH = u(m.navH)
    const pillW = Math.round(restW * scale)
    const pillH = Math.round(restH * scale)
    const haloW = Math.round(restW * haloScale)
    const haloH = Math.round(restH * haloScale)
    const radius = Math.min(restW, restH) / 2
    const haloPos = centeredPulseBox(restW, restH, haloW, haloH)
    const pillPos = centeredPulseBox(restW, restH, pillW, pillH)
    // Layout and hit box stay at the rest size so the pulse does not shift the strip
    // or change the clickable area. Glow and pill are both absolutely centered on
    // the same origin so the ring grows evenly on every side as the pill scales.
    return (
      <UiBox
        width={restW}
        height={restH}
        flexShrink={0}
        overflow="visible"
        backgroundColor={hidden ? CATCHER_BG : undefined}
        uiTransform={{ positionType: 'relative' }}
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
              borderRadius={radius * scale}
              backgroundColor={NAV_YELLOW}
            >
              <UiBox
                width={chevW}
                height={chevH}
                flexShrink={0}
                uiBackground={atlasBg(chev.uvs)}
              />
            </UiBox>
          </UiEntity>
        )}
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

  const menuAnim = getHelpMenuAnim()
  if (menuAnim.kind !== 'idle' && menuAnim.startedAt === 0) markHelpMenuAnimStarted(nowMs)
  const animStarted = menuAnim.startedAt === 0 ? nowMs : menuAnim.startedAt
  const travel = u(m.panelH) + u(TL.bottomMargin + m.gap) + Math.max(u(m.footerH), bodyPill.height) + u(40)
  const menuMotion = helpMenuOffsetY(menuAnim.kind, (nowMs - animStarted) / 1000, travel)
  if (menuAnim.kind === 'exit' && menuMotion.done) finishHelpMenuClose()

  const stripBody = (
    <UiBox width={u(m.stripW)} backgroundColor={CATCHER_BG} uiTransform={{ flexDirection: 'column', positionType: 'relative', margin: { bottom: Math.round(-menuMotion.y) } }} onMouseDown={swallowUi}>
      <UiBox
        width="100%"
        height={u(m.panelH)}
        flexShrink={0}
        alignItems="center"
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
            position: { left: bodyLeft, top: bodyTop },
            width: bodyPill.width,
            height: dropH,
            overflow: 'hidden',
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
        padding: { bottom: u(TL.bottomMargin + m.gap) + Math.max(u(m.footerH), bodyPill.height) },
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
    </UiEntity>
  )
}
