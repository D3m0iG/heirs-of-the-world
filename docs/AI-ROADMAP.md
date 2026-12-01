# AI line roadmap — Heirs of the World AI (branch `ai-director`)

Single source of truth for the AI version. Update the status table at the end of every block. Owner decisions (2026-12-01): separate line continuing from Beta 0.7.1 (0.4.2n and 0.7.1 are never edited); lives on branch `ai-director`; Cloudflare for the AI proxy; this line may use paid services (the 0.7.1 line stays free). Nothing below a finished block starts without the owner's word.

## Principles
1. The engine has the last word. The AI proposes content as structured data; a validator checks it; the engine applies it. The AI never edits saves directly, never runs code, never receives the API key in the browser.
2. With the AI switched off, the game must behave exactly like Beta 0.7.1 (same seeded history, same tests). The AI is an optional layer on a paid line, with reserve content for offline play.
3. Everything the AI invents is stored inside the save, so seeded history, import/export and replays stay coherent. A save never depends on a live AI call to load.
4. The AI narrates, colours and proposes. It does not decide regimes, wars, borders or the economy: the existing simulation (27 political states, seeded history, recorded-identity tests) keeps deciding those.
5. Historical mode gets a fixed list of facts from the game as reference, so the AI cannot invent contradicting history. Game text is English; the AI answers in English.
6. Permanent Heirs rules still apply: no rebuild from scratch, keep saves and features, keep the painted art style, optimise for phones, tablets and computers, game continues after 2100, never present unrun tests as passed, keep docs and changelog updated.
7. Spending needs the owner's explicit authorisation, with a monthly cap enforced on the server.

## Milestones (owner's ChatGPT plan, adjusted by Claude — adjustments marked ★)
Engine line numbers (Beta 0.8.x) carry the infrastructure; "Heirs AI x.0" are the player-visible milestones.

### Stage 0 — Infrastructure (Beta 0.8.x)
- 0.8.0 (done): isolation. Own save key `heirs-of-the-world-ai-v1`, cache `hotw-ai-`, install identity. (INF-02, part of INF-10)
- 0.8.1 (done) ★ AI Director core with a fake provider, zero cost: request/response format and schemas, response validator, limits, event queue, reserve content, storage inside the save, AI on/off settings menu, request and cost log (with fake numbers), offline behaviour, tests including "AI off = identical to 0.7.1" and old-save compatibility. Hooks into the existing `H.hooks.events`. (INF-01, 03, 05, 06, 07 local, 08, 09, 10) ★ Memory-lite (structured facts: relations, promises, decisions) starts here, not in 4.0.
- 0.8.2 (live, real model connected 2026-12-01): Cloudflare Workers proxy (key hidden, per-player limits, monthly cap, provider switch; shared answer cache deferred, see decisions below). First real model tests with the authorised budget. Provider choice after these tests. (INF-04, INF-07 server)

### Heirs AI 1.0 — Living Events (budget about 5 USD)
Unseen events generated in batches and stored until their conditions are met: personal, professional, commercial, family, disasters, political, proposals, chance meetings, rare discoveries (AI1-01 to AI1-12). Each event carries requirements, probability, time validity, options and permitted consequences. An event made for 1250 cannot appear in 1900 without re-validation. Gates: works offline; invents unseen events; respects the era; rewards do not unbalance the economy; no contradiction with the player's state; old saves keep working.

