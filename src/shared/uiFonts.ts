/**
 * Shared typography for every on-screen label.
 *
 * Pass these objects onto SDK Labels, Inputs and TextShapes. Always keep
 * `font: 'sans-serif'` as the engine fallback if the .ttf cannot be loaded.
 *
 * Interstate is Copyright (c) The Font Bureau, Inc., 2003. See assets/fonts/NOTICE.txt.
 *
 * ES/PT accents (áéíóúãõçñ and their capitals) are in both TTFs. Glyphs this
 * family cannot draw — or draws as a broken substitute in DCL, including the
 * close × (U+00D7), scrollbar triangles, arrows and emoji — stay on the
 * default sans-serif via UI_FONT_SYMBOL, with no fontSrc.
 */
export const FONT_INTERSTATE_BOLD = 'assets/fonts/Interstate-Bold.ttf'
export const FONT_INTERSTATE = 'assets/fonts/Interstate-Regular.ttf'

export const UI_FONT_FALLBACK = 'sans-serif' as const

/** Headings, badges, numbers, buttons and short labels. */
export const UI_FONT_BOLD = {
  font: UI_FONT_FALLBACK,
  fontSrc: FONT_INTERSTATE_BOLD,
} as const

/** Body copy, hints, taglines and other descriptive text. */
export const UI_FONT_BODY = {
  font: UI_FONT_FALLBACK,
  fontSrc: FONT_INTERSTATE,
} as const

/**
 * Symbols Interstate lacks or mis-renders in this SDK (×, ▲, ▼, arrows, emoji).
 * Do not set fontSrc here.
 */
export const UI_FONT_SYMBOL = {
  font: UI_FONT_FALLBACK,
} as const

/** World-space TextShape equivalent of UI_FONT_BOLD. */
export const WORLD_FONT_BOLD = {
  fontSrc: FONT_INTERSTATE_BOLD,
} as const
