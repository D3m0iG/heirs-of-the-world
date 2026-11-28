# Phase 1 — V12 Geography pilot
Status: experimental branch, not deployed. The current V11 core uses four fixed settlement IDs, 19 provinces, four fictional kingdoms, hardcoded narrative and route restrictions; save key heirs-of-aldermere-v2, core save version 6, export HEIRS1. Replacing the IDs directly would affect trades, property, map, council, succession and existing saves.

## Delivered
- Separate world-geography.js with stable country and settlement IDs, coordinates (approximate, hand-curated), and versioned geography metadata. Four sample places for Portugal and four for England.
- Country and birthplace selectors on the new-game form. Portugal default, England and classic Aldermere selectable. Daily mode retains classic geography.
- Chosen birthplace determines the original gameplay slot. Each country maps onto four existing settlement slots; names are projected onto the existing tables. The current settlement and birthplace are displayed.
- Classic saves retain original IDs and names. New saves preserve geographical identity through JSON export; geography field is additive and no save-key/version change. No automatic conversion of existing fictional dynasties.
- Updated PWA cache identifier and file list.

## Limitations
This is not yet a real-world political simulation. Map topology, distances, economics, titles, provinces, diplomacy, chronicles and many fixed narrative names still use the fictional engine. Coordinates and modern regions are reference metadata only, not verified historical data. No claim of global coverage, country data imports, procedural town generation, era extension or accurate historical borders. Avoid publishing until device and browser testing has been done.

## Verification
Run node --check world-geography.js; node --check game.js; node tests/geography.test.js. Tests cover each pilot birthplace, state round trip, legacy save, daily challenge and actions. Manually check start selectors, reroll, new game, travel, save reload, export/import, family succession, daily and classic save on mobile, service-worker update. A test file is supplied; execution status must be checked separately.

## Next
Replace slot aliases with state-scoped geographical entities, data importer and a real settlement graph, then dynamic provinces and sovereignty. Preserve legacy mode and add explicit migrations only when the political engine supports them.

## Continuation — separate product: Heirs of the World
User approved retaining Heirs of Aldermere as an independent game and developing Heirs of the World separately. The connector does not expose a create-repository/fork action. Until a new empty repository exists and is authorized, all changes remain on world/phase-1-geography; do not merge PR #1 into Aldermere main or deploy it under the same service-worker scope.
- New branding in main UI, document title and PWA manifest. New localStorage key heirs-of-the-world-v1, export prefix HOTW1 and cache prefix hotw-. No changes to original main or its deployed saves.
- 32 hand-curated reference settlements (16 each); accent-insensitive search by name or region; up to 150 results visible. Expanded selections substitute the appropriate existing gameplay slot; not yet a real settlement network. Version 2 saves store four geographical identities as a snapshot; old pilot version 1 remains readable. Modern coordinates approximate.
- tools/import_geonames.py converts official PT.zip and GB.zip (England admin1 ENG) to world-imported.js, optionally with admin1/admin2 lookup files. Source: https://www.geonames.org/export/ ; CC BY 4.0, adapted. Run `python3 tools/import_geonames.py --pt PT.zip --gb GB.zip --admin1 admin1CodesASCII.txt --admin2 admin2Codes.txt`. The shipped import file remains empty; the actual dumps have not been downloaded and the importer has not been run on them. Pilot loads both countries' data together; large worldwide datasets must later be split by country. Curated names take precedence over same-name imported entries (needs refinement to avoid masking homonyms). No historical validation yet.
- Verification: JavaScript syntax checked for core, v11-art, world-catalog, world-imported, world-geography, game, sw. 72 assertions passed using the fetched engine in an isolated JS runtime with placeholder art data: all 32 origins, round trips/actions, two country counts, search, classic save and daily mode. No browser, device, service-worker or real dataset test performed. Node regression file updated; not executed in Node here.
- Separate project transfer: create empty heirs-of-the-world repository, authorize connector, copy this branch including assets, set up independent Pages URL, verify PWA scope, and test before deployment. Keep original Aldermere main untouched.
