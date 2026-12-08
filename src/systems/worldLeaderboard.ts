/**
 * worldLeaderboard.ts — In-world 3D leaderboard display.
 *
 * Three clickable tabs: "Daily" wins, "All Time" wins and "Latest" (the last rounds' podiums,
 * newest first: round ID + ET time window, then 1st / 2nd / 3rd with seconds; ties share a place).
 * Uses TextShape entities positioned at the Artwork Info board location.
 * Updates every 2 seconds from synced CRDT leaderboard data. Labels follow the player's
 * EN / ES / PT choice (shared/i18n.ts).
 */
import {
  engine, Entity, Transform, TextShape, TextAlignMode,
  pointerEventsSystem, InputAction, MeshRenderer, MeshCollider, Material, ColliderLayer,
} from '@dcl/sdk/ecs'
import { Vector3, Quaternion, Color4 } from '@dcl/sdk/math'
import { getLeaderboardEntries, getAllTimeLeaderboardEntries } from '../gameState/roundsWon'
import { getRecentRounds } from '../gameState/roundHistory'
import { getLang, t } from '../shared/i18n'
import {
  buildLatestRows, latestPageCount, ROUNDS_PER_PAGE, LATEST_ROWS_PER_PAGE, LATEST_LINES_PER_ROUND,
  DEFAULT_BOARD_TAB,
  type LatestRow,
} from '../shared/roundHistory'
import { registerThrottled } from './systemManager'
import { WORLD_FONT_BOLD } from '../shared/uiFonts'


// ── Board config ──
// Pulled 0.5m perpendicular (sideways) from the wall surface
const BOARD_POS = Vector3.create(334.991, 55.467, 339.812)
const BOARD_ROT = Quaternion.fromEulerDegrees(0, -19, 0)

const GOLD = Color4.create(1, 0.84, 0, 1)
const WHITE = Color4.create(1, 1, 1, 1)
const MUTED = Color4.create(0.7, 0.7, 0.75, 1)
const TAB_ACTIVE_BG = Color4.create(0.25, 0.25, 0.3, 0.9)
const TAB_INACTIVE_BG = Color4.create(0.12, 0.12, 0.15, 0.7)
const HEADER_GOLD = GOLD // same gold as Daily 1st-place / the title
const PLACE_LIGHT = Color4.create(0.9, 0.9, 0.95, 1) // 2nd / 3rd place — original Daily/All Time color

// ── State ──
type Tab = 'daily' | 'alltime' | 'latest'
let activeTab: Tab = DEFAULT_BOARD_TAB
let pageOffset = 0
let lastRenderedText = ''
let lastHoverLang = ''
let layoutMode: 'standard' | 'latest' | '' = ''

// ── Entities ──
let parentEntity: Entity
let titleEntity: Entity
let rankEntities: Entity[] = []
let nameEntities: Entity[] = []
let winsEntities: Entity[] = []

let dailyTabEntity: Entity
let dailyTabLabel: Entity
let alltimeTabEntity: Entity
let alltimeTabLabel: Entity
let latestTabEntity: Entity
let latestTabLabel: Entity
let prevBtnEntity: Entity
let prevBtnLabel: Entity
let nextBtnEntity: Entity
let nextBtnLabel: Entity
let pageLabel: Entity

const MAX_ROWS = 10 // rows per page on Daily / All Time
const ROW_ENTITIES = LATEST_ROWS_PER_PAGE // 12: Latest shows 3 rounds x 4 lines on the same text rows

// Layout constants
const COL_RANK_X = -3.2
const COL_NAME_X = -2.4
const COL_WINS_X = 2.6
const COL_RIGHT_EDGE_X = 3.2
const ROW_START_Y = 3.2
const ROW_SPACING = 0.5
// Latest tab: grouped in rounds (header + 3 places). Type matches Daily/All Time
// (Interstate Bold, size 3, original 0.05 outline). Place-to-name gap is intentional
// (names stay in one column so 2nd/3rd line up under 1st). Do not tighten COL_NAME_X.
const LATEST_FONT = 3
const LATEST_LINE_SPACING = 0.40
const LATEST_ROUND_GAP = 0.14
const LATEST_BLOCK_H = LATEST_LINES_PER_ROUND * LATEST_LINE_SPACING + LATEST_ROUND_GAP
const LATEST_START_Y = 3.35
// Three tabs share the board width the two old tabs had (±3.3).
const TAB_WIDTH = 2.1
const TAB_FONT = 3.4

