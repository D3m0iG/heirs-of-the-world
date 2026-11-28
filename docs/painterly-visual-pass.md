# Painterly visual pass (Beta 0.4.2a)

Art-only migration; save key and simulation unchanged. No flat-vector or procedural scene fallback for major cards. Existing painted medieval scenes, homes, portraits and historical raster garments retained. Modern portraits use neutral painted bases until new clothing is supplied. Modern scenes, transport, homes, commercial buildings and events without art intentionally render text-only.

## Production queue
- 13 era banners, including industrial, modern, postwar, global, automation and spaceage; Earth scenes must not imply off-world colonization without game-state checks.
- Six home tiers per modern era, distinct architecture; illustrated WebP.
- Seven vehicles, historically appropriate. Commercial buildings and events by period.
- Same-identity portraits through six life stages; hand-painted garments with calibrated anchors. Keep existing identity mapping and save compatibility.
- Use the world-visual.js custom registry; scenes keyed by era, homes by era:tier (0–5), places/buildings by era:id, vehicles/events by id. Add locally hosted assets and cache policy in the same commit.
- Verify mobile portrait fit, light/dark theme, offline upgrade, save migration and no anachronistic art. No external runtime image services.
