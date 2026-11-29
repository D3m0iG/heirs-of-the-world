# Changelog

## Beta 0.7.0 — 2026-11-29 (branch `beta-0.7`, not merged) — Worlds of their own

Owner request (2026-11-29): "I want my save and yours to be completely different." Option 2 of three was chosen: vary the dates and the political course of the world, keep the order of the ages, keep recorded history as an option, change only new games. Design: `docs/DESIGN-0.7-WORLDS-OF-THEIR-OWN.md`.

- **A world of its own** (default for new real-world games). Each world has its own tempo and each of the 27 countries leads or lags. The rules now use a *development year* (`H.dy`, new module `world-epoch.js`) instead of the calendar year to decide the age, prices, trades, goods, vehicles, properties, dated events, titles, colonies, banks, the international layer and space missions. Ages, dates, durations and the chronicle still use the calendar.
- **Starting ages.** The 16 start choices begin in the calendar year in which the chosen country reaches that age in the rolled world. The New game screen shows the world code, the year of every age and "Roll another world".
- **Recorded history** option: ages arrive in the years of the history books everywhere, as before 0.7. Aldermere, the daily challenge and saves made before 0.7 are unchanged.
- **National fortunes**: in a world of its own, prosperity and arms of each country rise and decline over centuries around a level of its own.
- **Empires before the modern age**: strong, advanced states take weaker ones and subject countries break free; the same process writes the history of the world before the game starts. The dynasty's own country and its three neighbour kingdoms are never taken by it; from 1900 the existing rules take over.
- **Technology** is discovered by the most advanced country of the world; missions and trades still need the home country's own age.
- **Population model 2** (owner decision P4), for every game started from 0.7 on: growth follows development, scaled per country towards approximate reference sizes for the year 2000 (round figures from memory, not sourced). Portugal in the Global Age: 6.8 … 10.7 … 15.6 million (5% … median … 95% of 60 worlds); it was 12–27 million.
- **Interface**: Realm → Progress → Ages of the world (current age, next age, place among countries, all countries by age, powers of the world); first-screen notice for a new world; "available from …" texts show this world's own year; texts that mentioned a century have a neutral variant.
- **Measured** (`node tools/balance/epoch.cjs --worlds=600`, Portugal): development year in calendar 1500 is 1349 … 1497 … 1718 (2% … median … 98%), in calendar 2000 it is 1706 … 1999 … 2416; the Global Age starts between 1702 and 2406; leader and laggard are about 147 development years apart; all 27 countries lead in some world. (`node tools/balance/worlds.cjs --worlds=60`): 60 different maps of empires in 60 worlds from the Age of Reason on.
- **Regression guard**: `tests/recorded-identity.test.cjs` — 51 seeded campaigns of 80 years are byte-for-byte identical to the unmodified 0.6.1 engine at 303 complete-state checkpoints (recorded history with the old population model, and Aldermere). The 576 balance campaigns of 0.6.1 played in recorded history: identical outcome in 576 of 576 (run before the population model changed).
- **Tests**: 27 files. New: `recorded-identity`, `world-epoch` (1.76 million assertions: determinism, never backwards, exact starts for 16 ages × 14 countries, untouched recorded history, divergence), `world-divergence` (fortunes, empires, populations, protections). Adapted to worlds with their own calendar: `invariants`, `new-game-matrix`, `space-program`, `world-politics`, `engine-campaign`. New tools: `tools/balance/epoch.cjs`, `tools/balance/worlds.cjs`, `tools/qa/world.cjs` (browser: New game screen at three widths, start in each of the 16 ages, Ages pane, recorded history, a pre-0.7 save).
- No save-format change (`H.VERSION` 6). New optional save fields: `epoch`, `living.model`.
- Not verified: real phones, Safari, Firefox, screen readers; new-game time on a phone (0.35–0.85 s on the development machine; 0.32–0.70 s in 0.6.1); balance of very slow and very fast worlds beyond the two bots.
- Version 0.7.0 in `index.html` and `sw.js` (`hotw-beta-0.7.0-painted`).

