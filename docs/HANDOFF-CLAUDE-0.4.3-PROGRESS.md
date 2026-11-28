# Handoff — Beta 0.4.3 progress (living document)

Product: Heirs of the World (independent of Heirs of Aldermere). Owner: Luis Barros (Portugal). Talk to him in European Portuguese; all in-game text stays English.
Repository: https://github.com/D3m0iG/heirs-of-the-world · Live: https://d3m0ig.github.io/heirs-of-the-world/
Baseline audited: `main` at `d1760a8` = Beta 0.4.2n. Work branch: `beta-0.4.3` (created from `d1760a8`).

This file is the single place a new agent should read to know **what was decided, what is done, what is left, and how to verify**. Read it after `docs/HANDOFF-START-HERE.md`, `docs/HANDOFF-NEXT-PHASES.md` and `docs/HANDOFF-VERIFICATION.md` (those describe the product, roadmap and rules; this one describes the 0.4.3 work state). **Update this file at the end of every step.**

## 1. Hard rules from the owner (do not break)
- Do **not** merge `beta-0.4.3` into `main` and do **not** publish until the owner says so explicitly. The live site seems to deploy from `main`; every commit there is public.
- Do not rebuild from scratch; preserve all features and all existing saves (`H.VERSION = 6`, key `heirs-of-the-world-v1`, export prefix `HOTW1:`, stable IDs).
- Keep the realistic painted art style; keep character identity through ageing/clothing; political change dynamic and independent per country; game continues after 2100; must work on phones, tablets and computers; no mandatory paid services.
- Never present a test as passed if it was not run. Show progress, checklists and real test results; keep CHANGELOG and docs updated; small coherent commits.
- Do not launch sub-agents without asking (credit cost). Do not spend credits on image generation.
- You may recommend improvements to the plan but must not implement them without approval. When a decision is needed, give options with pros/cons and a recommendation, and do not decide for him.
- Model advice for the owner: Sonnet 5.5 high is enough for most steps; recommend Fable only for step 4 (Realm reorganisation touches very long lines in `game.js`).

## 2. Decisions
| # | Decision | Status |
|---|---|---|
| D4 | Orphan event: option A (event not offered when unaffordable + safety exit for events with no usable answer) | **Decided (owner: "faz o que recomendas")** — implemented |
| D5 | Work on branch `beta-0.4.3`, merge to `main` only when owner says | **Decided** |
| D1 | Theme: A dark only (recommended) / B bring back light | Open — default A, ask before step 2 if it matters |
| D2 | Realm sections before their era (e.g. Space in 1290): A hide / **B show as locked with reason (recommended)** / C keep | Open — ask before step 4 |
| D3 | Tablet/desktop: **A wider single column with actions visible (recommended)** / B two columns from ~900 px | Open — ask before step 7 |

## 3. Plan (10 steps) and status
Scope in: legibility, navigation, visual coherence, screen adaptation, basic accessibility, the orphan fix. Scope out: new mechanics, balance, new art, image format change (0.4.4), save schema, dead-code removal (0.4.4), era texts (unless the owner says).

| Step | Content | Status |
|---|---|---|
| 0 | Branch; fix 2 outdated tests; turn scratch checks into dependency-free tests; keep "before" screenshots | **Done** (tests in `tests/`, browser QA in `tools/qa/`, "before" screenshots captured — see §6) |
| 1 | Orphan event; button-title contrast (≥4.5:1); map label overlap; save-failure warning | **Done** (see §4) |
| 2 | One block of CSS design tokens (spacing, type, radius, colour, states), gradual migration | **Phase A done** (exact-literal tokens, zero visual change); phase B (snapping near-duplicates, colour palette, states) pending — needs owner review of visible changes |
| 3 | Life screen: compact header, geographic note on one line; first action visible above the fixed bar at 320×568 and 1280×800 | pending |
| 4 | Realm: 14 subsections into 4 groups; future sections per D2; action list identical before/after | pending |
| 5 | New game screen: styled fields, compact start dates, on-screen validation (no `window.alert`), fix empty "Starting career" field | pending |
| 6 | Sheets/dialogs: keyboard reaches all fields; visible disabled state with reason; private gold vs public treasury distinguished | pending |
| 7 | Tablet/desktop per D3 | pending |
| 8 | Coherence: one number format, version in menu, collapsible long pages, complete Realm tab counter | pending |
| 9 | Close: repeat tests and screenshots at 7 widths, set 0.4.3 in `index.html` + `sw.js`, changelog + version doc, delivery report | pending |

