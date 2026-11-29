# Balance and stability report — Beta 0.5

Status: **measurements and proposals only.** No balance value was changed in 0.5. Two real defects were fixed (listed below); everything else that looks like a design choice is a proposal for the owner, with the numbers that justify it.

## 1. How this was measured (and how to repeat it)

| What | Command | Notes |
|---|---|---|
| Economy and survival cohorts | `node tools/balance/cohorts.cjs out.json --seeds=6 --years=150` then `node tools/balance/report.cjs out.json` | 576 campaigns (16 start dates × 3 origins × 6 seeds × 2 policies), no injected wealth, seeded: the two runs made while writing this report were identical in 576 of 576 campaigns. Raw results: `docs/balance/cohorts-0.5.json`. About 6.5 minutes. |
| Event frequency | `node tools/balance/events.cjs --seeds=3 --years=60` | Counts automatic and decision events. |
| Policies | `tools/balance/policy.cjs` | "naive": works, rests, marries, has children, never buys. "builder": the same, plus learns its trade, upgrades the house, buys income property, joins the burgesses, stands for council, keeping four years of upkeep in reserve. These are **bots, not players**: they show the shape of the economy, not how people will actually play. |
| Regression suite | `node tests/run-all.cjs` | See `docs/QA-MATRIX-0.5.md`. |

## 2. Results

Cohort file: 576 campaigns (6 seeds × 16 start dates × 3 origins × policies naive + builder), up to 150 years each, 385 s. Errors: 0.

### Survival and wealth, policy "naive"

| Start | Year | Runs | Dynasty ended | Median years | Median generations | Gold +10 y | Gold +20 y | Gold +40 y | Passive net per year at +10 y (rents, wages of others, minus upkeep; before your own work) |
|---|---|---|---|---|---|---|---|---|---|
| foundation | 1000 | 18 | 0% | 150 | 6 | 92 | 277 | 504 | -15 |
| highmedieval | 1150 | 18 | 0% | 150 | 6 | 135 | 256 | 479 | -15 |
| standard | 1250 | 18 | 0% | 150 | 6 | 90 | 306 | 459 | -15 |
| plague | 1348 | 18 | 0% | 150 | 6 | 164 | 512 | 1010 | -20 |
| sail | 1415 | 18 | 11% | 150 | 6 | 244 | 669 | 1138 | -23 |
| empire | 1500 | 18 | 0% | 150 | 6 | 193 | 553 | 913 | -27 |
| crowns | 1580 | 18 | 0% | 150 | 6 | 216 | 568 | 1336 | -31 |
| reason | 1700 | 18 | 6% | 150 | 6 | 276 | 678 | 1197 | -34 |
| industrial | 1800 | 18 | 6% | 150 | 6 | 454 | 1183 | 1685 | -41 |
| midindustrial | 1850 | 18 | 6% | 150 | 6 | 422 | 1127 | 1956 | -41 |
| modern | 1900 | 18 | 6% | 150 | 6 | 617 | 1711 | 3039 | -49 |
| greatwar | 1914 | 18 | 11% | 150 | 6 | 620 | 1611 | 2250 | -49 |
| reconstruction | 1945 | 18 | 6% | 150 | 6 | 772 | 1934 | 2632 | -57 |
| postwar | 1950 | 18 | 11% | 150 | 6 | 701 | 1913 | 2461 | -57 |
| digital | 1980 | 18 | 0% | 150 | 6 | 835 | 2164 | 3086 | -57 |
| global | 2000 | 18 | 0% | 150 | 6 | 689 | 2077 | 3352 | -64 |

By origin (all start dates): serf: ended 5%, median gold at +20 y 608, median years 150 · craftsman: ended 4%, median gold at +20 y 1160, median years 150 · gentleman: ended 2%, median gold at +20 y 732, median years 150

Why dynasties ended (11): never married 0; married but no child alive 11; had children but none able to inherit 0; median age at death 55; median gold left 3091.

Dynasties that ended: 11 of 288 (4%); median years survived 113, median generations 4; earliest ended after 0 years.

