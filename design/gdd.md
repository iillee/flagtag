*Work in progress · grown from `gdd-template.md` · current-state refresh of the shipped build, 2026-12-08*

*Progress: harvested from the repo and the live world, no owner interview. Filled from the repo: §0, §2, §3, §5 (facts), §6, §7 (premise) and Appendix B. Not readable from a repo and left as `TBD:`: promise reasoning, pillars, return hooks, audience, comparables, plan. Nothing here is playtested by the agent. Next useful step: the owner reads the `[agent-decided]` lines and the `TBD:` list.*

# Flag Tag

| | |
|---|---|
| Public experience title | Flag Tag — IP & [Content Policy](https://decentraland.org/content/) status: owner declaration: `TBD: not discussed yet`; name screening: not searched |
| Deployment target | World `flagtag.dcl.eth` (live; scene covers parcels 0,0 to 49,49 = 2,500 parcels, per `scene.json` and the deployed scene entity) |
| Studio / team name | `TBD: not discussed yet` (scene owner wallet `0x1E93…A52b`; scene contact name "ile", no email in `scene.json`) |
| Date | 2026-12-08 |
| Contact (Discord + email) | `TBD: not discussed yet` |

**What this file is.** A description of the game as it is built today. It is not a plan. Version 2 ideas, pitches and one-pagers are out of scope. Facts come from the code on branch `tutorial-pass` (HEAD `988820f` plus uncommitted local work) and from the deployed world. The older file `docs/GAME_DESIGN_DOCUMENT.md` (last edited 2026-10-15) is out of date in several places; see Appendix B15. Technical depth is in `design/implementation-notes.md`. The previous `design/gdd.md` (event and play-to-earn notes of 2026-11-30) is kept word for word in Appendix A and archived at `design/archive/gdd (original 2026-12-08).md`.

---

## 0. TL;DR

| | |
|---|---|
| **Player promise** | You are a castle raider. You hold the flag to score every second, while rivals hunt you with boomerangs, bananas and lightning. `[agent-decided]` |
| **Primary player** | `TBD: not discussed yet` |
| **Current status** | Playable and live 24/7 in a World. Link: https://play.decentraland.org/?realm=flagtag.dcl.eth |
| **Requested round** | `TBD: not discussed yet` (the owner's 2026-11-30 note says Creator Success was not requested) |
| **Live at end of the round** | Today, a player can join a five-minute keep-away round, hold or steal the flag, earn coins and flags, spend them at a chest, and see results on an in-world board. Measured on event nights: 38 unique players on 2026-12-02 (peak 30) and 23 on 2026-12-04 (peak 20). |

---

## 1. Player Promise

**One-line promise**

> You are a castle raider. You hold the flag to score every second, while rivals hunt you with boomerangs, bananas and lightning. `[agent-decided]`

The scene's own store text says: "Multiplayer keep away game with a flag! Five minute rounds running 24/7" (`scene.json`, owner-written). The promise above is a harvest conclusion; "castle raider" is my wording, not the owner's.

**One familiar comparison.** `TBD: not discussed yet`

**Why this game.** `TBD: not discussed yet`

---

## 2. First Minutes & How to Play

Everything in this table is read from the code and is `[agent-decided]` in its wording. The timings estimate the sequence; they are not measured. The 5/10 rule is untested.

| Time | Player experience |
|---|---|
| **0–5 seconds after control** | The how-to-play menu is already open. The camera glides to the flag. Piano music plays. Four cards explain the game; you can switch between English, Spanish and Portuguese. |
| **5–10 seconds** | Card 1 says: hold the flag for one point per second. You close the menu and the camera glides back to you. |
| **10–60 seconds** | You run to the flag and pick it up from a few metres away. Your score counts up. A rival can steal it by bumping into you. |
| **1–3 minutes** | You throw a boomerang (E) or drop a banana (F) to stun the carrier. After 100 seconds of holding, lightning may strike you. |
| **3–10 minutes** | The round ends on the next five-minute mark. A podium shows the top three, then your coins for the round. The next round starts. |
| **Natural stopping point** | After the podium and coin screen, your coins and flags are saved. `TBD: not discussed yet` (what shows tomorrow's reason to return). |

**Player-facing How to Play** `[agent-decided]`

- Grab the flag and hold it.
- Longest hold at round end wins.
- Rivals steal it: bump or throw.

---

## 3. Core Loop

| # | Step (verb) | What the player does (Player input → what they see or hear → what changes) | Why do it again? |
|---|---|---|---|
| 1 | **Chase** | Walk toward the gold beacon over the flag. The server accepts a pickup within about 4.75 m. Standing within 1.8 m of the carrier steals the flag; the new holder has 3 s of steal immunity. | Each round the flag starts at one of three random spawn points. |
| 2 | **Hold** | Carry the flag. The scoreboard adds 1 point per second. Lightning rolls every 5 s once your score is high enough. | Score restarts at zero every round. |
| 3 | **Contest** | Press E to throw a boomerang, F to drop the equipped trap (banana or bomb), 3 to drop the flag. A hit on the carrier forces a drop. | The equipped boomerang and trap change how you fight. They come from the chest. |
| 4 | **Place** | At each UTC five-minute mark the round ends. Podium of the top three (ties share a place), coins, and a flag for the winner. | Coins and flags persist and are saved. |
| 5 | **Spend** | Open a chest. Buy boomerangs, a bomb or music tapes with coins; some also need lifetime flags. | New items need flags you can only win. |

The "Why do it again" cells state what the game does. They are `[agent-decided]` in wording and make no claim about fun.

| | |
|---|---|
| **One complete loop takes** | 5 minutes (one round, always aligned to UTC five-minute marks). It ends with the podium and a coin breakdown. The flag gives its first point within seconds of pickup, so the earliest payoff is far shorter than 90 s. |
| **Decision, challenge, or expression** | Choose which boomerang (Base, Dubs, Orbit, Charge) and which trap (banana or bomb) to equip. Choose when to drop the flag, whom to chase, and when to run for a mushroom (20 s speed boost) or a coin. |
| **Shortest satisfying visit / typical session** | `TBD: not discussed yet` / on the two event nights the median time in game was 44 minutes (2026-12-02) and 45 minutes (2026-12-04), PostHog. That is event behaviour, not a typical day. |
| **Why repetition 10 remains appealing** | `TBD: not discussed yet` |

**Pillars**

`TBD: not discussed yet`

---

## 4. Why Players Come Back

### 4.1 The next-day (D1) sentence

`TBD: not discussed yet`

### 4.2 The progression chain

> **Repeatable action → persistent reward → new capability, status, or social role → new decision or challenge**

What exists in the build today (facts). What a player reaches in a first week is `TBD:` read `coin_balance` and `lifetime_hold_seconds` on the `player_left` PostHog event, and flag counts on the All Time board.

| Moment | What persists or has been built? | What becomes possible next? | How can another player tell? |
|---|---|---|---|
| **End of first session** | Coin balance, lifetime hold seconds, and (after a round win) a lifetime flag. Placement on the Daily and Latest boards. | With 1 flag and 50 coins: the Dubs boomerang. Free from the start: Base boomerang, banana, two music tapes. | Names on the Daily, All Time and Latest boards. |
| **End of first week** | `TBD:` depends on play. See the unlock thresholds in Appendix B4. | Orbit (150 coins, 5 flags), Bomb (200 coins, 5 flags), two paid tapes (150 coins, 3 flags each). | The boomerang colour in the hand is drawn for other players. The All Time board counts wins. |
| **Week 3+** | The Charge boomerang needs 300 coins and 10 flags. One flag per round win, so ten round wins. | Nothing beyond Charge is built. The chest has three tabs and no other content. | All Time board. |

Currency line: coins are earned from pickups in the world, round-end bonuses and a once-a-day pedestal blessing (6 coins). They are spent at the chest and lost on death (10 coins, never below zero). The cap is 10,000. Server checks guard coin claims against fake requests. I found no code that stops a player farming wins in an empty world (see §5, disappearance test), so the abuse risk for coins and event credits is `TBD: not discussed yet`.

### 4.3 Two return hooks

| Selected hook | Exact trigger or timing | What the player anticipates | Reminder channel + no-reminder fallback |
|---|---|---|---|
| **1.** | `TBD: not discussed yet` | | |
| **2.** | `TBD: not discussed yet` | | |

What the owner has already said about return, from Appendix A (2026-11-16 and 2026-11-30 notes): the play-to-earn test measures whether credits bring players back within 7 days after an event. That is a test, not a chosen hook.

---

## 5. Social by Design

| | |
|---|---|
| **The repeatable social loop** | Player A holds the flag → Player B steals it by bumping, or stuns A with a boomerang, banana or bomb → they compete until the round ends → the podium and the boards show who held longest. Read from the rules; `[agent-decided]` in wording. |
| **The disappearance test** | The game still runs with one player: a lone scorer wins the round, gets the placement coins and a flag, and is credited on the boards. I found no minimum player count in the code. Everything competitive (steal, stun, podium rank) needs another player. At night, ghosts chase players; lightning hits flag carriers with a high score. Neither is an opponent who scores. |
| **From strangers to a group** | `TBD: not discussed yet` Facts: one shared flag with a gold beacon shows where the action is; the scoreboard lists players with their hold times; the tutorial camera orbits the flag. |
| **Recognition & continuity** | Names show on the scoreboard, the round-end podium, and the Daily, All Time and Latest boards. Lifetime wins, hold time and coins persist per wallet. Whether any of this changes a later session is `TBD: not discussed yet`. |
| **Quiet hours & player counts** | Measured on event nights (PostHog; client and device mix not recorded): 2026-12-02, 38 unique players, peak 30; 2026-12-04 (6–7 PM ET), 23 unique, peak 20. Solo experience, social threshold, ideal group and target count: `TBD: not discussed yet`. |
| **Drop-in / drop-out** | A late arrival can pick up or steal the flag at once and scores from that moment. A player who leaves still counts in that round's results; their entry is cleaned up at round end and the round carries on. |
| **Visible play (the bystander test)** | `TBD: not discussed yet` Facts: a gold beacon marks the flag, a compass HUD points to it, and each player's equipped boomerang colour is drawn in their hand. |
| **Shareable play (the memorable moment)** | `TBD: not discussed yet` Fact: the round ends with a podium cinematic that uses emotes and fireworks. |
| **Bring-a-friend** | `TBD: not discussed yet` |

---

## 6. Mobile-First

Facts from the build. Mobile has its own layout. Whether mobile was the primary design target is `TBD: not discussed yet`.

| Core-loop verb | How it works with touch controls |
|---|---|
| Chase / pick up | Move with the native stick. The flag is picked up automatically when close. |
| Hold / steal | Bump the carrier. No button. |
| Throw boomerang | On-screen boomerang button, stacked above the native jump button. Bound to the E action. |
| Drop banana or bomb | On-screen trap button, stacked directly above the boomerang button. Bound to the F action. |
| Drop the flag | A tap prompt, "Drop Flag!", appears with the lightning warning. I found no other mobile flag-drop control. |
| Spend | Tap the chest in the world; the chest panel has a mobile size. |

**UI plan.** A separate mobile HUD and layout replace the desktop one. The native pointer, E, F and number buttons are hidden; jump stays (needed for chimney updrafts). The how-to-play strip is docked at the bottom, between the native emote and jump buttons. Positions of the native controls are estimated as fractions of screen height from screenshots of one Android phone; no API gives them.

**Performance.** `TBD: not discussed yet` (no named test device or frame-rate result found in the repo).

**Desktop-only dependencies.** Keys 1 (UI size), 2 (mute), 3 (drop flag) and 4 (spectator) are desktop shortcuts. Whether any engine feature the scene uses is missing on mobile is `TBD:` check the Desktop vs Mobile Feature Gap tracker against the feature list in `implementation-notes.md`.

---

## 7. World, Look & Story

**Story / world.** A medieval castle on a moat, with a gold beacon over a single flag. Day and night alternate every round: five minutes of day, then five of night with ghosts. `[agent-decided]`

**Visual direction.** `TBD: not discussed yet` Facts: castle, terrain and water models; UI text uses the Interstate fonts; gold is the accent for the flag, beacon and HUD; a night round turns on scene lights and spawns ghosts.

---

## 8. Audience & Comparables

**Primary player + arrival context.** `TBD: not discussed yet`

**How the first group arrives.** `TBD: not discussed yet` Facts: the two measured event nights above; the owner's notes mention players arriving from the OLA tournament (Appendix A).

**Deliberately not for.** `TBD: not discussed yet`

### Comparables

`TBD: not discussed yet`

---

## 9. 4 Week Plan (v1 scope)

`TBD: not discussed yet` — outside the scope of this current-state refresh.

---

## Appendix B. Shipped-state snapshot

This appendix holds what the template has no section for. All of it is read from code or measured; anything uncertain is marked. Deeper detail is in `design/implementation-notes.md`.

### B1. Deployed versus local

| Question | Answer |
|---|---|
| What is deployed? | The world `flagtag.dcl.eth` runs one scene entity, published 2026-12-07 at 1:47 PM ET. Its `bin/index.js` is byte-identical (SHA-256 `532f1286…ad52`) to the local `bin/index.js` built at 1:47 PM ET the same day. |
| Is any source newer than that build? | No. No file under `src/`, `test/`, `assets/scene/` or `scene.json` has a modification time later than the build. |
| So what is live? | The whole local working tree as of that build, including work not yet committed: the Latest rounds board and its EN/ES/PT labels, round-history support in `podium.ts` and `roundManager.ts`, the new tutorial atlas (`atlas-anim-card2-v11.png`, also present in the deployed entity), the terminal's new dashboard link and "view winner data" tooltip, and the 2026-12-07 mobile layout work. |
| What is committed? | Git HEAD is `988820f` (2026-12-02, "Send full podium placements to PostHog and rank ties fairly"). The items above sit in 17 modified source and test files, 8 new files and 1 deleted atlas, all uncommitted. |
| Not verified | The scene composite, `main.crdt`, models and sounds were not compared byte for byte (only the bundle and the tutorial atlas file names). Server environment variables (PostHog, Discord webhooks) cannot be read from outside. |

### B2. Round structure

- Length: 5 minutes, aligned to UTC five-minute marks, running 24/7. Match id format `YYYYMMDD-HH-NN` (UTC, NN 01–12).
- Score: 1 point per second of flag hold. Ranking uses whole seconds. Ties share a place and the next place is skipped (1, 1, 3). Only players with a score above zero are ranked.
- Podium: places 1–3 get coin bonuses 5, 3 and 1, shared by tied players. The stage and splash show at most three players.
- Winner: everyone sharing first place gets a lifetime flag and a win on the Daily and All Time boards.
- Round end: the flag resets to one of three spawn points, hold times reset, traps, bombs, projectiles and orbits are cleared, the mushroom respawns, a podium cinematic plays with a fade, then a credits screen shows "Next round in N". Podium and credits durations: `TBD:` confirm in play (the old doc says 15 s each; no matching constant found).
- Night and day: even UTC rounds are day, odd are night. Ghosts spawn at night only.

### B3. Items and combat

| Item | Key | Numbers read from code |
|---|---|---|
| Boomerang, Base (red) | E | Free. Range 40 m. Client cooldown about 2 s. |
| Boomerang, Dubs (yellow) | E | 50 coins, 1 flag. A second boomerang about 250 ms later. Range 20 m. Client cooldown about 3 s. |
| Boomerang, Orbit (green) | E | 150 coins, 5 flags. Circles the thrower for 3.5 s; the server hit zone reaches about 6 m from the thrower. Client cooldown about 5 s (server 7 s). |
| Boomerang, Charge (blue) | E hold | 300 coins, 10 flags. Hold up to 1.5 s: speed 30 to 60 m/s, range 20 to 50 m. Holding past full charge burns out. |
| Banana | F | Free. 15 s life, 5 s cooldown, 3 active per player, 2 m trigger. |
| Bomb | F (when equipped) | 200 coins, 5 flags. 5 s fuse, 6 m blast, 3 s stagger on the server, 10 s cooldown. Explodes on impact if dropped from 3 m or higher. |
| Mushroom | walk | One in the world at a time; 20 s speed boost (1.5× locomotion). The shield in older docs no longer blocks hits. |
| Lightning | none | Rolls every 5 s while the flag is carried. Chance by carrier score: under 100 s 0%; 100–200 s 5–10%; 200–250 s 10–40%; 250–280 s 40–70%; 280 s and over 70–95%. 3 s warning; the victim drops the flag and is out for about 10 s. |
| Ghost (night) | none | Chases players within 20 m at 3 to 5 m/s; 3 s of contact kills. At most 5; one spawns every 20 s. Boomerangs and traps can destroy it (older doc; not re-checked). |
| Water | none | 5 s of air, then death; 5 s to recharge on land. Drowning has a 10 s respawn. A flag that sinks respawns. |

Client stagger times: 0.8 s for a boomerang hit, 1 s for a banana. Death penalty: 10 coins for drowning, lightning or a ghost (never below zero).

### B4. Economy, chests and inventory

- Coins: +1 for taking part in a round, +0.1 per second held (floored), +5/+3/+1 podium bonus, coin pickups around the map (one empty spot refills every 10 s), +6 once per day at the ritual pedestal. Cap 10,000. Death costs 10.
- Flags: one per round win. Flags unlock items; they are not spent.
- Chest panel: three tabs, Boomerangs, Traps, Music. Buy, then equip. Wearables are not in the build.
- Unlock table: Base free; Dubs 50 coins + 1 flag; Orbit 150 + 5; Charge 300 + 10; Banana free; Bomb 200 + 5; Sprite Sprint and Blips Piano free; Digital Water 150 + 3; Home Again 150 + 3. Music choice is local to the player.
- Status popup: coins, flags, and the equipped boomerang. The code has no item called "backpack"; the chest and the status popup are the inventory surfaces.
- Credits: event prizes of 5, 3 and 1 credits are paid by hand by the studio, outside the game (Appendix A). The scene shows the podium and records winners; it does not mint credits.

### B5. Leaderboards and the terminal

- One in-world board with three tabs: Daily (wins today, resets at midnight UTC), All Time (wins), and Latest (the last 15 podiums, 3 rounds per page, with page arrows). Latest opens first. A round with no scorer is not stored. Latest shows the round id and its Eastern time window, with first, second and third place and their seconds.
- Board labels follow the player's language (EN/ES/PT).
- The computer terminal opens the shared PostHog winner dashboard in the browser. Tooltip: "view winner data" (English only).

### B6. Tutorial, help and onboarding

- Every load opens the tutorial with the camera on the flag. The old title splash is skipped. The "?" button reopens the tutorial.
- Four cards: (1) hold the flag for points; (2) E boomerang, F banana, bump to steal (with separate touch wording); (3) the top three earn coins, the winner earns a flag, credits are event prizes; (4) spend coins at the chest on boomerangs, bombs and music. Cards 1–3 are animated.
- The language selector (EN, ES, PT) is in the help menu. The choice is saved on the server per wallet.
- After 30 s without input the game opens spectator mode on the flag. Key 4 opens it by hand.

### B7. Languages

English, Spanish (Latin American) and Portuguese (Brazilian) cover the tutorial, round-end splash, death and lightning prompts, scoreboard, ability labels and the board. The chest, status popup, store item names and the terminal tooltip are English only; they are not in the translation table.

### B8. Mobile layout

See §6. The top HUD was widened on 2026-12-07 for the Interstate font, with text fitted using measured glyph widths. The boomerang and trap buttons are stacked above jump. The help strip is docked at the bottom. On 16:9 phone sizes such as 1280×720 the help body text is small (about 14 px); this is a known limit.

### B9. Audio

- Music: Sprite Sprint loops in play (volume 0.6, 2.5 s fade-in); a piano loop plays while help is open. Mute is saved in the browser and defaults to unmuted. Key 2 mutes; the boombox in the world also toggles it.
- Effects (about 38 files): boomerang throw, charge and release, hit, bomb fuse and blast, lightning, ghost, water, coin, purchase, chest, teleport, door, terminal, blessing, trumpets and UI clicks.

### B10. Server authority and persistence

- Authoritative server (`authoritativeMultiplayer: true`). The server owns the flag, scores, hits, coins, upgrades, leaderboards and round history. Client requests are validated, and rejected requests are counted.
- Persistence: one player document per wallet (coins, upgrades, wins, hold time, blessing date, language) plus board and round-history keys, written behind memory because storage calls take about two seconds. See `docs/STORAGE.md`.
- If the server is down the client shows a server-down layer.

### B11. Analytics and outputs

- PostHog (US, project 424984, org "multiskill studios"): `player_joined`, `player_left` (session seconds, deaths, coin balance, bananas dropped, boomerangs fired, lifetime hold seconds), `round_ended` (match id, player and participant counts, winner, top players, first/second/third name, wallet and seconds, ties, lifetime hold times), `round_placement` (one per podium finisher, keyed by wallet), and `server_diag` health events.
- Discord webhooks (secrets live in server environment variables): round winner, player joined, mailbox feedback. Whether each variable is set in the live world: `TBD:` check the server logs for the "loaded from env" lines.
- Measured results (PostHog, reported earlier in this project; not re-queried for this file): 2026-12-02 event: 38 unique players, peak 30, 24.4 player-hours, median 44 min. 2026-12-04, 6–7 PM ET: 23 unique, peak 20, 14.8 player-hours, median 45 min.

### B12. World layout and points of interest

- Scene: parcels 0,0 to 49,49 (2,500 parcels). A boundary wall of radius 128 m around (372.75, 349.5) encloses the play area. The scene is lifted 48 m; the collider floor is at Y 48.
- Flag spawn points: (350.4, 50.6, 286.5), (339, 56.25, 352), (333.2, 61, 399.4). The scene spawn point is in a box near (385, 95.5, 392).
- Points of interest: the in-world board at (335, 55.5, 339.8); chest; terminal; boombox; ritual pedestal (daily blessing); mailbox (feedback to Discord); a gravestone with a popup (purpose `TBD:` confirm in play); ladders; teleport orbs; an interior room reached by a door, with a lever that raises water for the player who pulls it; a portal to Genesis Plaza at (348, 50.2, 318.9); 49 chimneys, two of them active updrafts that move every 60 s.
- Permissions: emote triggering and moving the player inside the scene. Voice chat and nearby voice chat are enabled; portable experiences are off. Rating T.

### B13. Test coverage

53 Jest test files cover rules such as podium ranking, round history, day and night, language, tutorial layout, mobile layout, idle spectator and combat validation. Last run in this project: 53 suites, 651 tests passed (2026-12-07).

### B14. Docs in the repo

`README.md` (overview), `docs/ARCHITECTURE.md`, `docs/DEPLOYMENT.md`, `docs/STORAGE.md` (storage design), `docs/GAME_DESIGN_DOCUMENT.md` (older design doc), `meeting-notes/engagement-pool-proposal.md` (a platform-level payout proposal, not about this scene's design; not used here).

### B15. Where older docs disagree with the code

`docs/GAME_DESIGN_DOCUMENT.md` and `README.md` say, and the code now shows otherwise:

| Older doc says | Code and deployed scene show |
|---|---|
| Scene 32×32 parcels (1,024) | 50×50 parcels (2,500) |
| Chest has four tabs including Wearables | Three tabs: Boomerangs, Traps, Music |
| Orbit radius 3 m, extra cooldown 5 s | Server orbit radius 4 m plus 2 m hit zone, server cooldown 7 s (client shows 3 m and about 5 s) |
| Coins respawn after 30 s | One empty coin spot refills every 10 s |
| Mushroom grants a shield and a boost | Boost only (20 s); the shield no longer blocks hits |
| Traps: banana only | Banana and Bomb |
| Daily, monthly and all-time leaderboards | Daily, All Time and Latest on the board |
| Boomerang cooldown 0.45 s base | Server 1.0 s base; client adds 1 to 4 s by variant |

---

## Appendix A. Preserved earlier content

The block below is the full text of the previous `design/gdd.md` (written 2026-11-30 from the owner's notes), unchanged. Its own headings and markers (`[OPEN: …]`, `TBD:`) are kept as they were. Some of it is time-bound to the 2026-12-02 event.

---

# Flag Tag — working design

The live game is the keep-away world already described in [docs/GAME_DESIGN_DOCUMENT.md](../docs/GAME_DESIGN_DOCUMENT.md). This file holds the current work: cleanup, the small-bug list, and the play-to-earn game night.

## This week

Owner aim, 30 November 2026: clean the project up, fix a list of small bugs they have been seeing, then prepare a game night with play-to-earn for this week.

The bug list itself is not in the brief yet. `[OPEN: waiting on the bug list]`

## Play-to-earn test

Owner plan, from the 16 November 2026 thread:

- This test may use up to **60 USD** of P2E credits. Another 60 USD stays for a second test before the end of Q4.
- The thing being tested is **retention**: whether a credits incentive brings players back. The players to keep are the ones who arrive from the OLA tournament. Success looks like those players returning within **7 days** after the event.
- Cozy Fishing, the last game in the wider test, pays no credits, so the two can be compared.
- The campaign stays open for the week, with retention as the focus.

Event prizes, owner's numbers:

| Place | Credits |
|---|---|
| 1st | 5 |
| 2nd | 3 |
| 3rd | 1 |

After the event, a pilot pays a constant **1 credit per win**, 24/7, for a couple of weeks. If that pilot shows the Creator Fund payout can support it, the 1 credit per win becomes permanent once it can be automated.

In-game coins already pay the same 5 / 3 / 1 shape at the end of every round (`ROUND_PLACEMENT_BONUS` in `src/shared/coins.ts`), plus 1 participation coin and hold-time coins. Those coins are the chest currency. They are a different reward from the P2E credits in this test.

## What the scene can do for the night

Proposed means, not yet chosen: the scene cannot mint campaign credits. For the event it can show the 5 / 3 / 1 credit prizes on the podium and keep a wallet, rank, and round record so the credits can be paid from the campaign. The 24/7 one-credit pilot stays a manual payout until an automated path exists. The owner already treated automation as a later step, after the pilot.

Owner, 30 November 2026: credits are gifted by hand from the studio balance at the end of each hour. The studio screen that day showed **1,200 Credits** left, **0** gifted, and a cap of **5,000 Credits per player**. The studio's own accounts cannot receive gifts. A gift cannot be taken back. More credits can be requested. The near-term check is three 1-hour sessions of continuous play.

Owner, 30 November 2026: every 5-minute round pays its own podium, 9 credits (5 + 3 + 1). The gifts for an hour are sent together when that hour ends. Three hours is 36 rounds.

36 × 9 = **324 credits**. Of the 1,200 on hand, **876** remain. The same balance covers 133 full podiums, which is 11 hours and 5 minutes.

## Paste list for the gift tool

Recommended after checking live `round_ended` events on 30 November 2026. Each round is already one PostHog event. `match_id` is the index: `20261125-22-10` is the 10th round of the 22:00 UTC hour. `winner_id` is 1st place's wallet. `top_players` is the ranked names and seconds, without 2nd and 3rd wallets. `lifetime_hold_times` has every scorer's wallet and raw hold seconds, so the podium can be rebuilt by sorting that list. A 25 November round with three scorers stored all three wallets.

After an event hour, ask in chat for that UTC hour. The paste list is one line per wallet, credits summed across the hour's twelve `match_id` values, in the gift tool's format:

```
0xabc…,13,Flag Tag 2026-12-02 18:00 UTC
0xdef…,4,Flag Tag 2026-12-02 18:00 UTC
```

The reason names the hour, so pasting that hour twice trips the tool's 30-day duplicate warning, and the next hour still pays a returning winner. A missing `match_id` in the `01`–`12` sequence is a dropped event. The PostHog send is fire-and-forget, so that gap has to be checked before gifting. The studio's own account cannot receive a gift, so that wallet is left off the list and its place is not passed down.

The dollar value of one credit is not on the gift screen. Marketplace Credits elsewhere are worth 1 MANA of marketplace purchasing power and cannot be cashed out. That rate is not assumed here. `TBD: credit-to-USD rate on the P2E campaign balance`

## Creator Fund, as published

Read 30 November 2026 from the [program rules](https://docs.decentraland.org/creator/earn-in-decentraland/program-rules) and the [Creator Fund terms](https://decentraland.org/creator-fund-terms). There is no published MANA-per-hour, per-new-user, or per-retained-user rate.

Beta season: 15 November–31 December 2026. Each cycle is two weeks and pays a share of a 10,000 USD pool in USDC, not MANA. Cycle 1 is 15–30 November (pay by 10 December). Cycle 2 is 1–15 December (pay by 23 December). A game night after tonight falls in Cycle 2.

The share uses active playtime, players who come back on later days, and players whose first Decentraland session is this experience. The weights are not published. Players brought by Foundation-funded ads still count for playtime and retention, and do not count as new players. The creator's own sessions do not count. A cycle total under 5 USD is not paid.

Terms section 5.3(d) excludes visits that are rewarded under a Rewards Program season running at the same time. Section 1.6 treats Credits as a separate program. Whether this P2E credit payout makes those visits ineligible for the Fund is `TBD: not discussed yet` with the program owner. Until a cycle pays out, the Fund cannot be used to price the 1-credit pilot.

## V2 (planned)
- Help and load-in UI redesign (done): the new screen is already live.
- Drowning tolerance: retune how long players can stay in the water before they drown.
- Alternate weapons and mobility: add new weapon types, such as a cape that dashes and a staff that calls lightning, plus mobility items.
- Pickup experiments: test which items work best as pickups spawned around the map.
- Bots for solo play (test): port the bots from Pixelwars so a solo player has someone to play against.
- Play-to-earn (test): try paying 1 credit per round win, if the creator fund can support it.
- New or expanded map: explore a new map or a bigger version of the current castle.
