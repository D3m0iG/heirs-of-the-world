# Beta 0.4.3 — delivery report (UI and navigation)

Branch: `beta-0.4.3` (from `main` at `d1760a8`, Beta 0.4.2n). **Not merged. Not published.** Merging into `main` publishes the site (GitHub Pages deploys from `main`), so it only happens when the owner says so.

## What the owner gets
1. **Fixed** the "An orphan at the gate" softlock (event no longer drawn when neither option is affordable; stuck saves are released on load).
2. **Life screen**: the first decision is visible above the fixed bars on every tested size; one-line place note; news shows the newest line and opens the rest.
3. **Realm**: 14 sections in 4 groups (Land, State, Power, Progress); sections of a later era are visible but locked with their year.
4. **New game**: compact start-date grid, styled fields, on-page error instead of a pop-up, no empty "Starting career" box, collapsible Social origin / Difficulty / Coat of arms.
5. **Dialogs**: keyboard use of every control (including "Choose a file"), focus kept when a dialog redraws, Confirm buttons say why they are disabled; "Family gold" label separates private gold from the public treasury.
6. **Tablet and desktop** (≥ 768 px): wider column with the bottom bars aligned, three tiles per row, decisions in view on laptops.
7. **Coherence**: amounts with thousands separators, build name in the menu, complete Realm tab counter, collapsible long pages (Chronicle 9577 → 1929 px, Living world 5576 → 1390 px at 390 px wide).
8. **Safer saves**: strict import with a refused-with-reason message, one backup of the replaced game, visible warning when the browser cannot store the game.
9. **Readability and tools**: button contrast ≥ 6.57:1 (was as low as 1.5:1), map labels without overlaps, CSS design tokens (no visual change), 12 test files and 11 browser QA tools.

Save format unchanged (`H.VERSION` 6, key `heirs-of-the-world-v1`, export prefix `HOTW1:`). Heirs of Aldermere untouched.

## Evidence (final files, headless Chrome on Linux)
- `node tests/run-all.cjs`: 12 of 12 files pass.
- `tools/qa/*.cjs` (need Playwright and Chrome): screens at 320/360/390/412/480/768/1280 px: 308 measurements, 0 overflow, 0 page errors; contrast, map-labels, life-metrics, wide-metrics, realm, newgame, sheets-keyboard, coherence, import, save-warning: all pass.
- Phones unchanged by the tablet/desktop work: 54 phone screenshots identical with and without that CSS (4 others are known non-deterministic images).

## Not verified (be honest with testers)
Real phones/tablets, Safari, Firefox, screen readers, browser zoom, 4K, a real offline update from 0.4.2n (the new cache name `hotw-beta-0.4.3-painted` is what triggers it), real older save exports (only generated fixtures), the live deployment.

## Known limits / deferred
- Token phase B (merge near-duplicate values, palette, disabled states, fewer `!important`, inline styles) needs the owner's review.
- D1 theme: dark only (no light theme).
- Estate pages and the Territories map card are still long; some engine strings still carry plain numbers (display is fixed).
- Disabled buttons are native `disabled` (not keyboard-focusable); their text is still read in lists.
- Small tap targets: Profile 32 px, Menu 34 px (above WCAG 2.2 AA 24 px, below 44 px).

## Checklist before publishing (owner decides)
1. Open the branch build on a real phone (a preview from the branch, or the files served locally) and play a few years: new game, Life, Realm groups, a dialog, Save and load.
2. If happy: merge `beta-0.4.3` into `main` (fast, no conflicts expected: `main` has not moved since `d1760a8`).
3. After GitHub Pages deploys, reload once; installed copies show the update prompt (cache name changed).
4. Rollback if needed: revert the merge commit on `main`.

Next planned: 0.4.4 optimisation and stability, then 0.5 balance, tests and progression.
