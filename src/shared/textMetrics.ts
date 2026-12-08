/**
 * Text width estimates for Interstate (the UI font), so mobile pills and panels can
 * be sized from the real glyph advances instead of letting the engine measure with a
 * different fallback font (which clipped / wrapped "Pontos:" on Android).
 *
 * Generated from assets/fonts/Interstate-{Bold,Regular}.ttf: advance widths in 1/1000 em
 * for ASCII (32-126) and Latin-1 (160-255), plus a few punctuation marks. Kerning is
 * ignored; textWidthPx() adds a small safety margin so a box never comes out too tight.
 * Pure (no SDK imports).
 */
const ASCII_BOLD: readonly number[] = [290,340,528,740,655,999,700,284,370,370,500,613,272,407,272,470,688,385,683,645,695,668,663,631,702,663,272,272,450,613,450,584,836,750,710,670,707,650,625,698,747,340,650,720,620,835,747,719,680,714,714,661,632,737,714,881,702,714,688,415,470,415,578,500,500,556,562,537,562,538,370,562,584,282,282,551,282,881,584,555,562,562,428,537,442,584,570,742,574,590,554,460,285,460,562]
const LATIN1_BOLD: readonly number[] = [290,340,537,670,638,684,800,700,500,836,477,628,650,407,836,500,486,800,800,800,500,800,724,272,500,800,491,628,800,800,800,584,750,750,750,750,750,750,1038,670,650,650,650,650,340,340,340,340,722,747,719,719,719,719,719,800,719,737,737,737,737,714,680,586,556,556,556,556,556,556,843,537,538,538,538,538,282,282,282,282,555,584,555,555,555,555,555,800,555,584,584,584,584,590,562,590]
const EXTRA_BOLD: Readonly<Record<number, number>> = { 8216: 281, 8217: 281, 8220: 542, 8221: 542, 8211: 460, 8212: 620, 8230: 816, 8226: 490 }
const ASCII_REGULAR: readonly number[] = [270,298,490,700,616,979,680,269,353,353,500,593,254,360,254,446,662,342,633,612,667,636,636,594,670,636,254,254,414,593,414,571,836,712,675,655,679,615,582,678,714,297,603,685,595,808,714,711,653,709,694,626,607,704,688,863,659,689,664,380,446,380,578,500,500,550,570,522,570,554,362,570,570,265,265,529,265,861,570,570,570,570,418,499,403,570,542,741,531,556,527,425,295,425,562]
const LATIN1_REGULAR: readonly number[] = [270,298,522,637,614,639,760,660,500,836,460,588,650,360,836,500,486,760,760,760,500,800,724,254,500,760,484,588,760,760,760,571,712,712,712,712,712,712,1018,655,615,615,615,615,297,297,297,297,694,714,711,711,711,711,711,760,711,704,704,704,704,689,653,581,550,550,550,550,550,550,850,522,554,554,554,554,265,265,265,265,570,570,570,570,570,570,570,760,570,570,570,570,570,556,570,556]
const EXTRA_REGULAR: Readonly<Record<number, number>> = { 8216: 265, 8217: 265, 8220: 500, 8221: 500, 8211: 460, 8212: 620, 8230: 762, 8226: 430 }

/** Fallback advance (1/1000 em) for any glyph not in the tables. */
const FALLBACK_ADVANCE = 620

/** Advance width of one character in 1/1000 em. */
export function glyphAdvance(code: number, bold: boolean): number {
  const ascii = bold ? ASCII_BOLD : ASCII_REGULAR
  const latin1 = bold ? LATIN1_BOLD : LATIN1_REGULAR
  const extra = bold ? EXTRA_BOLD : EXTRA_REGULAR
  if (code >= 32 && code <= 126) return ascii[code - 32]
  if (code >= 160 && code <= 255) return latin1[code - 160] || FALLBACK_ADVANCE
  return extra[code] ?? FALLBACK_ADVANCE
}

/** Width of `text` in em (single line, no kerning). */
export function textWidthEm(text: string, bold: boolean = true): number {
  let sum = 0
  for (let i = 0; i < text.length; i++) sum += glyphAdvance(text.charCodeAt(i), bold)
  return sum / 1000
}

/**
 * Single-line pixel width of `text` at `fontPx`, rounded up with a safety margin
 * (default 6% + 2 px) so labels set to this width with nowrap never wrap or clip.
 */
export function textWidthPx(text: string, fontPx: number, bold: boolean = true, safety: number = 1.06): number {
  return Math.ceil(textWidthEm(text, bold) * fontPx * safety) + 2
}

/**
 * Explicit single-line box for a Label: width from the real glyph advances, height one line
 * (1.25 x font). Pair it with textWrap="nowrap". The engine measures auto-width Labels with a
 * different font than Interstate, so a word can come out a few px too narrow and wrap onto a
 * second line (the "Pontos:" bug); a fitted box never does.
 */
export function fitTextBox(text: string, fontPx: number, bold: boolean = true, minW: number = 0): { width: number, height: number } {
  return { width: Math.max(minW, textWidthPx(text, fontPx, bold)), height: Math.ceil(fontPx * 1.25) }
}