Completion criteria: rules and saves untouched; all tests pass including new ones; before/after screenshots at 320, 360, 390, 412, 480, 768, 1280; list of remaining problems; owner approves on a real phone before publishing.

## 4. What has been done (commits on `beta-0.4.3`)
- `bfd716e` — Fix two outdated tests: `tests/geography.test.js` now requires ≥ 8 places per country (was 16, most countries have 8); `tests/painterly-buildings.cjs` reads the version from `index.html` and checks `sw.js` cache name `hotw-beta-<version>-painted` instead of hardcoding 0.4.2k.
- `4b83dda` — Orphan softlock fix (`core.js`, `game.js`, `tests/orphan-event.test.js`, `CHANGELOG.md`): `ch.orphan.1` weight is 0 when the player cannot afford `esc(s,10)`; `advance()` skips any event whose options are all disabled; new `H.unstick(s)` releases a save already stuck on such an event and is called at the start of `render()` in `game.js`. Regression test fails on the old code and passes on the fix. No save-format change.
- The branch is pushed to `origin/beta-0.4.3` (the owner authorised the repository in the session; `main` was verified untouched at `d1760a8`). A push to the branch does not change the live site; merging into `main` does. **Check `git ls-remote origin` before assuming what is on GitHub.**

- Step 1 — three UI fixes (commit after `40ddc28`):
  - **Button contrast** (`style.css`, block "Beta 0.4.3 — legible action buttons" at the end): the ornate `.primary` face is a dark-green plate drawn by `::after`, and old era rules gave it dark text. Text is now light in every era/state. Measured on rendered pixels with `tools/qa/contrast.cjs`: before 7 of 125 button styles below 4.5:1 (worst 1.52:1, e.g. "Continue" in sheets, "Open Government", "Build"/"Purchase"); after 0 below, minimum 6.58:1. Disabled card buttons raised from opacity .55 to .82 so their reason text stays readable.
  - **Map labels** (`geographicMap` in `game.js`): labels now try 12 positions around each marker and avoid other labels and markers. `tools/qa/map-labels.cjs` checks all 128 localities: before 56 maps had an overlap, after 0. Markers of towns only a few km apart (Sacavém/Lisboa) still overlap each other because positions are real; the list "Explore the towns" below the map is the reliable way to pick them. Possible later improvement: zoom/inset for dense clusters.
  - **Save failure warning** (`save()` and `render()` in `game.js`, `.save-warn` in `style.css`): a visible alert appears at the top of the app when the browser refuses to store the save, and disappears after the next successful save. `tools/qa/save-warning.cjs` simulates a full storage (fails on the old code).