**Status 2026-12-01 (Beta 0.9.0, built with Haiku 5.5):** done. Stories are generated in batches of six, stored in the save and shown when their conditions fit; a story can now carry on over up to three events (open story notes, `threads` and `continues`); every event is checked by the validator when it arrives and again when it would be shown. Gates, with how each was checked: *works offline* — demo provider and reserve stories, tested (1,944 + 138 assertions); *invents unseen events* — real model, 45-year campaign, 14 events, none from reserve; *respects the era* — validator word list plus years window, real requests in 8 ages (1000 to 2000), none refused for its age, titles read and plausible (a word list is a heuristic: not a historian's review); *rewards do not unbalance the economy* — the engine rolls every number from tables and the validator refuses greedy options (about 1 story in 10 is still refused by it); *no contradiction with the player's state* — conditions (`needs`), people and open stories are checked every time; *old saves keep working* — saves from 0.8.x load, tested. Not verified: phones, Safari, Firefox, a real player's long game, other models.

### Heirs AI 2.0 — Living Characters (5 to 10 USD)
Personality, ambitions, free dialogue, political and commercial negotiation, dynamic family relations, rivalries, promises, secrets, new characters, individual memory, limited knowledge per character (AI2-01 to AI2-13). The AI may not retroactively invent facts that change the real game state. Gates: characters remember; own personality; negotiations respect money, status and resources; promises are stored; dead characters do not reappear alive; dialogue respects era limits.

**Status 2026-12-01 (Beta 0.10.0, built with Opus 5.5, played with Haiku 5.5):** done in a first form. Gates, with how each was checked: *characters remember* — engine-written notes per person, sent back to the model; real conversation recalled the sailor's earlier voyage; *own personality* — traits and wishes from the model (real campaign: an "ambitious, reckless" sailor and a "cunning" bookseller, both spoke in character); *negotiations respect money, status and resources* — engine numbers, unaffordable options switched off, a conversation uses an action, rank and grudge rules, a bargain must give something (tested); *promises are stored* — kept, broken and void, with trust and chronicle (tested; a real promise from the model was stored and broken when nobody came back to it); *dead characters do not reappear* — refused as speaker, person and tie (tested); *dialogue respects era limits* — the same word list and years window (tested). Real cost: about 0.001 USD per conversation. Not done in this block: free typed dialogue (moved to 3.0, with protection against manipulation); the family's own members as AI characters (their names stay private); political negotiation with the engine's states (the conversation stays at the household's level). Not verified: phones (owner to try), Safari, Firefox.

### Heirs AI 3.0 — Free Will (10 to 15 USD), in three steps ★
- 3a: permanent "What do you want to do?" with categories mapped to systems the engine already has (found a company, a city, a university, an expedition, run for office, negotiate an alliance).
- 3b: universal activity system (objective, requirements, investment, duration, stages, risks, entities, results, continuity); dynamic professions, organisations, businesses; multi-stage projects.
- 3c: fully free text, protection against manipulation, adapting incompatible actions to the era, handling unsupported actions.
Gates: the player can propose actions that are not in the menus; the AI cannot grant money or titles arbitrarily; activities need adequate resources and time; projects survive save and load; incompatible actions are explained or adapted; manipulation attempts are rejected.

### Heirs AI 4.0 — Living World (10 to 20 USD) ★ narrator, not ruler
Long-term memory, stories made of linked events, autonomous dynasties and companies, economic evolution, international diplomacy and crises, technology by era, alternative history, memory across generations, automatic biographies, a chronicle of the world, optimisation for multi-century games (AI4-01 to AI4-18). The AI colours and proposes; the simulation still decides regimes, wars and borders. Story modes: Historical, Alternative history, Fictional, Free (all inside the rules). Gates: the world evolves without the player; coherence over centuries; consistent family relations; no contradictory history; technology respects eras; save size stays controlled; performance does not degrade; stories continue across generations; API use respects the budget.

### Later — reuse
The communication, memory and generation parts are built as a reusable "Living World AI Engine" (event generator, character engine, action interpreter, memory engine, world director, rules validator, cost manager, provider gateway) for Life Unscripted and a possible AI Dungeon RPG. Each game keeps its own validation, economy and rules.

## Budget (API tests only; not hosting, development, taxes or public use)
Infrastructure 0; 1.0 about 5; 2.0 5 to 10; 3.0 10 to 15; 4.0 10 to 20; total 30 to 50 USD. Start with the first 5 USD only with the owner's authorisation. Monthly cap on the server from the first real call.

## Settings menu (in the game)
AI on/off, event frequency (reduced, normal, high, very high), story type (historical, alternative, fictional, free), smart conversations, free actions, persistent memory, monthly AI spending limit. Built in 0.8.1 with the fake provider; options become real as each milestone arrives.

## Open decisions (owner)
- Model: decided 2026-12-01, stay with Haiku 5.5 (Sonnet 5.5 costs about 30 times more and is slow; revisit for key moments later). Spending budget and monthly cap (20 USD for now).
- Whether AI is on by default in the AI line.
- Merge of this line into `main`: never without the owner's word.

