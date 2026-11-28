# Heirs of the World — State audit, 2026-11-28

Baseline: Beta 0.4.2j, commit abe70982cbc97e7003dee42f241657ef43af75ad. Static review of main; not a new runtime test. Version 0.4.2k was not present at baseline. Aldermere remains a separate game.

## Implemented systems (code present, not necessarily runtime verified)
- Dynasty creation, ageing, family, succession, heraldry, era-dependent careers, residences, personal economy.
- 16 starting scenarios from 1000 to 2000; 2100 is a milestone, not a hard end.
- Alternate-history governments with country-specific eligibility and transitions, elections, public finance, diplomacy, research, orbital/lunar/Mars missions and colony management.
- Abstract conflicts and conquest, aggregate population, housing, employment and migration.
- Local save, export/import, installable PWA and player-confirmed updates.

## Art inventory
57 new WebP assets confirmed in the nine painterly packs: 6 era banners, 36 residences (six tiers across six eras), 7 vehicles, 8 garments. Modern commercial/industrial buildings, locality illustrations, events and space art remain to be completed. Avoid flat vector substitutes for painted illustrations; map geometry and functional UI icons are exceptions.

## Risks and open findings
- Geography uses four legacy playable slots despite a wider real locality catalogue; international player migration and deeper local simulation need expansion.
- Demographic change is not fully reflected in city visuals.
- Nine new art JS packs total approximately 5.18 MB before transfer compression; embedded data URIs and eager loading warrant profiling and later external WebP/lazy loading.
- localStorage write failure is silently swallowed; add visible error and preserve export.
- Test mobile layout, portrait alignment, offline/update behavior, save migration and long simulations.
- README is minimal, no dedicated CHANGELOG.md found and no combined CI statuses on baseline. Prior reported 483/483 checks were not rerun or independently verified here.
- Maturity estimates (editorial only): core 85%, historical progression 80%, art 75%, world depth 55%, UI 70%, optimization 50%, balance 40%, final testing 35%. No release readiness claim.

## Approved direction / proposed sequencing
- [x] 0.4.2a–j: painterly restoration, era banners, homes, vehicles, professional wardrobe.
- [x] 0.4.2k: nine painted modern investment properties integrated (founding-era art; later-era variants remain an optional expansion).
- [x] 0.4.2l: 20 painted locality illustrations, selected by four architectural families and five simulated population tiers; browser/mobile acceptance pending.
- [x] 0.4.2m: 20 event illustrations integrated into event sheets; 12 beta events and selected common IDs, with other notifications left for expansion. Runtime acceptance pending.
- [x] 0.4.2n: nine painted space illustrations and responsive mission cards; runtime acceptance pending.
- [ ] 0.4.3: consistent interface/navigation.
- [ ] 0.4.4: loading, memory, responsive and offline optimization.
- [ ] 0.5: balance and multigeneration regression testing.
- [ ] 0.6: expanded living world and international player migration.
- [ ] 0.9: release candidate.
- [ ] 1.0: release only after acceptance tests.

## Acceptance gates
No save-key/schema changes for art-only releases. Verify all new art keys resolve and render for their intended era, no missing script/cache entries, no flat vector fallback for painted cards, old saves load, PWA update works, and mobile layout remains usable. Record exact tests executed, not assumed passes.
