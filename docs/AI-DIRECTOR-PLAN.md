# AI Director — plan (branch `ai-director`, Beta 0.8.x)

Status: phase 1 (isolation) done. Each later phase starts only when the owner says so.

## Principles
- A separate line continuing from Beta 0.7.1. `main` (0.7.1) and the older versions are never edited from this branch.
- The engine keeps the last word. The AI only proposes content as structured data; a validator checks limits; the engine applies it.
- Everything the AI invents is stored inside the save, so seeded history and replays stay coherent.
- The game must stay playable without the AI (reserve content), but this line may use paid services.
- Game text in English; the AI answers in English. Never present unrun tests as passed.

## Phases
1. Isolation (done): own save key, cache, manifest, version. No gameplay change.
2. `ai-director.js` with a fake provider: request format, schemas, validator, event queue, reserve content, storage in the save. Cost zero. Uses the existing hook `H.hooks.events`.
3. Cloudflare Workers proxy: hides the key, per-player limits, cache, spending cap. First real model tests with the budget the owner authorises (5 to 10 USD proposed).
4. Unseen events in batches + memory of decisions and relations (structured facts + summaries).
5. Free actions ("what do you want to do?") and free diplomacy with rulers.
6. Characters, conspiracies, family stories.
7. Personalised missions and alternative history.
8. Hardening: cost, safety, balance, new tests, docs.

## Open decisions (owner)
- AI provider and model (after phase 3 tests).
- Spending budget and monthly cap.
- Where the Cloudflare Pages preview of this branch lives (needs the owner's Cloudflare account).