## Decisions taken while building 0.8.1 (Claude, open to the owner's veto)
- The prompt lives on the server, not in the game: the game sends only the game state, so the server address cannot be used as a free general-purpose AI.
- The names the player typed (character, house) and the spouse's name are never sent to a provider; stories carry blanks that the game fills in.
- The AI picks sizes (small, medium, large); the engine rolls every number from fixed tables. See `docs/AI-DIRECTOR.md`.
- No shared cache of AI answers between players in this phase: stories depend on each family's memory and people, and one request already yields about six events (years of play). Revisit in the hardening phase.
- Spending counters on the server use Cloudflare KV for now (simple to set up, exact for a single tester); a strictly consistent counter is a hardening task.
- AI is off by default; the player switches it on per dynasty. (Open decision below.)

## What the next block needs from the owner
1. (Done 2026-12-01) Cloudflare: Pages project `heirs-of-the-world-ai` (production branch `ai-director`, no build step) and Worker `heirs-ai` from `server/` (root directory `server`, production branch `ai-director`, `PROVIDER=mock`, KV `heirs-ai-kv`, access code stored as the secret `ACCESS_CODES`).
2. (Done 2026-12-01) Anthropic key created by the owner (Max plan credit), cap 20 USD; Haiku 5.5 connected. Still needed: the model decision above.
3. After the first real answers: Heirs AI 1.0 work proper (stories that continue over several events, more kinds of event, prompt tuning against the acceptance gates).

## Status
| Block | State |
|---|---|
| 0.8.0 isolation | done, pushed (commit e5af5e1) |
| 0.8.1 AI Director core, demo provider, settings menu, memory (first form), tests | done 2026-12-01, pushed to `ai-director` |
| 0.8.2 Cloudflare proxy and real model | Worker live (`https://heirs-ai.luis-baf0z.workers.dev`) with a real model: Haiku 5.5, key stored by the owner as the Cloudflare secret `ANTHROPIC_API_KEY`, monthly cap 20 USD. Tested end to end from the live game. Model comparison on 2026-12-01, same request each time (six stories): **Haiku 5.5** about 0.0017 USD per request, about 3 s per story batch (3 requests in parallel took 17 s), 14 of 18 stories passed the game's validator on a hand-made test context (the 4 refusals were trades missing from that context); repeated with the game's own context (`Heirs.ai.context`, real trades): **18 of 18 passed**, 8 of 18 stories use a person of the family, 2.7 options per story, 0.0055 USD for 3 requests. The Sonnet figures below were taken on the hand-made context only, so they are not strictly comparable; **Sonnet 5.5** about 0.055 USD per request (30 times Haiku), over 30 s per request, 15 of 18 passed (refusals: balance rules), uses the people of the family and gives three options per story. Sonnet needs the new `PROVIDER_TIMEOUT_MS` (90000) and a longer wait in the game (25 s now). Money used so far in tests: about 0.2 USD of the Max plan's 100 USD monthly API credit |
| Heirs AI 1.0 Living Events (Beta 0.9.0) | Built and live on the Cloudflare preview with Haiku 5.5. Stories that continue (up to 3 chapters), fix for a stalled queue (found by a real 45-year campaign), longer waits for slow answers (server 40 s, game 45 s), prompt tuned for notes and continuation. Real checks: 45-year campaign (14 events, 4 chapters, 0 refused of 17, about 0.01 USD) and 8 ages (43 of 47 accepted). Tests: `ai-director` 1,944 assertions, `ai-server` 138. Full test battery not run (needs the owner's word). Owner decision 2026-12-01: stay with Haiku 5.5 |
| Heirs AI 2.0 Living Characters (Beta 0.10.0) | Built and live with Haiku 5.5: characters with traits, wishes, secrets, rank, ties and their own memories; promises kept and broken; conversations from the People sheet (5 topics, one action each). Real checks: 30-year campaign (2 characters with natures, 1 promise, 21 of 24 stories accepted, about 0.013 USD) and 5 real conversations (4 from the model, 1 refused by the rules and told by the demo, about 0.001 USD each); the whole path clicked in the live game. Tests: `ai-director` 1,990, `ai-server` 161. Full test battery not run |
| Cloudflare Pages preview of this branch | live at `https://heirs-of-the-world-ai.pages.dev`; every push to `ai-director` redeploys the game and the Worker. Hosting note: Pages redirects `/index.html`, fixed in `sw.js`; `/reset-site.txt` clears site data if a copy ever gets stuck |
| Heirs AI 1.0 Living Events | not started (single AI events already work end to end with reserve stories) |
| Heirs AI 2.0 Living Characters | not started |
| Heirs AI 3.0 Free Will (3a, 3b, 3c) | not started |
| Heirs AI 4.0 Living World | not started |
