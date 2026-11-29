# QA matrix — Beta 0.5

What is checked, by what, and what is **not** checked. "Automated" means it runs without a person: `node tests/run-all.cjs` (engine, no browser) or a tool in `tools/qa/` (needs Playwright and Chrome). A pass is not a release claim.

| Area | Automated check | Status |
|---|---|---|
| All 16 start dates create a valid game | `new-game-matrix` (224 games: 16 dates × origins × countries), `economy-tables`, `invariants` | Covered |
| All 3 origins | `new-game-matrix`, `economy-tables`, balance cohorts (3 origins) | Covered |
| Early, middle, future eras (to 2160) | `invariants` (70 years from each date), `world-politics` (to 2150), `space-program` (to 2160), cohorts (150 years) | Covered |
| Professions open in each era pay and cost lessons | `economy-tables` (every open trade, every date × origin) | Covered |
| Income, rents, upkeep, property payback | `economy-tables` (payback 6–25 years, tiers climb), cohorts "builder" | Covered (bounds; meaning in the balance report) |
| Rank progression, promotion, council, guild | `invariants` (ranges), cohorts "builder" (rank at the end), `engine-campaign` | Partly: no test forces every promotion path |
| Marriage, children, ageing, succession, inheritance | `engine-campaign` (48 campaigns × 80 years), `invariants`, cohorts (43 extinctions analysed) | Covered for the bots' paths |
| Failure states (no heir, no gold) | cohorts: extinction causes; gold never negative in 576 campaigns | Covered; designs questions in the balance report |
| Local movement | `movement` (every offered destination from every date, cost, place, validity, refusal when poor) | Covered |
| Events never lock the game | `event-softlock` (7,560 builds), `orphan-event` (regression), `engine-campaign` | Covered |
| Save, load, import, export | `save-compat` (v2–v5 upgrade, export code, corrupt input), journeys (code → fresh profile → same game; reload keeps game), `tools/qa/import.cjs`, `tools/qa/save-warning.cjs` | Covered with generated fixtures; no real old exports |
| Same seed, same game | `determinism` (6 eras, run twice in separate engines; different seeds differ; a loaded save replays) | Covered |
| State is sane every year | `invariants` (126,000 checks: no NaN, ranges, research order, budgets balance, population, valid after JSON round trip) | Covered |
| Country politics: regimes valid, elections in range, history ordered, transitions happen | `world-politics` (6 campaigns of 100–150 years) | Covered (rules, not realism) |
| Public budgets, federations, conquest, demography | `invariants` + `world-politics` (budget identity, no self-control, positive population) | Partly: no targeted conquest/federation scenarios |
| Research prerequisites, all seven space missions, colony supply and growth, governor | `space-program` (controlled fixture: authority and funds forced on; 3 seeds × 160 years) | Covered under the fixture; normal affordability is **not** tested |
| 2100+ continuation | cohorts, `world-politics`, `space-program` reach 2150–2160 | Covered |
| Offline and update | `tools/qa/offline.cjs` (precache of all files, offline play, update offered not forced, save unchanged, real upgrade from 0.4.3) | Covered in headless Chrome |
| Pictures identical after the 0.4.4 migration | `tools/migrate/art-snapshot.cjs` + 452 pixel-identical screenshots (`tools/qa/era-shots.cjs`) | Covered (one-off, before/after) |
| Performance | `tools/perf/measure.cjs` (simulated throttling) | Measured, not a gate |
| Localities and country map (0.6.1) | `localities` (every catalogue place can be settled from two eras, refusals, derived places, old living data), `locality-registry` (764 ids frozen), `tools/qa/country-map.cjs` (all 764 reachable by clicking, no overlapping markers, settle + reload, pre-0.6 save) | Covered; coordinates not checked against an external source |
| Succession last resorts, treasuries, all events (0.6.1) | `succession-lifeline`, `world-politics` (treasury ≤ 20 years of revenue), `events-all-paths` (154 of 161 events, every option) | Covered; 7 realm/colony/alliance events not exercised |
| Worlds of their own (0.7) | `recorded-identity` (recorded history and Aldermere identical to 0.6.1 in 303 complete-state checkpoints), `world-epoch` (clock: deterministic, never backwards, exact start of 16 ages × 14 countries, divergence), `world-divergence` (fortunes, empires, protections of the home country, populations), `invariants` and `new-game-matrix` in own worlds, `tools/qa/world.cjs` (browser: New game at 3 widths, start in each age, Ages pane, recorded history, pre-0.7 save) | Covered in the engine and headless Chrome; balance of very slow and very fast worlds only through the two bots |
| Foreign rule, ways back, wars of conquest before 1900 (0.7.1) | `occupation` (controlled fixtures: soft occupation, tribute, peaceful campaign in three ages, 400 revolts against the odds shown, invasion decision with its four answers, 40 wars fought to the end, a war of conquest to settlement, a neighbour kingdom taken with the real war rules and freed, first 20 years, years of peace, recorded history and old saves untouched), `world-divergence` (home country may be a subject only after 20 years), `tools/balance/occupation.cjs` (80 games × 3 policies), `tools/balance/conquest-wars.cjs` (227 wars by shown odds), `tools/qa/occupation.cjs` (browser: Sovereignty pane occupied and at war, buttons, accounts line, notice) | Covered in the engine and headless Chrome; no human play-through; empire building over a whole reign not measured |
| UI journeys | `tools/qa/journey.cjs` (3 dates, 25 years by clicking only, every tab and sub-section, no console errors, no dialogs) | Covered |
| Layout at 7 widths, contrast, map labels, Realm, dialogs, tablets | `tools/qa/*` from 0.4.3 | Covered in headless Chrome only |

## Not tested at all
Real phones and tablets, Safari, Firefox, screen readers, high zoom, slow real networks, real old save files from players, whether any event is unreachable for a real player (47 of 161 events were not met by the bots), whether the game is fun or fair for a person.