- **Import hardening** (owner approved: "faz o que recomendas"): `H.checkImport(o)` in `core.js` (stricter than `valid`, used only for codes pasted/loaded by the player, never for the save in local storage) rejects missing or invalid name, sex, age, health, trade, year, gold/prestige/acts/rank/houseLvl/gen/n, phase, home town, damaged lists, damaged pending event, and anything `eraOf/listActions/listHeirs` cannot read. `importSave` shows "That save is incomplete or damaged (reason). Your current game was not changed." The game being replaced is stored once under `heirs-of-the-world-v1-backup`; Save and load shows "Restore the previous game (swaps with the current one)". Tests: `save-compat` (46 assertions incl. 15 damage cases and v2–v5), the bot/matrix tests now also assert `checkImport` accepts every real state, and `tools/qa/import.cjs` (browser flow; fails on the old code). Not covered: real old exports (schemas 2–5) from the owner's device.
- **Design tokens, phase A** (`style.css`, block at the very top): `--sp-1..5` (4/6/8/10/12px), `--radius-xs/sm/md/lg/pill` (4/6/8/12/999px), `--fs-65..100` (the ten most used font sizes), colour roles for the 0.4.3 fixes (`--c-on-plate`, `--c-warn-*`) and `--disabled-readable`. 432 literals in `gap`/`padding`/`margin`, `border-radius` and `font-size` were replaced by `var()` (293 + 68 + 71). Proof of zero change: 98 deterministic screenshots (58 screen/width combinations incl. 7 widths) are pixel-identical before and after; 6 screenshots are not deterministic even between two identical runs (new-game start screens with random content, the two menu sheets, and two images that load lazily) and were compared by differing-pixel counts instead. `tests/css-tokens.test.cjs` fails if the tokens vanish or a raw literal for a tokenised value comes back. **Rule: new CSS must use the tokens.**
  Phase B (not done, visible change, needs owner review): snap odd neighbours (5/7/9/11px gaps; 3/5/7/9/10/13px radii; .73rem→.72rem, .77rem→.76rem; the 70 distinct font sizes), build a real colour palette (590 distinct hex literals today; 15 repeat ≥3 times), unify disabled opacities (.5/.55/.6/.64/.82) and focus/hover states, reduce the 51 `!important`, and move the 106 inline styles out of `game.js`.
  Also run after the changes: all 11 test files pass; `tools/qa/screens.cjs` 58 screen/width combinations with 0 horizontal overflow.

## 5. Audit findings still to handle (from the read-only audit, 2026-11-28)
Confirmed defects: (1) orphan softlock — **fixed**; (2) unreadable action-button titles — **fixed** (see §4); (3) incomplete imported save replaced the current one without backup — **fixed** (see §4); (4) `save()` swallowed storage errors silently — **fixed** (visible warning); (5) overlapping place labels on the map — **fixed** (`geographicMap`, `game.js` ~717); (6) 2 outdated tests — **fixed**.
Interface: actions below the fold (first action at 678 px at 320×568, fixed bars take 135 px); Realm always shows 14 subsections incl. Space/Technology in 1290; tablet/desktop use the phone column (`.app` max-width defined 3×); only dark theme exists; new-game form 4,715 px tall, empty "Starting career" field before 1800 (CSS overrides the hidden attribute), `window.alert` validation; Living world 5,740 px and Government 5,252 px pages; version not shown; mixed number formats; 3-line geographic note on every screen (`render`, `game.js` ~1263); Realm tab counter ignores Politics/Technology actions (`tabsHTML` ~913); keyboard focus trap only cycles buttons. No horizontal overflow in 29 screens × 7 widths (good — keep it that way).
Legacy text/rules (out of 0.4.3 scope unless owner says): Aldermere lore in era texts (`core.js` 49/55/61), placeholder era texts (67/70/73), "(experimental)" scenario labels (141–148), medieval vocabulary in modern succession text (1621–1622), medieval actions listed in 2000, republics possible before 1750 (`world-politics.js` 53–63).
Code/process: `v5Parts` slices old pages by heading text — **do not rename headings** such as "Your will", "Yearly accounts", "Offices" without adjusting the slicing; CSS has 51 `!important` so a new rule can be overridden by an old one; very long lines in `game.js` (up to ~10k chars) — keep edits tiny and review diffs; dead code (v5Other branches 613–632, 5 unused functions, empty `assets.js`/`world-imported.js`) belongs to 0.4.4; payload 15.4 MB first load, service worker downloads everything twice (`cache:'reload'`) — 0.4.4.
Docs to correct at delivery: changelog says the space test has 66 assertions (it has 71 when run in Node); README still says "experimental pilot".

