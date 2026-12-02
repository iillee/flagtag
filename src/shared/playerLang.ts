/**
 * Language preference helpers shared by the client, the server player doc, and tests.
 * Persistence itself lives on the server (`player:{addr}` / playerDoc.ts).
 */
import { isLang, type Lang } from './i18n'
export type { Lang }

/** Accept a saved lang from a player doc or a network message. Invalid / missing → undefined (caller keeps default EN). */
export function parseSavedLang(value: unknown): Lang | undefined {
  return isLang(value) ? value : undefined
}

/**
 * Decide whether a server-sent language should replace the current session.
 * If the player already picked a language this session, keep it (return null)
 * so a late join response cannot overwrite a fresh click.
 */
export function langAfterServerValue(localChoice: Lang | null, incoming: unknown): Lang | null {
  if (localChoice !== null) return null
  return parseSavedLang(incoming) ?? null
}