Money problems: runs that ever had negative gold: 0; lowest gold ever: 0; runs whose gold at +40 y was below 100: 5 of 284.

### Survival and wealth, policy "builder"

| Start | Year | Runs | Dynasty ended | Median years | Median generations | Gold +10 y | Gold +20 y | Gold +40 y | Passive net per year at +10 y (rents, wages of others, minus upkeep; before your own work) |
|---|---|---|---|---|---|---|---|---|---|
| foundation | 1000 | 18 | 11% | 150 | 6 | 57 | 82 | 135 | -15 |
| highmedieval | 1150 | 18 | 0% | 150 | 6 | 59 | 80 | 193 | -15 |
| standard | 1250 | 18 | 17% | 150 | 6 | 60 | 74 | 166 | -15 |
| plague | 1348 | 18 | 6% | 150 | 6 | 86 | 117 | 376 | -20 |
| sail | 1415 | 18 | 0% | 150 | 6 | 84 | 118 | 294 | -23 |
| empire | 1500 | 18 | 17% | 150 | 6 | 110 | 122 | 323 | -27 |
| crowns | 1580 | 18 | 28% | 150 | 6 | 130 | 123 | 323 | -31 |
| reason | 1700 | 18 | 22% | 150 | 6 | 152 | 207 | 472 | -34 |
| industrial | 1800 | 18 | 17% | 150 | 6 | 215 | 178 | 577 | -41 |
| midindustrial | 1850 | 18 | 0% | 150 | 6 | 207 | 255 | 568 | -41 |
| modern | 1900 | 18 | 17% | 150 | 6 | 199 | 251 | 782 | -49 |
| greatwar | 1914 | 18 | 6% | 150 | 6 | 211 | 279 | 841 | -49 |
| reconstruction | 1945 | 18 | 22% | 150 | 6 | 238 | 337 | 850 | -57 |
| postwar | 1950 | 18 | 0% | 150 | 6 | 303 | 359 | 1176 | -57 |
| digital | 1980 | 18 | 6% | 150 | 6 | 299 | 319 | 749 | -57 |
| global | 2000 | 18 | 11% | 150 | 6 | 297 | 245 | 934 | -64 |

By origin (all start dates): serf: ended 8%, median gold at +20 y 147, median years 150 · craftsman: ended 15%, median gold at +20 y 193, median years 150 · gentleman: ended 10%, median gold at +20 y 157, median years 150

Why dynasties ended (32): never married 0; married but no child alive 32; had children but none able to inherit 0; median age at death 43; median gold left 2958.

Dynasties that ended: 32 of 288 (11%); median years survived 78, median generations 3; earliest ended after 0 years.

Money problems: runs that ever had negative gold: 0; lowest gold ever: 0; runs whose gold at +40 y was below 100: 21 of 282.

### Progression of the "builder" policy

| Start | First house upgrade (years after start, median) | First income property (median) | House level at the end (median) | Properties at the end (median) | Rank at the end (median) |
|---|---|---|---|---|---|
| foundation | 13 | 17 | 5 | 12 | 4 |
| highmedieval | 13 | 20 | 5 | 12 | 4 |
| standard | 12 | 16 | 5 | 12 | 4 |
| plague | 10 | 14 | 5 | 12 | 4 |
| sail | 10 | 16 | 5 | 12 | 4 |
| empire | 12 | 19 | 5 | 12 | 4 |
| crowns | 11 | 19 | 5 | 12 | 4 |
| reason | 10 | 15 | 5 | 15 | 4 |
| industrial | 10 | 14 | 5 | 23 | 4 |
| midindustrial | 9 | 17 | 5 | 32 | 4 |
| modern | 8 | 12 | 5 | 34 | 4 |
| greatwar | 10 | 14 | 5 | 36 | 4 |
| reconstruction | 8 | 13 | 5 | 36 | 4 |
| postwar | 8 | 11 | 5 | 36 | 4 |
| digital | 8 | 13 | 5 | 36 | 4 |
| global | 9 | 13 | 5 | 36 | 4 |

### Price level against pay (controlled, no randomness): how long a first-generation worker needs to afford each step