export function setupWorldLeaderboard(): void {
  // Parent at board location
  parentEntity = engine.addEntity()
  Transform.create(parentEntity, {
    position: BOARD_POS,
    rotation: BOARD_ROT,
  })

  // Title
  titleEntity = engine.addEntity()
  Transform.create(titleEntity, {
    position: Vector3.create(0, 5.6, 0.08),
    parent: parentEntity,
  })
  TextShape.create(titleEntity, {
    ...WORLD_FONT_BOLD,
    text: 'LEADERBOARD',
    fontSize: 6,
    textColor: GOLD,
    outlineColor: Color4.Black(),
    outlineWidth: 0.08,
    textAlign: TextAlignMode.TAM_TOP_CENTER,
  })

  // Tab buttons
  const dailyTab = createTabButton(t('board.tab.daily'), Vector3.create(-2.2, 4.0, 0.06), DEFAULT_BOARD_TAB === 'daily')
  dailyTabEntity = dailyTab.box
  dailyTabLabel = dailyTab.label

  const alltimeTab = createTabButton(t('board.tab.alltime'), Vector3.create(0, 4.0, 0.06), DEFAULT_BOARD_TAB === 'alltime')
  alltimeTabEntity = alltimeTab.box
  alltimeTabLabel = alltimeTab.label

  const latestTab = createTabButton(t('board.tab.latest'), Vector3.create(2.2, 4.0, 0.06), DEFAULT_BOARD_TAB === 'latest')
  latestTabEntity = latestTab.box
  latestTabLabel = latestTab.label

  // Leaderboard rows — 3 columns: rank, name, wins (Latest: place, name, seconds on 12 rows)
  for (let i = 0; i < ROW_ENTITIES; i++) {
    const y = ROW_START_Y - i * ROW_SPACING
    const baseProps = { fontSize: 3, textColor: WHITE, outlineColor: Color4.Black(), outlineWidth: 0.05, textAlign: TextAlignMode.TAM_MIDDLE_LEFT }

    const rank = engine.addEntity()
    Transform.create(rank, { position: Vector3.create(COL_RANK_X, y, 0.08), parent: parentEntity })
    TextShape.create(rank, {
    ...WORLD_FONT_BOLD, ...baseProps, text: '' })
    rankEntities.push(rank)

    const name = engine.addEntity()
    Transform.create(name, { position: Vector3.create(COL_NAME_X, y, 0.08), parent: parentEntity })
    TextShape.create(name, {
    ...WORLD_FONT_BOLD, ...baseProps, text: '' })
    nameEntities.push(name)

    const wins = engine.addEntity()
    Transform.create(wins, { position: Vector3.create(COL_WINS_X, y, 0.08), parent: parentEntity })
    TextShape.create(wins, {
    ...WORLD_FONT_BOLD, ...baseProps, text: '' })
    winsEntities.push(wins)
  }

  // Navigation buttons (small circles with arrows)
  const NAV_Y = ROW_START_Y - MAX_ROWS * ROW_SPACING - 0.4

  const prevNav = createNavButton('<', Vector3.create(-1.0, NAV_Y, 0.06))
  prevBtnEntity = prevNav.box
  prevBtnLabel = prevNav.label

  const nextNav = createNavButton('>', Vector3.create(1.0, NAV_Y, 0.06))
  nextBtnEntity = nextNav.box
  nextBtnLabel = nextNav.label

  pageLabel = engine.addEntity()
  Transform.create(pageLabel, { position: Vector3.create(0, NAV_Y, 0.08), parent: parentEntity })
  TextShape.create(pageLabel, {
    ...WORLD_FONT_BOLD,
    text: '',
    fontSize: 2.5,
    textColor: MUTED,
    outlineColor: Color4.Black(),
    outlineWidth: 0.05,
    textAlign: TextAlignMode.TAM_MIDDLE_CENTER,
  })

  // Click handlers (hover texts follow the language, so they are (re)registered by registerClickHandlers)
  registerClickHandlers()

  // Auto-refresh system (every 2s)
  registerThrottled((_dt: number) => {
    updateBoard()
  }, 2.0)

  updateBoard()
}