## Beta 0.6.1 — 2026-11-29 (merged into `main` on 2026-11-29) — Living World expansion

Owner decisions taken on 2026-11-29: D6 (b), D7 (b), D8 (b), D9 table by kind, D10 zoom and clusters, D11 keep, D12 later, D13 no save bump; P1, P2, P3 and P5 as recommended; P4 unchanged; dark theme only; design tokens phase B later.

- **764 localities** (was 128): about 50 per country in all 14 countries, in the new `world-catalog-2.js`. Hand-written, approximate modern reference positions; every new id is frozen in `tests/fixtures/locality-golden.json`.
- **Settle in any locality** (new action "Settle in another locality", also "Settle here" from the map). The dynasty keeps four known places (one village, one town, one port, one great city); a new place takes the slot of its kind, so trades, prices and cargo follow the kind of place. Cost by real distance; same consequences as "Move away". Ancestors keep the name of the place they lived in. New module `world-localities.js`; `H.geo.settle`, `H.geo.kindLabel`, `H.moveCostKm`.
- **Living World stores only the places the dynasty touched** (living data version 2). Other localities are derived on demand from the country figures and the save's seed (same save, same answer; nothing stored). A new game stores 4 places (about 6.6 KB of living data); after 20+ moves it stays under 40 KB. Older saves (every catalogue place stored) are kept exactly as they are.
- **Country map** in Realm → Settlements: every locality, zoom ×1–×64, pan, clusters with a count (tap to zoom; at the last zoom a list), keyboard and screen-reader names, 44 px controls. The four-place map stays above it.
- **P1**: a founder who dies childless before 25 is followed by a cousin (once per dynasty). **P2**: a married head who dies childless leaves a ward adopted by the spouse for 30% of the gold and 15 prestige (once per dynasty). Measured on the same 576 seeded campaigns: dynasties ended 43 → 15; ended in year 0: 2 → 0 (`docs/balance/cohorts-0.6.json`).
- **P3**: a simulated state with more than 15 years of revenue in the treasury spends half of the excess on public works each year (+1 support, +1 health); never the player's own state while the player governs. Measured (3 campaigns to 2160, 81 states): median 11 years of revenue, highest 16.3 (was 18 and 40).
- **P5**: new test `events-all-paths`: 154 of 161 events run through every enabled option in real and controlled states (78,937 choices) with no crash, stuck screen or invalid save. Not exercised: `realm.invasion`, `realm.plot`, `realm.revolt`, `realm.blight`, `dip.call`, `col.pirates`, `col.revolt` (need a realm, colonies or allies).
- Tests: 24 files (new: `localities`, `succession-lifeline`, `events-all-paths`; `living-accounting`, `locality-registry` and `world-politics` extended). New browser tool `tools/qa/country-map.cjs`: all 764 localities reachable by clicking in all 14 countries, no overlapping markers, settle + reload, and a pre-0.6 save.
- No save-format change (`H.VERSION` 6). New optional save fields: `lifeline`, ancestor `placeName`, living `version: 2`.
- Version 0.6.1 in `index.html` and `sw.js` (`hotw-beta-0.6.1-painted`).

## Beta 0.6.0 — 2026-11-28 (branch `beta-0.6`) — Living World groundwork