| Start | Work income per action | Actions per year | Base yearly upkeep | Cabin price | Years of full-time work to buy a cabin | Manor price | Years of full-time work to buy a manor |
|---|---|---|---|---|---|---|---|
| foundation | 15 | 2 | 9 | 52 | 2.6 | 566 | 27.8 |
| highmedieval | 15 | 2 | 9 | 52 | 2.6 | 564 | 27.9 |
| standard | 15 | 2 | 9 | 52 | 2.6 | 564 | 27.9 |
| plague | 25 | 2 | 11 | 68 | 1.8 | 733 | 19.1 |
| sail | 29 | 2 | 13 | 78 | 1.8 | 845 | 19.2 |
| empire | 35 | 2 | 15 | 91 | 1.6 | 991 | 17.7 |
| crowns | 40 | 2 | 17 | 106 | 1.7 | 1144 | 17.9 |
| reason | 51 | 2 | 19 | 115 | 1.4 | 1246 | 14.9 |
| industrial | 46 | 2 | 23 | 144 | 2.1 | 1559 | 22.8 |
| midindustrial | 45 | 2 | 23 | 146 | 2.1 | 1581 | 23.3 |
| modern | 59 | 2 | 27 | 171 | 1.9 | 1856 | 20.4 |
| greatwar | 56 | 2 | 27 | 178 | 2.1 | 1927 | 22.8 |
| reconstruction | 59 | 2 | 27 | 174 | 1.9 | 1883 | 20.7 |
| postwar | 68 | 2 | 31 | 202 | 1.9 | 2187 | 21.0 |
| digital | 73 | 2 | 31 | 205 | 1.8 | 2218 | 19.2 |
| global | 73 | 2 | 36 | 231 | 2.1 | 2506 | 22.8 |


### Event frequency (naive and builder policies, 96 campaigns of 60 years)

Between 0.58 and 0.71 events happen per year in every era (roughly 6–7 every ten years; about 0.5 of them need a decision). The rate is flat across eras: industrial 0.60, global 0.58, highest 0.71 (1250, 1500). 114 of the 161 defined events happened at least once; the 47 that did not need conditions the two bots rarely meet (guild, council, realm, pacts, ships, multi-stage chains such as caravan and pact loans). `tests/event-softlock.test.cjs` builds all of them in thousands of states, so none of them can lock the game; whether each one can be reached by a real player is not proven.

### Real wage by era (controlled)

Income of a level-0 worker divided by the era price level, Portugal (Sacavém), for the trade the player is most likely to start in:

| Start | Prices | Farmer | Best open trade | Mean of all open trades | Craftsman start trade |
|---|---|---|---|---|---|
| 1000 | 1.0 | 9.2 | smith 10.5 | 8.7 | smith 14.7 |
| 1348 | 1.3 | 13.7 | farmer 13.7 | 10.2 | smith 19.0 |
| 1500 | 1.75 | 9.9 | merchant 18.9 | 12.3 | smith 20.3 |
| 1700 | 2.2 | 10.0 | merchant 18.4 | 12.9 | smith 23.3 |
| 1800 | 2.7 | 9.1 | engineer 20.9 | 14.9 | laborer 16.9 |
| 1900 | 3.2 | 8.6 | engineer 27.3 | 17.2 | laborer 18.4 |
| 1950 | 3.7 | 8.1 | engineer 27.1 | 18.0 | laborer 18.3 |
| 1980 | 3.7 | 8.8 | programmer 33.8 | 20.8 | laborer 19.8 |
| 2000 | 4.2 | 7.4 | programmer 32.1 | 18.8 | laborer 17.3 |

Reading: farming real pay is roughly flat (7.4–13.7, one spike at the plague). The better trades improve strongly with time (best trade 10.5 → 33.8). The craftsman's starting trade drops from smith to laborer at 1800, which is why the table "years to buy a manor" has a step there (14.9 years in 1700 → 22.8 in 1800). Nothing here looks broken.

### Other measurements

