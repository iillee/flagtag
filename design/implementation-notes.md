# Implementation notes — Flag Tag (current build)

Technical companion to `design/gdd.md`. Written 2026-12-08 from the repo (branch `tutorial-pass`, HEAD `988820f` plus uncommitted work) and the deployed world. These are readings of the code, not owner decisions. Nothing here is a plan.

## Verifying what is deployed (recipe)

1. `GET https://worlds-content-server.decentraland.org/world/flagtag.dcl.eth/about` returns `configurations.scenesUrn`; take the entity id (2026-12-08: `bafkreifrh6dlb3mxsjar4hzu37qojcp6q2wqbtp7c56yh2rbkweccgij3a`).
2. `GET …/contents/<entity id>` is the entity JSON: `timestamp` (1796669258093 = 2026-12-07 1:47:38 PM ET), `metadata` (a copy of `scene.json`) and the `content` file list with hashes.
3. `bin/index.js` hash `bafybeibg7lqqk4svhzvx6zpj2xutlc57wkdmv4wsqmorajuj75u6nekzo4`. Fetch `…/contents/<hash>` and compare SHA-256 with the local `bin/index.js`. 2026-12-08: both `532f128600cb5a8a25405d23c695c6cf0fbdd3462b394392a0827c3ea5dfad52`, 1,195,678 bytes.
4. Client and server run from the same bundle, so a matching bundle covers server logic too.
5. Limits: assets and the composite were not hashed against the entity; server env vars are invisible.

## Source map

- `src/index.ts` branches on `isServer()`. `src/server/` holds all authority: `server.ts` (boot), `serverState.ts`, `flagLogic.ts` (pickup, steal, drop, hold time), `combat.ts` (boomerang, banana, bomb, orbit, validation), `roundManager.ts` (countdown, lightning, updrafts, round end), `podium.ts` (ranking, payloads, Discord text, PostHog props), `economy.ts` (coins, store buys, blessing, death penalty, language preference), `leaderboard.ts`, `roundHistoryStore.ts`, `playerDoc.ts` + `safeStorage.ts` (persistence), `ghostSystem.ts`, `mushroomSystem.ts`, `playerTracking.ts`, `analytics.ts`, `posthog.ts`, `identitySweep.ts`.
- `src/shared/` is pure data and rules used by both sides: `constants.ts`, `coins.ts`, `upgrades.ts`, `components.ts`, `messages.ts`, `i18n.ts`, `playerLang.ts`, `dayNight.ts`, `roundHistory.ts`, `tutorialCards.ts`, `tutorialLayout.ts`, `tutorialCam.ts`, `helpMode.ts`, `mobileLayout.ts`, `textMetrics.ts`, `uiFonts.ts`, `music*.ts`, `idleFollow.ts`, `flagFollowCam.ts`.
- Client: `src/systems/` (about 50 files; boomerang code in `systems/projectile/`), `src/ui/` (desktop and mobile layouts, screens), `src/ui2/layers/` (28 layers on the DUCK UI kit, pinned at 0.2.7; `USE_NEW_UI = true`), `src/gameState/` (client state), `src/themes/flagtag/`.
- Counts: `src/` has 223 files; 53 Jest files in `test/`.

## Rules worth knowing (all from code)

