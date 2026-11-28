# Changelog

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