function setTab(tab: Tab): void {
  if (activeTab === tab) return
  activeTab = tab
  pageOffset = 0
  lastRenderedText = ''
  updateBoard()
}

/** Items per page: leaderboard rows for Daily / All Time, rounds for Latest. */
function pageStep(): number {
  return activeTab === 'latest' ? ROUNDS_PER_PAGE : MAX_ROWS
}

function itemCount(): number {
  if (activeTab === 'latest') return getRecentRounds().length
  return (activeTab === 'daily' ? getLeaderboardEntries() : getAllTimeLeaderboardEntries()).length
}

/** Click handlers with language-aware hover text. Removing first makes re-registering safe. */
function registerClickHandlers(): void {
  lastHoverLang = getLang()
  const bind = (entity: Entity, hoverText: string, onClick: () => void) => {
    pointerEventsSystem.removeOnPointerDown(entity)
    pointerEventsSystem.onPointerDown(
      { entity, opts: { button: InputAction.IA_POINTER, hoverText, maxDistance: 20 } },
      onClick
    )
  }
  bind(dailyTabEntity, t('board.hover.daily'), () => setTab('daily'))
  bind(alltimeTabEntity, t('board.hover.alltime'), () => setTab('alltime'))
  bind(latestTabEntity, t('board.hover.latest'), () => setTab('latest'))
  bind(prevBtnEntity, t('board.hover.prev'), () => {
    if (pageOffset > 0) { pageOffset = Math.max(0, pageOffset - pageStep()); lastRenderedText = ''; updateBoard() }
  })
  bind(nextBtnEntity, t('board.hover.next'), () => {
    if (pageOffset + pageStep() < itemCount()) { pageOffset += pageStep(); lastRenderedText = ''; updateBoard() }
  })
}

function createTabButton(label: string, localPos: Vector3, isActive: boolean): { box: Entity; label: Entity } {
  const box = engine.addEntity()
  Transform.create(box, {
    position: localPos,
    scale: Vector3.create(TAB_WIDTH, 0.8, 0.1),
    parent: parentEntity,
  })
  MeshRenderer.setBox(box)
  MeshCollider.setBox(box, ColliderLayer.CL_POINTER)
  Material.setPbrMaterial(box, {
    albedoColor: isActive ? TAB_ACTIVE_BG : TAB_INACTIVE_BG,
  })

  const labelEnt = engine.addEntity()
  Transform.create(labelEnt, {
    position: Vector3.create(0, 0, -0.6),
    scale: Vector3.create(1 / TAB_WIDTH, 1 / 0.8, 1),
    parent: box,
  })
  TextShape.create(labelEnt, {
    ...WORLD_FONT_BOLD,
    text: label,
    fontSize: TAB_FONT,
    textColor: isActive ? GOLD : MUTED,
    outlineColor: Color4.Black(),
    outlineWidth: 0.06,
    textAlign: TextAlignMode.TAM_MIDDLE_CENTER,
  })

  return { box, label: labelEnt }
}

function createNavButton(arrow: string, localPos: Vector3): { box: Entity; label: Entity } {
  const box = engine.addEntity()
  Transform.create(box, {
    position: localPos,
    scale: Vector3.create(0.7, 0.7, 0.1),
    parent: parentEntity,
  })
  MeshRenderer.setSphere(box)
  MeshCollider.setSphere(box, ColliderLayer.CL_POINTER)
  Material.setPbrMaterial(box, { albedoColor: TAB_INACTIVE_BG })

  const labelEnt = engine.addEntity()
  Transform.create(labelEnt, {
    position: Vector3.create(0, 0, -0.6),
    scale: Vector3.create(1 / 0.7, 1 / 0.7, 1),
    parent: box,
  })
  TextShape.create(labelEnt, {
    ...WORLD_FONT_BOLD,
    text: arrow,
    fontSize: 4,
    textColor: WHITE,
    outlineColor: Color4.Black(),
    outlineWidth: 0.06,
    textAlign: TextAlignMode.TAM_MIDDLE_CENTER,
  })

  return { box, label: labelEnt }
}

