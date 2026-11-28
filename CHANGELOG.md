# Changelog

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