## 6. Verification toolkit
Run everything (dependency-free, about 2 minutes): `node tests/run-all.cjs` (`HOTW_FULL=1` for longer campaigns and every locality). Individual files: `node tests/<file>`.
| File | What it proves |
|---|---|
| `geography.test.js`, `painterly-*.cjs` | Inherited tests (places, art registries, offline cache registration, version string read from `index.html`) |
| `orphan-event.test.js` | Regression for the orphan softlock (fails on the old code) |
| `event-softlock.test.cjs` | For every event at 0/5 gold: if all options are disabled the game must not stay stuck (fails on the old code) |
| `engine-campaign.test.cjs` | 48 bot campaigns over all 16 scenarios: no crash, no stuck screen, finite gold, saves valid |
| `new-game-matrix.test.cjs` | 224 new games (every scenario x every country): year, place, actions, 27 states, JSON and export-code round-trips |
| `save-compat.test.cjs` | `H.VERSION` is 6, v2–v5 upgrade, export code, corrupt inputs rejected, 15 damaged-import cases refused by `H.checkImport` |
| `css-tokens.test.cjs` | Design tokens defined; no raw literal for tokenised spacing/radius/font size |
Helpers: `tests/helpers/engine.cjs` (loads the engine in an isolated `vm` using the script order of `index.html`), `tests/helpers/bot.cjs`.
Browser QA (optional; needs Playwright + Chrome, env `CHROME_PATH`, default `/usr/bin/google-chrome`). Also `node tools/qa/contrast.cjs <dir>` (rendered contrast of every action button, exit 1 below 4.5:1), `node tools/qa/map-labels.cjs` (all 128 settlement maps, exit 1 on overlap) `node tools/qa/save-warning.cjs` (full-storage simulation) and `node tools/qa/import.cjs <dir>` (damaged code refused, backup, restore). To prove a CSS-only change is visually neutral: capture `tools/qa/screens.cjs` twice before the change (to learn which images are non-deterministic) and once after, then compare PNG pairs with Pillow `ImageChops.difference(...).getbbox()` (None = identical). Caveat for new browser checks: forced sheets (era notices, talent choice) open at start and dim the page — dismiss them before measuring, and scroll targets to the middle because the fixed bottom bars (135 px) cover content. `node tools/qa/fixtures.cjs <dir>` builds disposable saves (modern 2030, ruler 2062 with space programme, medieval 1290), then `node tools/qa/screens.cjs <dir>` measures 58 screen/width combinations (320, 360, 390, 412, 480, 768, 1280), writes screenshots to `<dir>/shots` and `<dir>/browser-report.json`, and exits 1 on horizontal overflow. If Playwright is missing it says so and exits 2 (not a pass).
"Before" baseline (0.4.2n UI + orphan fix): `/home/claude/qa/before-0.4.3` in the session that created it (104 screenshots, 253 MB, **not committed** — too large; regenerate from `d1760a8` or `bfd716e` with the tools above if the folder is gone). Baseline numbers: new game form 4,715 px tall at 390 px; 0 horizontal overflow on all 58 screen/width combinations; page errors none; cold load 0.37 s locally; new game in 2000 about 0.17 s in Chrome.
Test results at the last commit: all 11 test files pass (engine-campaign ~29 s, new-game-matrix ~90 s, event-softlock ~13 s).
Not yet tested by anyone: real phones/tablets, Safari/Firefox, update prompt between two published versions, screen readers, real old saves (schemas 2–5; only synthetic upgrades are tested), full play on the live site. There is still no `package.json`/CI and no network for package installs in the previous session.

## 7. Working procedure per step
1. State the step, its checklist and expected evidence. 2. Capture "before". 3. Small change. 4. Run all tests + the relevant browser checks. 5. Capture "after" and compare. 6. Update CHANGELOG and this file. 7. Commit (message ends with the attribution lines the session requires). 8. Report to the owner in PT-PT with real results and the next step; never merge to `main` or publish unprompted.