- **Groundwork only.** No new places, rules, events or balance values, and no save-format change (`H.VERSION` stays 6). Gameplay expansion needs the owner's decisions D6–D13 in `docs/DESIGN-0.6-LIVING-WORLD.md`.
- Settlement map: markers closer than 16 px are pushed apart for display (real coordinates and distances unchanged) with a one-line caption. Before, Giza/Cairo were 2 px apart and Sacavém/Lisboa 5 px (23 of 128 geographies below 12 px); now all 128 are at least 15.5 px apart. Pixel comparison of 452 era screenshots: 414 identical, the 38 that differ are only the Realm and Realm-map screens.
- New read-only API `H.geo.locality`, `H.geo.validate`, `H.geo.upgrade` (v1 → v2), plus `km` and `fold` exposed for tests.
- New tests: `locality-registry` (4,516 assertions, includes a frozen golden file of every place id, slot and coordinate — additive-only) and `living-accounting` (21,910 checks: population conserved per country and per place, migration sums to zero, simulated places equal the catalogue).
- New tool `tools/perf/living-scale.cjs`. Measured: 16 places 0.64 ms per year / 10 KB, 1,600 places 5.9 ms / 364 KB, 16,000 places 66 ms / 3.5 MB. CPU is not the limit; save size is (`localStorage` ≈ 5 MB).
- `docs/DESIGN-0.6-LIVING-WORLD.md`: design, data provenance (GeoNames CC BY 4.0 attribution needed before any import), decisions with options and recommendations.
- Version 0.6.0 in `index.html` and `sw.js` (`hotw-beta-0.6.0-painted`, 359 precache entries).

## Beta 0.5.0 — 2026-11-28 (branch `beta-0.5`)

- Balance and stability measured, **no balance value changed**. `docs/BALANCE-REPORT-0.5.md`: 576 seeded multi-generation campaigns (16 start dates × 3 origins × 6 seeds × 2 bot policies, up to 150 years, no injected wealth; the two runs made for the report were identical in 576 of 576), event frequency, real wage by era, demography, national treasuries, five proposals with before/after figures (P1 founder dies in year 0, P2 dynasties ending with a spouse but no living child, P3 national treasuries piling up, P4 simulated populations and regimes versus history, P5 events the bots never reach). Decisions are the owner's.
- New regression tests (all dependency-free, all in `node tests/run-all.cjs`): `determinism` (same seed gives the same game in six eras), `invariants` (126,000 checks over 32 campaigns: no NaN, ranges, research order, budget identity, population, valid after a save round trip), `economy-tables` (every open trade pays in every date × origin, tiers climb, property payback), `movement` (every offered destination from every date), `world-politics` (regimes, elections, history order, transitions over 100–150 year campaigns, budgets, conquest, demography) and `space-program` (controlled fixture: seven missions, research order, lunar base, Mars colony, governor). Mutation-checked: a deliberately wrong bound makes `invariants` fail.
- New tools: `tools/balance/{cohorts,policy,report,events}.cjs`, `tools/qa/journey.cjs` (browser: three dates, 25 years by clicking only, every tab and sub-section, save code loaded in a fresh profile, reload; no console errors or dialogs).
- Fixed: the epilogue share card said "HEIRS OF ALDERMERE" / "A MEDIEVAL LIFE IN MANY GENERATIONS" for every era; it now names this game. Every page load requested a missing `/favicon.ico` (404 in the console); the page now declares its icon (also in the offline precache).
- `docs/QA-MATRIX-0.5.md`: what is checked by what, and what is not tested at all (real devices, Safari, Firefox, screen readers, real old saves, event paths no bot reaches).
- Version 0.5.0 in `index.html` and `sw.js` (`hotw-beta-0.5.0-painted`).

## Beta 0.4.4 — 2026-11-28 (branch `beta-0.4.4`)

