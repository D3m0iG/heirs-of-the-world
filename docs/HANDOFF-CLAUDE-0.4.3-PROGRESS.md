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
| 0 | Branch; fix 2 outdated tests; turn scratch checks into dependency-free tests; keep "before" screenshots | Branch + 2 tests **done**; scratch→tests and screenshots **in progress** (see §6) |
| 1 | Orphan event; button-title contrast (≥4.5:1); map label overlap; save-failure warning | Orphan **done**; contrast, map, save warning **pending** |
| 2 | One block of CSS design tokens (spacing, type, radius, colour, states), gradual migration | pending |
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
- Nothing was pushed: this session's git proxy refused `origin` ("repository not in this session's authorized set"). The commits exist only in the working copy used by that session unless the owner authorised the repo and a push was done. **Check `git log origin/beta-0.4.3` before assuming they are on GitHub.**

## 5. Audit findings still to handle (from the read-only audit, 2026-11-28)
Confirmed defects: (1) orphan softlock — **fixed**; (2) unreadable action-button titles (`k7Button`, `game.js` ~491; text rgb(21,38,49) on dark green; seen in Government, Living world, Space, Estate); (3) incomplete imported save is accepted and replaces the current one without backup (`valid` in `core.js`, `importSave` in `game.js`) — needs stricter validation + backup (needs owner OK if it changes behaviour for existing exports); (4) `save()` swallows storage errors silently (`game.js` ~63); (5) overlapping place labels on the map (`mapSVG`, `game.js` ~730); (6) 2 outdated tests — **fixed**.
Interface: actions below the fold (first action at 678 px at 320×568, fixed bars take 135 px); Realm always shows 14 subsections incl. Space/Technology in 1290; tablet/desktop use the phone column (`.app` max-width defined 3×); only dark theme exists; new-game form 4,715 px tall, empty "Starting career" field before 1800 (CSS overrides the hidden attribute), `window.alert` validation; Living world 5,740 px and Government 5,252 px pages; version not shown; mixed number formats; 3-line geographic note on every screen (`render`, `game.js` ~1263); Realm tab counter ignores Politics/Technology actions (`tabsHTML` ~913); keyboard focus trap only cycles buttons. No horizontal overflow in 29 screens × 7 widths (good — keep it that way).
Legacy text/rules (out of 0.4.3 scope unless owner says): Aldermere lore in era texts (`core.js` 49/55/61), placeholder era texts (67/70/73), "(experimental)" scenario labels (141–148), medieval vocabulary in modern succession text (1621–1622), medieval actions listed in 2000, republics possible before 1750 (`world-politics.js` 53–63).
Code/process: `v5Parts` slices old pages by heading text — **do not rename headings** such as "Your will", "Yearly accounts", "Offices" without adjusting the slicing; CSS has 51 `!important` so a new rule can be overridden by an old one; very long lines in `game.js` (up to ~10k chars) — keep edits tiny and review diffs; dead code (v5Other branches 613–632, 5 unused functions, empty `assets.js`/`world-imported.js`) belongs to 0.4.4; payload 15.4 MB first load, service worker downloads everything twice (`cache:'reload'`) — 0.4.4.
Docs to correct at delivery: changelog says the space test has 66 assertions (it has 71 when run in Node); README still says "experimental pilot".

## 6. Verification toolkit
Repository tests (no dependencies, run each with `node`):
```
for t in tests/*; do echo "== $t"; node "$t"; done
```
Expected at `4b83dda`: geography ✔, orphan-event 9 assertions ✔, painterly-buildings 53 ✔, painterly-events 85 ✔, painterly-localities 388 ✔, painterly-space 71 ✔.
There is no `package.json`/CI. Network package installs were disabled in the session; the checks use only Node built-ins plus, for browser checks, Playwright with `/usr/bin/google-chrome` (headless, `--no-sandbox`) when available.
The previous session's scratch scripts lived **outside the repo** (`/home/claude/scripts`, not persistent): engine loader in an isolated `vm` using the script order in `index.html` (minus `game.js`/`pwa.js`), bot campaigns (120 games, marry/child/rest/work, resolve events, succeed), 15,120-build event scan for events whose options can all be disabled at 0–5 gold, 452-game matrix (every locality at 1250 and 2000 plus every country at other dates), headless-Chrome screenshots of 29 screens × 7 widths with disposable save fixtures, local `http.server` for offline/service-worker checks. Step 0/1 re-creates them inside the repo as tests/tools — if they are not in `tests/` or `tools/` yet, step 0 is not finished.
Baseline results to compare against (audit): 0 horizontal overflow at 7 widths; 452-game matrix 0 failures; bot campaign no stuck event after the orphan fix; offline mode works locally.
Not yet tested by anyone: real phones/tablets, Safari/Firefox, update prompt between two published versions, screen readers, real old saves (schemas 2–5), full play on the live site.

## 7. Working procedure per step
1. State the step, its checklist and expected evidence. 2. Capture "before". 3. Small change. 4. Run all tests + the relevant browser checks. 5. Capture "after" and compare. 6. Update CHANGELOG and this file. 7. Commit (message ends with the attribution lines the session requires). 8. Report to the owner in PT-PT with real results and the next step; never merge to `main` or publish unprompted.