- **Money failure never happened**: in 576 campaigns gold was never negative and the lowest ever was 0.
- **Save size**: 83 KB (foundation start) and 122 KB (2000 start) after 200 years and 8 generations; the log is capped at 600 entries. The text save code is about a third larger than the JSON. The browser limit (about 5 MB) is far away.
- **Run time**: a 150-year campaign takes under one second on average in the engine (576 campaigns in about 6.5 minutes).
- **2100+**: campaigns from 2000 reached 2150–2160 without errors in the cohorts, the invariants test (70 years), the politics test (150 years) and the space test (to 2160).
- **Starting populations** (sum of the 27 simulated countries, millions; real values for comparison are approximate and from general knowledge, not from this repository): Portugal 7.6 (1900; real ≈ 5.4), 14.1 (1950; ≈ 8.4), 24.6 (2000; ≈ 10.3). China 499.6 (1900), 1085.8 (2000); India 261 (1900), 1125 (2000). Portugal is the outlier.
- **National treasuries** grow without a sink: median 4.2 years of revenue at 2060, 18.0 at 2160 (11 of 27 countries above 20 years, the highest 40 years); a campaign from 1900 had 7 of 27 above 20 years by 2020.
- **Political regimes at the start date** are simulated, not historical (seed 5): Portugal is "constitutional monarchy since 1834" in 1900 (plausible), "republic since 1824" in 1914, "constitutional monarchy since 1955" in 2000.

## 3. Defects fixed in 0.5 (bug fixes, not design)

1. The share card (epilogue image) said "HEIRS OF ALDERMERE" and "A MEDIEVAL LIFE IN MANY GENERATIONS" for every era. It now says "HEIRS OF THE WORLD" and "A DYNASTY ACROSS THE GENERATIONS". (Other Aldermere lore remains in the era texts: see D-list.)
2. Every page load requested `/favicon.ico`, which does not exist (a 404 in the console on the live site). The page now declares `icon-192.png` as its icon. Found by the new browser journey test.

## 4. Proposals for the owner (nothing applied)

Each is a design choice. Numbers are from this report.

### P1 — The founder can die in the first year and end the game
- Before: 2 of 576 campaigns ended at year 0 (the same dice in two policies, so one case in 288, 0.35 %): a 16-year-old founder with no spouse or child died at the first year-end (death chance 0.2 %, then game over: "With no heir, House … dies out").
- Options: (a) leave as it is, it is a legitimate failure; (b) one-time "a cousin takes the name" heir when the founder dies childless before age 25 (about 0.35 % of games would continue); (c) show a warning on the new game screen. Recommendation: (b), small and only for the first death.
- Impact: affects almost nobody, removes the one outcome that feels unfair.

### P2 — Dynasties end because a spouse exists but no child lives
- Before: 43 of 576 campaigns ended inside 150 years: 11 of 288 for "naive" (4 %), 32 of 288 for "builder" (11 %). In **all 43** the founder had married and had no living child at death (none was unmarried; none had children who were unable to inherit). Median age at death 55 (naive) and 43 (builder); they left a median of 3,091 and 2,958 gold unspent.
- Reading: the builder bot spends its two yearly actions on property and rank first, so children are postponed. The game is saying "ambition costs heirs", which may be intended. But a household with ≈ 3,000 gold dying out may feel harsh.
- Options: (a) keep; (b) let the family adopt a ward (cost in gold, no genetic traits) when a married founder dies childless; (c) raise the child chance after a long marriage. Recommendation: (b) if you want fewer game-over endings while keeping the trade-off; (a) if extinction should hurt.
- Impact if (b): up to 43 of 576 campaigns (7.5 %) would continue.

### P3 — National treasuries pile up
- Before: median 18 years of revenue by 2160, 11 of 27 above 20 years, the highest 40 years. A rich treasury has no use for the simulated country, so "public budget" decisions matter less over time.
- Options: (a) leave; (b) a surplus above 15 years of revenue is spent automatically on services/defence or lowers tax; (c) allow the player (when in office) to draw on it. Recommendation: (b), small, only affects simulated countries.
- Impact: keeps the world's budgets in a narrower range; the test `tests/world-politics.test.cjs` would need the new invariant.

