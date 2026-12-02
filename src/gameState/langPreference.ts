/**
 * Persist the player's EN/ES/PT choice on their wallet's player doc, and restore it on join.
 * Guests (no wallet) stay session-only. A late server value will not overwrite a
 * language the player already picked this session; the open tutorial re-renders
 * from getLang()/t() so a value that arrives after the panels open switches in place.
 */
import { getPlayer } from '@dcl/sdk/players'
import { room } from '../shared/messages'
import { setLang, isLang, type Lang } from '../shared/i18n'
import { langAfterServerValue } from '../shared/playerLang'

let localChoice: Lang | null = null

function hasPersistentWallet(): boolean {
  const player = getPlayer()
  return !!player && !!player.userId && !player.isGuest
}

function persistLangIfPossible(): void {
  if (localChoice === null || !hasPersistentWallet()) return
  room.send('setLangPreference', { lang: localChoice })
}

/** Apply a language in this session and, if the player has a wallet, save it on the server. */
export function chooseLang(lang: Lang): void {
  if (!isLang(lang)) return
  setLang(lang)
  localChoice = lang
  persistLangIfPossible()
}

/**
 * Listen for the saved preference and request it immediately so it can arrive
 * before, or just after, the tutorial first renders.
 */
export function initLangPreference(): void {
  room.onMessage('langPreference', (data: { lang?: string }) => {
    const next = langAfterServerValue(localChoice, data?.lang)
    if (next) {
      setLang(next)
      return
    }
    // The player already chose a language this session — persist that instead of applying the stale saved value.
    if (localChoice !== null) persistLangIfPossible()
  })
  room.send('requestLangPreference', { t: Date.now() })
}
