# Claude handoff — START HERE

**Nota de 2026-12-02: o estado atual está em `docs/PROJECT_STATE.md`. A `main` é `b13e897` (Beta 0.7.1) e já inclui a `beta-0.7`; as referências abaixo a 3af41cc / 0.4.2n e a «não integrado» são históricas.**

Date: 2026-11-28. Product: Heirs of the World (independent of Heirs of Aldermere).
Repository: https://github.com/D3m0iG/heirs-of-the-world
Live URL: https://d3m0ig.github.io/heirs-of-the-world/
Verified pre-handoff main: 3af41cc6fa5da57a92a4c33f5b4c6df89618a338; title in index.html: Beta 0.4.2n. Subsequent documentation-only commits are expected.

**Update (Beta 0.4.3 implemented on branch `beta-0.4.3`, NOT merged and NOT published): read `docs/HANDOFF-CLAUDE-0.4.3-PROGRESS.md` for decisions, the 9 steps (all done), evidence and verification toolkit, and `docs/DELIVERY-BETA-0.4.3.md` for the delivery report and the merge/publish checklist.**

## STOP: read-only onboarding until the owner authorizes work
This handoff is not an instruction to start implementing. First inspect the repository, read every documentation file, inspect tests/code, and report findings in European Portuguese. Do not edit/create/delete repository files, change branches/remotes, commit, push, open PRs, deploy, install dependencies, spend image credits, or alter saved games until the owner explicitly says to start. Safe read-only inspection (git status/log/show, file reads) is permitted; optional non-mutating tests only if already available, isolated, and not affecting the owner's saves or files. If tools/access are missing, report that rather than guessing. Do not claim prior tests as your own. After the report, stop and wait.

## Reading order (complete tracked documentation inventory at handoff)
1. This file: docs/HANDOFF-START-HERE.md
2. docs/HANDOFF-NEXT-PHASES.md — detailed roadmap and acceptance gates.
3. docs/HANDOFF-VERIFICATION.md — audit report format, baseline checks and QA.
4. README.md, CHANGELOG.md, docs/STATE-AUDIT-2026-11-28.md
5. docs/WORLD_DYNASTY_ROADMAP.md, docs/painterly-visual-pass.md
6. docs/PHASE_1_GEOGRAPHY.md
7. docs/ALPHA_0_2.md, docs/ALPHA_0_4.md, docs/ALPHA_0_4_1.md, docs/ALPHA_0_5.md, docs/ALPHA_0_6.md, docs/ALPHA_0_7.md, docs/ALPHA_0_8.md, docs/ALPHA_0_9.md
8. docs/BETA_0_1.md, docs/BETA_0_2.md, docs/BETA_0_3.md
9. Any additional tracked docs, project instructions, and changelogs discovered in the current checkout (do not limit reading to this list).

Older documents are snapshots, not current instructions to repeat previous work. In conflicts, check latest owner instruction, current main code and newest changelog; flag unresolved differences. The original roadmap was a proposal; do not assume all proposed features exist.