- **Match id:** `YYYYMMDD-HH-NN`, UTC, NN is the 5-minute slot 01–12 (`computeMatchId` in `roundManager.ts`).
- **Ranking:** whole seconds (floor), competition ranking (1,1,3), only scores above zero. One ranking feeds the client payload, coin bonuses, win credit, Discord and PostHog (`podium.ts`). Stage slots = 3; the stage list sorts by place, then raw seconds, then wallet.
- **Round end order:** flush hold-time accumulator → read scores by wallet (max per wallet, not sum) → rank → reset flag to a random spawn point → send `respawnPlayers` with `winnersJson` → reset hold times and clear traps, bombs, projectiles, orbits, cooldowns, lightning state → respawn mushroom → async: coins, daily and all-time boards, lifetime wins and hold time, round history, Discord post, PostHog events. Everything that mutates scoring state runs before the first `await`.
- **Coins at round end** (`computeRoundAwards`): participation 1 (everyone who joined the round, including zero scorers), hold coins floor(seconds × 0.1), placement bonus by shared place [5, 3, 1].
- **Pickup:** server accepts 4.75 m (`pickupRadius.ts`); client auto-pickup uses 4.5 m. Steal: 1.8 m horizontal, 2.5 m vertical cap, 3 s immunity (`constants.ts`). After lightning or death the victim is excluded from steal candidacy for a little longer than the respawn (10 s plus a margin, `flagLogic.ts`).
- **Boomerang cooldowns:** server base 1.0 s (yellow 0.2 s between its two shots); client adds extra cooldown by variant (red 1, yellow 2, green 4, blue 1 or 2 depending on charge). Max 1 active (2 for yellow). Server hit radius 2 m (× charge scale for blue, clamped 1–3). Orbit: server 3.5 s, ring 4 m plus 2 m hit radius, cooldown 7 s; client visual radius 3 m.
- **Bomb:** pool of 12; fuse 5 s; blast 6 m; server stagger 3 s (client constant says 1 s); impact explosion when dropped from 3 m or higher.
- **Pools:** 40 trap entities, 30 projectile entities, 12 bombs, all with matching sync-id pools.
- **Lightning:** `getLightningStrikeChance(points)` piecewise-linear as in the GDD; roll every 5 s, 3 s warning, strike sends `lightningStrike` with the victim; the strike position uses the carrier or the flag.
- **Updrafts:** 49 chimneys; two active at once, each rotates every 60 s, staggered 30 s.
- **Ghosts:** spawn only in night rounds (odd UTC round index), first spawn 10 s into the night, then every 20 s, max 5; respawn cooldown 30 s; detect radius 20 m; scare time 3 s on the client.
- **Mushroom:** server picks candidate points inside radius 100 around (372.75, 349.5); the client raycasts to place it; claim radius 16 m; 2 s pickup cooldown; boost 20 s.
- **Coins in the world:** server claim radius 16 m (client 2.5 m), at most 20 claims per 3 s window per player, 5 s scan confirmation. Respawn: one empty spot every 10 s.
- **Blessing:** `checkBlessing` → `beginBlessing` → `requestBlessing`; the server voids the ritual if the player leaves the pedestal area during it; one claim per UTC day; 6 coins.
- **Death penalty:** `deathPenalty` message from the client; server ignores repeats within 3 s and takes `min(10, balance)`.
- **Day/night:** `dayNight.ts`. Even round index = day. Sky blends over the last 10 s of each round. Scene lights may turn on 15 s before night and off 15 s after dawn. Both sides use `Date.now()`.

## Sync and messages

- Synced components (CRDT): `Flag`, `PlayerFlagHoldTime`, `CountdownTimer`, `LeaderboardState`, `AllTimeLeaderboardState`, `RoundHistoryState`, `Ghost`, `CoinState` (sync id 300), `PlayerWallet`, `PlayerUpgrades`, `PlayerLifetimeWins`, `PlayerLifetimeHoldTime`. All use `validateBeforeChange` so only the auth server writes.
- High-churn combat visuals use room messages, not synced entities. Messages are defined in `src/shared/messages.ts`.
- Language: client sends a language choice; server stores it in the player doc and returns `langPreference` on join (`requestLangPreference`, `sendLangPreference` in `economy.ts`; `playerLang.ts`).

## Persistence

See `docs/STORAGE.md`. Short form: one `player:{addr}` document (`coins`, `upgrades`, `wins`, `holdTime`, `blessing`, language), write-behind; board keys for daily, all-time (sync cap 250 entries), and `recentRounds` (ring buffer of 15, merged and deduped, never overwritten from a failed read). Storage latency is about 2 s, so handlers answer from memory.

## Analytics