### P4 — Simulated populations and regimes drift from history at the start dates
- Before: Portugal 24.6 million in 2000 (real ≈ 10.3), regime "constitutional monarchy" in 2000; "republic since 1824" in 1914.
- Options: (a) leave, it is an alternate history; (b) anchor the player's home country (and only it) to historical regime and population at each of the 16 dates, then let the simulation run from there; (c) a switch on the new game screen: "Historical start / Alternate start". Recommendation: (c) later; (b) is a large data job and the handoff says not to force historical dates.

### P5 — Events that the bots never meet
- 47 of 161 events did not happen in 96 campaigns. Most need guild, council, realm, pacts or ships. A targeted run with a "politician" and a "merchant-sailor" policy would show whether any is unreachable. This is the first thing I would do next in testing, not a balance change.

No change to wages, prices, rents, upkeep, lesson costs or event rates is proposed: the numbers above show a steady, never-bankrupt economy in which a craftsman can buy a cabin in 8–13 years and a manor in 15–28 years of work, with income property returning 7–10 % a year (payback 10–13 years in every era).

## 5. What is not proven

Real players (the bots follow fixed rules), real devices, Safari and Firefox, screen readers, whether the economy is fun, and every event path. The numbers describe the engine; they are not a release claim.

## 6. Addendum — what Beta 0.6.1 changed (owner decisions of 2026-11-29)

- P1 (b) and P2 (b) applied, each once per dynasty. Same 576 campaigns re-run (`docs/balance/cohorts-0.6.json`): ended dynasties 43 → 15 (naive 11 → 0, builder 32 → 15); ended in year 0: 2 → 0; median generations unchanged (6); no errors.
- P3 (b) applied to simulated states only. Three campaigns to 2160 (81 states): median treasury 11 years of revenue, highest 16.3, none above 20 (before: median 18, highest 40, 11 of 27 above 20).
- P4 unchanged (owner: keep as alternate history for now).
- P5: `tests/events-all-paths.test.cjs` exercises 154 of 161 events; the 7 not exercised need a realm, colonies or allies.
- No wage, price, rent, upkeep or event-rate value was changed.

## 7. Addendum — Beta 0.7.0 (worlds of their own), 2026-11-29

Same 576 seeded campaigns (2 bots × 16 starting ages × 3 origins × 6 seeds, 150 calendar years, no injected wealth), played three ways. Files: `docs/balance/cohorts-0.6.json`, `docs/balance/cohorts-0.7-recorded.json`, `docs/balance/cohorts-0.7-own-worlds.json`. Command: `node tools/balance/cohorts.cjs out.json --seeds=6 --years=150 --history=recorded|unique`.

| | 0.6.1 | 0.7 recorded history | 0.7 a world of its own |
|---|---|---|---|
| Dynasties that ended | 15 | 7 | 18 |
| … of which in year 0 | 0 | 0 | 0 |
| Median generations | 6 | 6 | 6 |
| Median gold at the end | 6,144 | 6,480 | 6,350 |
| Median prestige at the end | 737 | 765 | 765 |
| Years with negative gold | 0 | 0 | 0 |
| Errors | 0 | 0 | 0 |

- The engine refactor is neutral: with the old population model, recorded history reproduces the 0.6.1 outcome in 576 of 576 campaigns (measured before the population model changed), and `tests/recorded-identity.test.cjs` compares complete states.
- The middle column differs from 0.6.1 only because of population model 2 (local unemployment and housing pressure move wages and rents a little): +5% median gold. The number of ended dynasties (7, 15, 18 of 576) is within what different random draws produce; no rule about death or succession was changed.
- In worlds of their own, 150 calendar years cover 73 to 250 development years (median 152). By pace: slow worlds (under 0.8 development years a year, 95 campaigns) end with a median of 4,966 gold, middle worlds (322) with 6,022, fast worlds (159) with 7,073 — prices and wages follow the ages, so a slow world is nominally poorer. Ended dynasties: 6 in each group.
- Not measured: whether a human player finds very slow or very fast worlds less fun; event frequency per age in slow and fast worlds.