function updateBoard(): void {
  // Language can change at any time (title splash / help toggle): refresh hover texts once per change.
  if (getLang() !== lastHoverLang) registerClickHandlers()

  const total = itemCount()
  const step = pageStep()

  // Clamp page offset
  if (pageOffset >= total) pageOffset = Math.max(0, Math.floor((total - 1) / step) * step)
  if (pageOffset < 0) pageOffset = 0
  const pageIndex = Math.floor(pageOffset / step)

  let renderKey: string
  let latestRows: LatestRow[] = []
  let top: { name: string; roundsWon: number }[] = []
  if (activeTab === 'latest') {
    latestRows = buildLatestRows(getRecentRounds(), pageIndex, {
      round: t('board.round'),
      empty: t('board.latest.empty'),
      lang: getLang(),
    })
    renderKey = 'latest|' + getLang() + '|' + pageIndex + '|' + latestRows.map(r => `${r.kind}:${r.rank}:${r.name}:${r.value}`).join(',')
  } else {
    const allEntries = activeTab === 'daily' ? getLeaderboardEntries() : getAllTimeLeaderboardEntries()
    top = allEntries.slice(pageOffset, pageOffset + MAX_ROWS)
    // Skip update if nothing changed
    renderKey = activeTab + '|' + getLang() + '|' + pageOffset + '|' + top.map(e => `${e.name}:${e.roundsWon}`).join(',')
  }
  if (renderKey === lastRenderedText) return
  lastRenderedText = renderKey

  // Title + tab labels (localized)
  TextShape.getMutable(titleEntity).text = t('board.title')
  TextShape.getMutable(dailyTabLabel).text = t('board.tab.daily')
  TextShape.getMutable(alltimeTabLabel).text = t('board.tab.alltime')
  TextShape.getMutable(latestTabLabel).text = t('board.tab.latest')

  // Tab styling
  Material.setPbrMaterial(dailyTabEntity, { albedoColor: activeTab === 'daily' ? TAB_ACTIVE_BG : TAB_INACTIVE_BG })
  Material.setPbrMaterial(alltimeTabEntity, { albedoColor: activeTab === 'alltime' ? TAB_ACTIVE_BG : TAB_INACTIVE_BG })
  Material.setPbrMaterial(latestTabEntity, { albedoColor: activeTab === 'latest' ? TAB_ACTIVE_BG : TAB_INACTIVE_BG })
  TextShape.getMutable(dailyTabLabel).textColor = activeTab === 'daily' ? GOLD : MUTED
  TextShape.getMutable(alltimeTabLabel).textColor = activeTab === 'alltime' ? GOLD : MUTED
  TextShape.getMutable(latestTabLabel).textColor = activeTab === 'latest' ? GOLD : MUTED

  if (activeTab === 'latest') renderLatestRows(latestRows)
  else renderStandardRows(top)

  // Nav buttons — show/hide based on whether there are more pages
  const hasPrev = pageOffset > 0
  const hasNext = pageOffset + step < total
  const totalPages = activeTab === 'latest' ? latestPageCount(getRecentRounds()) : Math.ceil(total / MAX_ROWS)
  const currentPage = pageIndex + 1

  TextShape.getMutable(prevBtnLabel).textColor = hasPrev ? WHITE : MUTED
  Material.setPbrMaterial(prevBtnEntity, { albedoColor: hasPrev ? TAB_INACTIVE_BG : Color4.create(0.08, 0.08, 0.1, 0.4) })
  TextShape.getMutable(nextBtnLabel).textColor = hasNext ? WHITE : MUTED
  Material.setPbrMaterial(nextBtnEntity, { albedoColor: hasNext ? TAB_INACTIVE_BG : Color4.create(0.08, 0.08, 0.1, 0.4) })
  TextShape.getMutable(pageLabel).text = totalPages > 1 ? `${currentPage} / ${totalPages}` : ''
}

