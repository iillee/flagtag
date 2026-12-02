/**
 * Zones the tutorial drag catcher must leave uncovered so Explorer chrome
 * (left sidebar / rail and bottom-left chat) still receives clicks.
 *
 * Our own strip (Back slot, languages, banner, Next, body) swallows pointer
 * events in the UI so they never start a drag. Coordinates match
 * PrimaryPointerInfo (origin top-left, y grows downward).
 */
export const EXPLORER_CHROME = {
  /** Left explorer rail, in canvas pixels. */
  sidebarW: 72,
  /** Bottom-left chat panel allowance. */
  chatW: 440,
  chatH: 320
} as const

/** True when (x, y) sits on the Explorer sidebar or chat. */
export function isExplorerChromePoint(x: number, y: number, canvasW: number, canvasH: number): boolean {
  if (!(canvasW > 0) || !(canvasH > 0)) return false
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false
  if (x < EXPLORER_CHROME.sidebarW) return true
  if (x < EXPLORER_CHROME.chatW && y > canvasH - EXPLORER_CHROME.chatH) return true
  return false
}

export interface CatcherRect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Full-screen drag-catcher pieces that leave the Explorer sidebar and chat
 * uncovered, so those clicks neither close help nor get blocked by the scene UI.
 */
export function tutorialDragCatcherRects(canvasW: number, canvasH: number): CatcherRect[] {
  const w = canvasW > 0 ? canvasW : 0
  const h = canvasH > 0 ? canvasH : 0
  if (!(w > 0) || !(h > 0)) return []
  const { sidebarW, chatW, chatH } = EXPLORER_CHROME
  const side = Math.min(sidebarW, w)
  const chatBoxW = Math.min(Math.max(chatW, side), w)
  const chatBoxH = Math.min(chatH, h)
  const rects: CatcherRect[] = []
  const mainH = Math.max(0, h - chatBoxH)
  if (w - side > 0 && mainH > 0) {
    rects.push({ left: side, top: 0, width: w - side, height: mainH })
  }
  if (w - chatBoxW > 0 && chatBoxH > 0) {
    rects.push({ left: chatBoxW, top: h - chatBoxH, width: w - chatBoxW, height: chatBoxH })
  }
  return rects
}
