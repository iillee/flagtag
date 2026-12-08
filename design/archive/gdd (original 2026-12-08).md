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