- Optimisation: the 323 painted pictures (10.35 MB) are no longer base64 text inside 29 JavaScript files (15.4 MB, 11.2 MB gzipped). They are now ordinary image files in `assets/img/<content-hash>.webp|png`, and the JavaScript that names them is 17.6 KB in total. The bytes of every picture are unchanged (no re-encoding): `tools/migrate/art-snapshot.cjs` fingerprints all 208 portrait/scene entries and all 115 painted-pack entries (including garment anchors) before and after, and they are identical. 452 screenshots (16 starting dates + 3 saves, every main screen) are pixel-identical before and after.
- Measured on the same machine (simulated throttling, see `tools/perf/measure.cjs`): first visit to first screen 56.8 s → 2.1 s on a 1.6 Mbps / 4× slower CPU profile, 0.80 s → 0.26 s unthrottled; data downloaded before the game is usable 10.68 MB → 0.25 MB; JavaScript heap 36–39 MB → 3 MB. Pictures now load when they are shown. A returning, installed player was already instant (service worker) and still is.
- Offline: the service worker still precaches everything (now 359 files, in the background after the game is already usable). The precache list is generated from `index.html` and the image folder (`node tools/build/sw-files.cjs --write`) and checked by `tests/art-layout.test.cjs`, so a file can no longer be forgotten. The old network-first special case for `painterly-scenes.js` is removed (a new build already gets a new cache name and the player is asked before updating). Picture files are named by content, so an HTTP-cached copy is always the right one.
- `tools/qa/offline.cjs` (new): first visit precaches all 359 files; with the network cut the game starts and every picture on Life, Estate, Realm and Family loads; a new build is offered (not forced), the old and new caches coexist until the player agrees, the old cache is then removed and the save is byte-for-byte unchanged.
- `assets/part-00..15.js` are replaced by `assets/hoa-assets.js` (a 208-entry list; the numeric positions used by `core.js` and `game.js` are unchanged). Version 0.4.4 in `index.html` and `sw.js` (new cache name `hotw-beta-0.4.4-painted`).
- Tests: `tests/art-layout.test.cjs` (new), `painterly-buildings/events/localities/space` updated to check files instead of base64. New QA tools: `tools/qa/era-fixtures.cjs`, `tools/qa/era-shots.cjs`, `tools/perf/measure.cjs`, `tools/migrate/*`.
- Evaluated and not done: re-encoding the pictures to smaller lossy files (would change the art; not worth the risk), splitting the 14 stylesheet/script files further (no measurable gain now that the weight was in the images).

## Beta 0.4.3 — 2026-11-28 (branch `beta-0.4.3`, not published)