/** Switch the shared text rows between the standard (10 rows) and Latest (12 rows) geometry. */
function applyLayout(mode: 'standard' | 'latest'): void {
  if (layoutMode === mode) return
  layoutMode = mode
  for (let i = 0; i < ROW_ENTITIES; i++) {
    let y: number
    if (mode === 'latest') {
      y = LATEST_START_Y - Math.floor(i / LATEST_LINES_PER_ROUND) * LATEST_BLOCK_H - (i % LATEST_LINES_PER_ROUND) * LATEST_LINE_SPACING
    } else {
      y = ROW_START_Y - i * ROW_SPACING
    }
    for (const list of [rankEntities, nameEntities, winsEntities]) {
      Transform.getMutable(list[i]).position.y = y
    }
    for (const list of [rankEntities, nameEntities, winsEntities]) {
      TextShape.getMutable(list[i]).fontSize = mode === 'latest' ? LATEST_FONT : 3
    }
    // Value column: seconds sit flush with the right edge on Latest, wins stay left-aligned at 2.6.
    Transform.getMutable(winsEntities[i]).position.x = mode === 'latest' ? COL_RIGHT_EDGE_X : COL_WINS_X
    TextShape.getMutable(winsEntities[i]).textAlign = mode === 'latest' ? TextAlignMode.TAM_MIDDLE_RIGHT : TextAlignMode.TAM_MIDDLE_LEFT
    Transform.getMutable(nameEntities[i]).position.x = COL_NAME_X
  }
}

function renderStandardRows(top: { name: string; roundsWon: number }[]): void {
  applyLayout('standard')
  // Rows — 3 columns
  for (let i = 0; i < ROW_ENTITIES; i++) {
    const rankTs = TextShape.getMutable(rankEntities[i])
    const nameTs = TextShape.getMutable(nameEntities[i])
    const winsTs = TextShape.getMutable(winsEntities[i])
    if (i < top.length && i < MAX_ROWS) {
      const entry = top[i]
      const r = pageOffset + i + 1
      const color = r === 1 ? GOLD : r <= 3 ? PLACE_LIGHT : WHITE
      const displayName = entry.name.length > 18 ? entry.name.slice(0, 16) + '..' : entry.name

      rankTs.text = `${r}.`
      rankTs.textColor = color
      nameTs.text = displayName
      nameTs.textColor = color
      winsTs.text = `${entry.roundsWon}`
      winsTs.textColor = color
    } else {
      rankTs.text = ''
      nameTs.text = ''
      winsTs.text = ''
    }
  }
}

function renderLatestRows(rows: LatestRow[]): void {
  applyLayout('latest')
  for (let i = 0; i < ROW_ENTITIES; i++) {
    const row = rows[i]
    const rankTs = TextShape.getMutable(rankEntities[i])
    const nameTs = TextShape.getMutable(nameEntities[i])
    const winsTs = TextShape.getMutable(winsEntities[i])
    if (!row || row.kind === 'blank') {
      rankTs.text = ''
      nameTs.text = ''
      winsTs.text = ''
      continue
    }
    // Header / empty-state lines start at the left edge (under the rank column); player lines use the name column.
    const wide = row.kind === 'header' || row.kind === 'empty'
    Transform.getMutable(nameEntities[i]).position.x = wide ? COL_RANK_X : COL_NAME_X
    const color =
      row.kind === 'header' ? HEADER_GOLD
      : row.kind === 'empty' ? MUTED
      : row.place === 1 ? GOLD
      : row.place <= 3 ? PLACE_LIGHT
      : WHITE
    rankTs.text = row.rank
    rankTs.textColor = color
    nameTs.text = row.name
    nameTs.textColor = color
    winsTs.text = row.value
    // White matches Daily's regular row color; muted grey vanished on the wall.
    winsTs.textColor = row.kind === 'header' ? WHITE : color
  }
}