- `server/posthog.ts` reads `POSTHOG_PROJECT_TOKEN` and `POSTHOG_HOST` with `EnvVar.get`; with no token it logs "analytics disabled". Calls are fire-and-forget.
- Events: `player_joined` (`name`, `concurrent_players`, `total_visitors_today`) plus `$identify` (wallet, name); `player_left` (`session_seconds`, `total_seconds_today`, `deaths`, `coin_balance`, `bananas_dropped`, `boomerangs_fired`, `lifetime_hold_seconds`); `round_ended` from `handleRoundEnd` with distinct id `flagtag-server` (`match_id`, `round_end_utc`, `player_count`, `max_hold_seconds`, `winner_name`, `winner_id`, `top_players`, `first_/second_/third_` name, wallet, seconds and tied, `scorer_count`, `participant_count`, `any_tie`, `lifetime_hold_times`); `round_placement` per podium finisher with the wallet as distinct id; `server_diag` (health, rejection counts).
- Discord webhooks: `DISCORD_ROUND_WINNER_WEBHOOK`, `DISCORD_PLAYER_JOIN_WEBHOOK`, `DISCORD_MAILBOX_WEBHOOK`. Preview runs do not post winners. Names are sanitised and mentions are disabled.
- Terminal: `src/systems/terminalSystem.ts` opens the shared PostHog dashboard; tooltip "view winner data".

## Leaderboard board

`src/systems/worldLeaderboard.ts`: TextShape entities at (334.991, 55.467, 339.812), rotated −19°. Rows per page: 10 on Daily and All Time, 12 text rows on Latest (3 rounds × 4 lines). Refresh every 2 s. `DEFAULT_BOARD_TAB = 'latest'`. Eastern-time label uses its own DST rule (`easternOffsetHours` in `shared/roundHistory.ts`).

## Tutorial and onboarding

- Cards: composed at runtime (panel, badge, title, icon sprites from atlases). Three 1024×1024 atlases: `atlas-ui-v9.png`, `atlas-anim-v9.png`, `atlas-anim-card2-v11.png` (card 3 shares the card-2 sheet). A fourth atlas and a 1024×2048 sheet failed to load in the live world, so keep sheets at 1024 or less and avoid new live textures. All sheets are preloaded at start (`tutorialTexturePreload.ts`).
- `overlayState` starts with the tutorial visible. `beginOnboarding()` only opens the tutorial. The flag camera (`tutorialCam.ts`, run in `idleFollowSystem.ts`) glides in 1.8 s, orbits, glides out 0.8 s, with a 180 s cap. Avatar input is locked only while the camera runs.
- Idle spectator: 30 s idle (`IDLE_FOLLOW_DELAY_SEC`), 0.45 m movement threshold.

## Mobile

- Layout: `MobileLayoutLayer` + `src/ui/layouts/MobileLayout.tsx`. `src/shared/mobileLayout.ts` holds the native-control geometry as fractions of canvas height (jump centre 0.258 right, 0.171 bottom, radius 0.108; emote 0.26 right; gaps 0.0625 and 0.03), measured from screenshots on one Android phone (canvas about 1616×720). They are estimates.
- Text: `src/shared/textMetrics.ts` has generated advance-width tables for Interstate Bold and Regular. The engine under-measures Interstate on auto-width labels and wraps early; labels use `textWrap="nowrap"` with fitted widths.
- `TouchScreenControls.hide` hides pointer, E, F and number buttons; jump stays.
- Mobile models: `d20-*-mobile.glb` variants exist; lights have a dual-target gate (`sceneLightGate.ts`).

## Checks I could not do

- Whether the live server has `POSTHOG_*` and the Discord variables set.
- Frame rate on any named device.
- Podium and credits durations (no constant found; older doc says 15 s each).
- Purpose and text of the gravestone popup.
- Whether Boomerang E-key path and button path share the same client cooldown values for every colour (button path read in full; key path read in part).
- Scene composite and model hashes against the deployed entity.

## Out of date: `docs/GAME_DESIGN_DOCUMENT.md` and `src/shared/i18n.ts` header

The older design doc differs from the code in the places listed in `gdd.md` Appendix B15. The `i18n.ts` header comment says "the client has no durable per-player storage, so the choice lasts for the session"; language is now saved on the server per wallet.
