# Beta 0.6 — Living World: design and groundwork

Status: groundwork delivered in 0.6.0; **expansion implemented in 0.6.1** after the owner accepted every recommendation on 2026-11-29 (see section 7).

0.6 is about turning the four visitable places into a living world of many localities. This document says what exists, what was added in this run, what was measured, and which decisions the owner must take before the gameplay part is built. Nothing here changes a save format or a balance value.

## 1. What already exists (verified in code)

- `world-geography.js`: 14 countries, 128 curated places. Ids are `cc-slug` (curated) or `gn-<geonameid>` (GeoNames, import currently empty). Each geography stores four **legacy slots** (`hollowford`=village, `stonebridge`=town, `merrowport`=port, `highcrest`=capital) because the movement engine and the Aldermere rules only know four places.
- Geography v1 (birthplace only) and v2 (`{version:2,country,birthplace,places:[4 snapshots]}`) both load.
- `world-living.js` already simulates **every catalogue place** of the home country in aggregate (population, jobs, housing, births, deaths, migration), not only the four visitable ones.

## 2. Added in this run (no behaviour change for existing games)

| Item | Where | What it guarantees |
|---|---|---|
| `H.geo.locality(id)` | `world-geography.js` | One read-only record per place: country, kind, source (`curated`/`geonames`), and an explicit precision note ("approximate modern reference position, not a historical or census record"). |
| `H.geo.validate()` | `world-geography.js` | Returns a list of problems: id format, uniqueness across countries, curated prefix, coordinates, slot, region, duplicate name+region, at least 8 places, four distinct base slots. Used by tests and usable by any future importer. |
| `H.geo.upgrade(g)` | `world-geography.js` | v1 → v2 without losing the birthplace; v2 returned unchanged. |
| Marker separation | `H.geo.plot`, `geographicMap` | Display only. Places closer than 16 px on the 320×216 map are pushed apart (60 relaxation passes, deterministic) and a caption says so. Before: Giza/Cairo were 2 px apart and Sacavém/Lisboa 5 px; 23 of 128 geographies had markers closer than 12 px. After: all 128 are ≥ 15.5 px apart and inside the frame. Real coordinates and distances are untouched. |
| Golden freeze | `tests/fixtures/locality-golden.json` | Every existing id with its slot and coordinates, plus the four base ids per country. **Additive-only rule**: ids may be added, never renamed, moved or re-slotted, otherwise saved games break. |
| `tests/locality-registry.test.cjs` | tests | 4,516 assertions: validation, country bounding boxes, golden freeze, create/normalize/birthplace/upgrade for all 128 places, accent/case/same-name search, distance symmetry/triangle inequality/known values, map topology, v1→v2 equivalence, invalid input refused. |
| `tests/living-accounting.test.cjs` | tests | 21,910 checks over 5 countries and ~280 simulated years: population change = births − deaths + migration per country and per place, migration between countries sums to zero, local places never exceed 85 % of the home country, simulated places == catalogue. |
| `tools/perf/living-scale.cjs` | tools | Time and save size as the number of simulated places grows (below). |

## 3. Measured scaling (Node, same machine, median of 5 simulated years)

| Simulated places | One year | Living data in the save |
|---|---|---|
| 16 (today) | 0.64 ms | 10 KB |
| 160 | 1.41 ms | 42 KB |
| 1,600 | 5.9 ms | 364 KB |
| 16,000 | 66 ms | 3.5 MB |

Reading: CPU is not the limit (even 16,000 places is under 0.1 s per year on a desktop; phones are slower but the order of magnitude holds). **Save size is the limit**: `localStorage` is about 5 MB per origin and the whole game shares it, so ~16,000 individually stored places would break saving. The practical ceiling for "every place stored individually" is roughly 1,000–2,000 places.

Consequence for the design: keep individual records only for places the dynasty has touched (visited, owned property, moved to) plus a small fixed set, and compute all others from a country-level model with a seed (deterministic, regenerated on load, nothing stored). This is decision D7 below.

## 4. Data provenance (what must be true before real data is imported)

- Curated places: coordinates are approximate modern positions chosen by the previous agent; they are a game reference, not survey data.
- GeoNames: licence CC BY 4.0 — attribution must appear in the game (credits screen) before any import is shipped. The importer must call `H.geo.validate()` and must only append ids.
- No historical borders, censuses or city sizes are claimed anywhere. Simulated populations are fictional gameplay numbers (for example Portugal reaches 24.6 M in 2000; the real figure is about 10 M) — see finding P4 in `docs/BALANCE-REPORT-0.5.md`.

## 5. Decisions the owner must take (options and recommendation)

- **D6 — How many localities per country?** (a) keep ~8–10 curated (today); (b) ~50–100 curated per country (Recommended: a coherent, testable size, well under the save limit); (c) tens of thousands from GeoNames (needs D7 and attribution).
- **D7 — Storage model.** (a) store every place (simple, breaks above ~2,000); (b) store only touched places, derive the rest from a seeded country model (Recommended); (c) server-side data (rejected: no paid/mandatory services).
- **D8 — Can the player live in any locality?** Today only the four slots are visitable. Recommendation: let the player *start* anywhere (already true for birthplace) and *move* to any locality, mapping its kind to the nearest legacy slot rules until each locality has its own rules.
- **D9 — Per-locality rules** (trade goods, wages, events): recommend a small table by kind (village/town/port/capital/metropolis) first, not per-place data.
- **D10 — Map for hundreds of places:** recommend zoom/pan with clustering instead of drawing all markers (the current 320×216 map suits ≤ 10 places).
- **D11 — Historical realism vs gameplay:** keep "modern reference geography, fictional history" as stated everywhere, or start adding era-specific names. Recommendation: keep.
- **D12 — GeoNames import:** yes/no, and which countries first. Recommendation: only after D6/D7 and the attribution screen.
- **D13 — Save format:** bump `H.VERSION` only when a v3 geography is truly needed; v2 is enough for D6(b)+D7(b) if the touched-place records live in `s.living`.

Until these are answered, 0.6 adds no new places, no new rules and no save-format change.

## 6. Not verified

- Phone-class timing of the living pass (only Node was measured).
- The map with more than 10 places (no such data exists yet).
- Any real GeoNames data (the import list is empty).

## 7. What 0.6.1 implemented (owner accepted all recommendations, 2026-11-29)

| Decision | Chosen | How it was built |
|---|---|---|
| D6 | about 50–100 curated places per country | 764 places (51–59 per country) in `world-catalog-2.js`; hand-written approximate coordinates; checked against country bounding boxes, duplicate rules and a same-region distance outlier scan, **not** against an external gazetteer |
| D7 | store only touched places | living data version 2: the four known places plus any place the dynasty settled in are stored; `H.living.view` derives the others (deterministic from the seed and the country figures, scaled to the stored places) |
| D8 | live anywhere | action `resettle` / "Settle here": the new place replaces the known place of its kind |
| D9 | rules by kind | the existing four rule sets (village, market town, harbour city, capital) apply by kind; no per-place data |
| D10 | zoom and clusters | country map with zoom ×1–×64, pan buttons, clusters, list at the last zoom |
| D11 | keep "modern geography, fictional history" | unchanged |
| D12 | GeoNames later | not imported; the credits requirement stands |
| D13 | no save bump | `H.VERSION` stays 6; geography stays version 2 (the birthplace may now be outside the four known places) |

Known limits: with 50+ places the share of each place in the urban population is smaller than before, so new games show smaller towns than 0.6.0 did (fictional numbers either way; see P4). "Great city" is a kind, not a claim about the real city. Phone-class timing and real devices are still not measured.