## Verified baseline and architectural map
- Browser game: static HTML/CSS/JavaScript served through GitHub Pages; installable PWA. No mandatory paid backend. English game text; communication with owner in PT-PT.
- index.html loads assets/hoa-assets.js (list of picture URLs; the pictures are files in assets/img/), core.js, v11-art.js, world modules, world-visual.js, painterly packs, game.js, pwa.js. Preserve dependency order. style.css + world-visual.css contain inherited and newer UI. assets.js exists; check actual use before removing anything.
- core.js: engine, data, family/succession, personal economy, careers, properties, events, legacy features; game.js: UI, actions and render paths, dialogs, storage, navigation. world-geography.js, world-catalog.js, world-imported.js, world-territories.js and world-map-data.js: geography/atlas; world-politics.js: regimes/elections; world-power.js: public finances/diplomacy/federations; world-technology.js: research/space; world-beta.js: economic cycles, conflict, era events; world-conquest.js: sovereignty; world-living.js: demographics. world-visual.js: raster art registry, v11-art.js: legacy visual helpers. sw.js, pwa.js, manifest.webmanifest: offline, install and updates.
- Save key heirs-of-the-world-v1; export prefix HOTW1:; core schema version 6 at inspected baseline. Verify these against latest code before any change. Never mix with Aldermere saves. Keep existing stable IDs, seeded history, import/export and succession. No save schema bump for cosmetic work.
- 16 start scenarios 1000–2000, 13 engine eras, 2100 milestone not hard ending. Governments are independently simulated; eligibility dates are not mandated historical dates (e.g. Portugal and Spain can change regimes in different years). Political office is not hereditary; preserve private vs public funds and ownership.
- Latest documented coverage: 14 playable origins, 128 curated localities, 27 simulated political states, four visitable legacy slots per dynasty. Verify counts, do not claim a complete globe or historical boundaries. Population is synthetic/aggregate; international player migration is not implemented. Seven space missions plus lunar/Mars base mechanics.
- Main visual pass 0.4.2a–n: 115 new original raster assets (6 banners + 36 homes + 7 vehicles + 8 garments + 9 investment buildings + 20 locality images + 20 events + 9 space images). Confirm registry counts. Legacy art is additional. Keep character identity stable through age/clothing. User explicitly rejected flat vector stand-ins for major art; preserve painted realistic look. Functional icons/maps can remain vector. Locality art is generic by 4 architecture families × 5 existing population tiers. No external runtime image service.
- 0.4.2n has Space mission art and responsive cards, not new mission rules. Earlier 0.4.2k buildings use founding-era art; event art covers 12 beta events and selected common events, not every notification. Space illustrations are conceptual.
- Previous reports contain test counts, not a fresh full regression. 0.4.2n changelog recorded 66 static/JS + 24 isolated panel assertions; the reproducible Node script, when run in 0.4.3, performs 71 (now corrected) and the whole suite runs with `node tests/run-all.cjs`. Browser, physical device, real offline update and live deployment remain unverified. Read actual test scripts; see verification doc.
- Status (2026-11-28 unattended run): 0.4.3 (UI/navigation), 0.4.4 (optimisation), 0.5 (balance/QA) and 0.6 groundwork are done; see `CHANGELOG.md`, `docs/BALANCE-REPORT-0.5.md`, `docs/QA-MATRIX-0.5.md` and `docs/DESIGN-0.6-LIVING-WORLD.md`. On 2026-11-29 the owner accepted every recommendation (D6–D13, P1–P3, P5); the expansion is Beta 0.6.1 on branch `beta-0.6.1` (see `CHANGELOG.md` and section 7 of the design doc). 0.6.1 was merged into `main` on 2026-11-29. **Beta 0.7.1 (same branch, not merged): the dynasty's country can fall under foreign rule (soft occupation, tribute), three ways back, wars of conquest before 1900; worlds of their own only; rules and constants in section 11 of the 0.7 design doc, test `tests/occupation.test.cjs`, numbers `docs/balance/occupation-0.7.1.json`.** **Beta 0.7.0 (branch `beta-0.7`, not merged): worlds of their own** — read `docs/DESIGN-0.7-WORLDS-OF-THEIR-OWN.md` first. Key rule for any future change: decide for every use of a year whether it means the calendar (`s.year`: ages, dates, durations, chronicle) or what exists now (`H.dy(s)`, or `H.epoch.of(s, country, year)` for another country); never compare `s.year` with a history-book year. `tests/recorded-identity.test.cjs` must stay green; if a rule is changed on purpose, regenerate its fixture and say why in the changelog. Open: the three decisions at the end of the 0.7 design doc, GeoNames import (D12), the 7 events no test reaches, real-device testing; proposed later gates to 1.0.

## After authorization
Only the explicitly authorized phase. Establish a clean baseline and backups, avoid rewriting large working modules, keep commits small and coherent, do not silently merge/publish if not authorized. Keep CHANGELOG and roadmap updated with concrete tests and known limitations. Give owner progress and testable link when verified. The owner's explicit instruction overrides proposed scheduling; seek approval for scope changes, destructive actions, spending, or release decisions. Stop at phase completion for acceptance.