- Fixed the "An orphan at the gate" softlock: the event is no longer drawn when the player cannot afford either option, `advance()` now skips any event whose options are all disabled, and `H.unstick()` releases saves that were already stuck (called on render). No save-format change; existing saves stay compatible.
- Fixed two outdated tests: `tests/geography.test.js` (minimum places per country is now 8) and `tests/painterly-buildings.cjs` (version and offline cache name are now read from `index.html` instead of hardcoded).
- Added `tests/orphan-event.test.js` (9 assertions, confirmed to fail on the previous code and pass on the fix).
- Action-button text is now light on the dark-green plate in every era and state (rendered contrast ≥ 6.5:1; before, several buttons were as low as 1.5:1). Map labels no longer overlap labels or markers in any of the 128 localities (56 maps had overlaps). A visible warning appears when the browser cannot store the save. No rule or save-format change.
- Loading a save code is now checked more strictly: an incomplete or damaged code is refused with a reason and the current game is not changed; the game being replaced is kept as one backup that can be restored from Save and load. Save format unchanged.
- Life screen: the first action is now visible above the fixed bars on every tested size (before, 19 of 21 combinations hid it; at 320×568 it started 315 px below the bars' top edge). One-line place note, tighter header and HUD, profile link under the portrait, news shows its newest line and opens the rest on tap, decorative banner and secondary blocks give way on shorter screens. No rule or save change.
- Realm: the 14 sections are grouped into Land, State, Power and Progress (4 buttons plus the sections of the active group). Sections that belong to a later era stay visible but locked, with the year (Federations 1800, Technology 1450, Space 1950). No action was removed or changed (156 sections compared, 0 differences); new check `tools/qa/realm.cjs`.
- New game screen: the 16 starting dates are a compact grid with the description of the chosen one below; Country/Birthplace/Search fields match the other fields; an impossible birthplace shows a message on the page instead of a browser pop-up; the empty "Starting career" box no longer appears before 1800 (it was visible in 8 of 16 dates). New check `tools/qa/newgame.cjs`.
- Dialogs: "Choose a file" (Save and load) can now be used with the keyboard; keyboard focus is kept when a dialog redraws and cannot leave it from text boxes; a disabled Confirm button explains why. The gold shown in the header and Estate is labelled "Family gold" so it is not confused with the public treasury. New check `tools/qa/sheets-keyboard.cjs`.
- Tablet and desktop (from 768 px wide): a wider column with the bottom bars aligned to it, three action tiles per row, capped banner and residence picture, flatter tiles on short laptop windows. The first row of decisions is now visible on all 15 tested sizes (before, 8 of 15 hid it under the bottom bars). Phones are unchanged. New check `tools/qa/wide-metrics.cjs`.
- Coherence: amounts written by the game as plain text ("2428 gold") now use thousands separators like the rest; the menu shows the build name; the Realm tab counter includes every available decision (Politics, Technology and the rest, not just Standing and Crown); long pages are collapsible (Living world, Territories, Chronicle years, and Social origin, Difficulty and Coat of arms on New game). Page heights at 390 px: Chronicle 9577 → 1929, Living world 5576 → 1390, New game 3961 → 2368. New check `tools/qa/coherence.cjs`.
- CSS design tokens (spacing, corner radius, type size, plus colour roles for the new rules) at the top of `style.css`; 432 literals now use them with no visual change (98 screenshots pixel-identical). `tests/css-tokens.test.cjs` guards them.
- Added dependency-free tests: `event-softlock`, `engine-campaign` (48 bot campaigns), `new-game-matrix` (224 games), `save-compat` (v2–v5 upgrade, export code, corrupt input), plus `tests/run-all.cjs`; and browser QA tools in `tools/qa/` (fixtures, screens at 7 widths, button contrast, map labels, save warning).
- Validation: all 6 inherited/new unit tests in `tests/` pass; 120-game bot campaign and a 15,120-build event scan show no stuck event; headless Chrome confirmed a stuck save loads and continues. Version string and cache name unchanged until release.

- Release closing: version 0.4.3 in `index.html` (title, shown in the menu) and `sw.js` (offline cache `hotw-beta-0.4.3-painted`, a new name so installed copies update); `tests/version-consistency.test.cjs` keeps the version equal in the title, cache name, newest changelog entry and README; `tests/painterly-space.cjs` no longer hardcodes the version.
- Validation (run on the final files, headless Chrome 1280/800 etc., not on real devices): 12 test files pass (`node tests/run-all.cjs`: 48 bot campaigns of 80 years, 7560 event builds, 224 new games, 46 save-compatibility assertions, 71 space, 53 buildings, 85 events, 388 localities); browser checks pass at 320, 360, 390, 412, 480, 768 and 1280 px (308 screen/width measurements, 0 horizontal overflow, 0 page errors; rendered button contrast ≥ 6.57:1; 128 maps with 0 label overlaps; first action visible on 21 of 21 phone/tablet combinations; first row of decisions visible on 15 of 15 tablet/laptop/desktop combinations). Save format unchanged (`H.VERSION` 6, key `heirs-of-the-world-v1`, export prefix `HOTW1:`).
- Not verified: real phones and tablets, Safari and Firefox, screen readers, a real offline update from 0.4.2n, saves from real older exports (only generated fixtures), live deployment. Owner acceptance on a real phone is required before publishing.
- Next: 0.4.4 optimisation and stability.

## Beta 0.4.2n — 2026-11-28

- Nine original painted WebP illustrations: solar-system overview, space agency and all seven mission concepts. Added to the Space panel and established lunar/Mars base cards. Mission states remain clearly labeled; future illustrations are conceptual.
- Replaced the simplified SVG overview. Added responsive mission cards, lazy image decoding/loading, and versioned offline cache registration. No changes to mission rules, costs, authority, unlock dates, core, or saves.
- Validation: 71 JavaScript/static assertions (corrected in 0.4.3: the script was written with 66 in this note but performs 71 when run) on the committed files (including exact asset transfer equality and unchanged core/technology blob SHAs), plus 24 isolated Space panel assertions on the published main branch using stubbed engine state (no agency, active/completed missions, bases, actions and render-state preservation). Reproducible registry/static test script: `node tests/painterly-space.cjs` (not executed in Node here). Full gameplay regression, real browser/mobile rendering, PWA runtime and live deployment remain unverified.
- Next: 0.4.3 interface and navigation polish.

## Beta 0.4.2m — 2026-11-28

- Added 20 original painted WebP event illustrations (530,920-byte JS pack): all 12 beta-era events and eight historic/modern shared illustrations for weddings, twins, illness, floods and festivals.
- Event sheet resolves exact event IDs first, then era-specific shared art for seven common event IDs. Uncovered historic events keep legacy illustrations; uncovered modern events retain existing behavior. No new events or changes to event rewards, choices, or saved state.
- Updated script loading, offline cache and responsive event art styling. Core blob unchanged.
- Validation: 86 remote JavaScript assertions (including exact asset transfer equality) and seven static integration checks passed. Registry checks reproducible via `node tests/painterly-events.cjs` (85 assertions, excluding transfer equality). Generated pack syntax checked locally. Full browser, mobile, gameplay regression and live deployment not yet verified.
- Illustrations are generic; shared modern scenes do not have a separate variant for every era. Election and discovery notifications outside event sheets are not covered by this update.
- Next: 0.4.2n space illustrations.

## Beta 0.4.2l — 2026-11-28

- Added 20 original painterly WebP locality illustrations (four architectural families × five population tiers), 857,471-byte JS pack.
- Settlement cards and detail sheets choose art from current era and actual simulated population. Existing era banners stay unchanged.
- 13 engine eras grouped into historical (1000–1799), industrial (1800–1949), contemporary (1950–2049), and future (2050+). Reuses the existing five demographic thresholds; legacy saves without demographics use the slot's original tier.
- Generic illustrative scenery, not a reconstruction of named real locations; no new playable slots or demographic rules. The art changes by family and tier rather than every individual year.
- Cache and script order updated. Core blob unchanged; no save key, schema, action, or balance changes.
- Validation: 388 JavaScript assertions executed against the remote registry and art pack, with a stub of the existing population classification; 8 remote integration checks and game/service-worker syntax checks passed. Reproducible registry tests: `node tests/painterly-localities.cjs`. Full gameplay regression, actual browser rendering, live Pages deployment and mobile acceptance not verified.
- Next: 0.4.2m event illustrations.

## Beta 0.4.2k — 2026-11-28

- Added nine original painted WebP property illustrations: factory, rail depot, commercial building, hotel, office building, logistics center, technology company, skyscraper and robotics laboratory.
- Loaded the 561,476-byte JS asset pack before the UI and added it to the versioned offline cache.
- Registry prefers era-specific art and otherwise uses the property's original founding-era illustration in modern eras. No vector fallback.
- No changes to core.js, game.js, save keys, investment costs, availability dates or simulation rules.
- Validation: 49 local Node assertions for asset headers, card lookup, historic exclusion, override priority and existing home/vehicle lookup. Four integration checks on GitHub (HTML version, script order, SW asset list, cache name); remote asset content exactly matched the local generated pack. Core and game blob SHAs unchanged.
- Reproducible checks: `node tests/painterly-buildings.cjs`. Full gameplay regression, browser/PWA runtime and mobile visual acceptance not yet rerun.
- Limitation: one founding-era image per modern investment, not a complete illustration matrix of each property across later eras. Legacy medieval holdings and estate buildings not expanded by this update.
- Next: 0.4.2l locality illustrations and settlement evolution.

See [state audit and roadmap](docs/STATE-AUDIT-2026-11-28.md) for the prior baseline.
