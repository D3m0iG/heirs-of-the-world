# AI Director — how it works (Beta 0.8.1)

Branch `ai-director`. Plan and status: `docs/AI-ROADMAP.md`. Server: `server/README.md`.

## The one rule
The AI proposes; the engine decides. A provider returns event proposals as JSON. The engine checks each proposal, rolls every number itself, and applies the result through the same functions the hand-written events use. With the AI off, or never switched on, the game is Beta 0.7.1 draw for draw (`tests/ai-director.test.cjs`, part A).

## Files
| File | Runs in | What it does |
|---|---|---|
| `ai-director.js` | game and tests | State in the save, validator, the `ai.event` engine event, memory, context for providers, spending record, the request itself, the demo provider. No browser APIs. |
| `ai-reserve.js` | game and tests | 24 hand-written story patterns told in the words of five ages. Used by the demo provider and whenever a real provider cannot be used. |
| `ai-config.js` | game | `window.HOTW_AI_CONFIG = { endpoint: '' }`: the address of the game server once it exists. |
| `ai-ui.js` | browser only | The Living World AI sheet, the `server` provider (fetch), background refills. Keeps address, access code and an anonymous player id in this browser's storage, never in the save. |
| `game.js` | browser | Six small doors: a menu row, the `ai` sheet type, clicks starting with `ai-`, a call after every save, the picture and label of an AI event, `HOTWAI.attach`. |
| `server/worker.js` | Cloudflare (not deployed) | Holds the key, writes the prompt, counts costs, enforces limits, talks to Anthropic, OpenAI or Google. |

Script order in `index.html`: `… world-*.js, painterly packs, ai-director.js, ai-reserve.js, ai-config.js, ai-ui.js, game.js, pwa.js`.

## State in the save: `s.ai`
Absent until the player switches the AI on (Menu → Living World AI). Then:

```
s.ai = {
  v: 1, on: true,
  set: { freq: 'reduced|normal|high|veryhigh', story: 'historical|alternative|fictional|free', memory: true, cap: 5 },
  q: [ clean events waiting to appear, at most 12 ],
  seq: next id for events and people, last: year of the last AI event, shown: how many so far,
  mem: { facts: [ { y, g, k: 'choice'|'fact', t } ], people: [ { id, name, role, bond, met, last, gone? } ], recent: [ last 12 titles ] },
  log: [ last 30 requests: { t, y, src, ok, n, rej, in, out, usd, sim, model, why } ],
  spent: { m: '2026-12', usd, sim, calls, all }
}
```

`H.ai.ensure(s)` repairs a damaged `s.ai` and never creates one. Old saves (no `s.ai`) load unchanged. Export codes still start with `HOTW1:`.

## What a provider must return
`{"events":[ … ]}` (or a bare list). One event:

```
{
  "title": "≤ 60 chars", "text": "≤ 420 chars, second person",
  "kind": "personal|work|trade|family|disaster|politics|proposal|encounter|discovery",
  "art": "general|birth|marriage|harvest|trade|illness|war|crown|death|festival|flood",   (optional: only pictures the game has)
  "from": 1500, "to": 1560,                                                               (development years, optional)
  "needs": { "spouse": true, "child": false, "adultChild": true, "minRank": 0, "maxRank": 4, "trades": ["smith"] },   (all optional)
  "person": { "name": "…", "role": "…" }  or  { "id": 7 },                               (optional)
  "options": [ 2 to 4 of {
      "label": "≤ 48 chars",
      "cost": "small|medium|large",                                                       (optional, gold always paid)
      "effects": [ 0 to 3 of { "what": "gold|prestige|health|xp|bond|rival", "dir": "gain|loss", "size": "small|medium|large" } ],
      "text": "≤ 200 chars, what happened",
      "risk": { "chance": 0.1–0.6, "effects": [ … ], "text": "≤ 160 chars" },             (optional: happens INSTEAD of effects)
      "remember": "≤ 120 chars"                                                           (optional: a fact for later years)
  } ]
}
```

Names are written as `{name}`, `{house}`, `{spouse}`, `{place}`, `{country}`, `{rival}`, `{person}`; the engine fills them in.

## What the validator refuses (`H.ai.validate`)
- Anything that is not this shape: unknown effect, missing size or direction, amounts instead of sizes, fewer than 2 or more than 4 options, wrong types.
- Text with markup, links, unknown `{…}` names, or more than twice the allowed length (a little too long is cut at a word).
- Greed: an option worth more than 2.5 points on average (gold, prestige, skill: small 1, medium 2, large 3; health half; a risk is weighed by its chance); a large gain with no cost, no sure loss and no real risk; a risk whose bad side is not worse than its good side.
- Cruelty: an outcome that takes more than 5 points; every option costing gold (a poor family could not answer).
- Wrong time: years reversed, already past, or more than 80 years ahead; words from another age (a small list in `ANACHRONISMS`: a telephone before 1876, a serf after 1799…). A story that is merely early is kept and its first year moved forward.
- Wrong people: a person id the family never met, or someone no longer alive; a bond effect with no person.
- Repeats: a title already waiting or among the last 12 shown.
- Fields it does not know are never copied. Checking changes nothing in the save.

## Numbers belong to the engine (`TIERS` in `ai-director.js`)
| | small | medium | large |
|---|---|---|---|
| gold (before the usual price scaling `H.esc`) | 6–14 | 15–30 | 35–60 |
| prestige | 1–3 | 4–6 | 8–10 |
| health | 3–6 | 8–12 | 15–18 |
| skill XP (current trade) | 1 | 3 | 5 |
| bond with the event's person | 10 | 20 | 30 |
| rival house | one step | one step | one step |

Rolled when the event is shown and stored in `s.event.data`, so the player sees the exact numbers before choosing. Gold and prestige never go below zero; an AI event never takes health below 5.

## When an AI event appears
Each year, after the engine's own queue is built (`H.hooks.events`): if the AI is on, the last AI event is at least `gap` years back and a waiting story fits the household, one is queued with chance `p`.

| Setting | p | gap | about one every |
|---|---|---|---|
| reduced | 0.12 | 4 | 12 years |
| normal | 0.22 | 2 | 6–7 years |
| high | 0.38 | 1 | 3–4 years |
| veryhigh | 0.55 | 0 | 2 years |

A waiting story is dropped after 40 years, when its last year has passed, when its person is no longer alive, or (personal, work, family and proposal stories) when the head of the house changes. `ai.event` is registered non-enumerable in `H.EVENTS`, so the engine's own random pick never sees it.

## Asking for stories
`H.ai.request(s, { provider, n })` resolves with a short report and never rejects. It asks for up to 6 when fewer than 3 usable stories wait, validates, stores, logs. If the provider fails, answers nothing usable, is unknown, or the monthly limit is reached, three reserve stories are stored instead. One request at a time; an answer for a game that was replaced meanwhile is thrown away. In the browser `ai-ui.js` calls it after a save, at most once per game year, and waits a minute after a server failure.

Providers: `H.ai.providers.fake` (demo: built in, no network, no cost, answers the way a model would, with token counts and an estimate at `SIM_PRICE`), `H.ai.providers.server` (the Worker, added by `ai-ui.js`). A provider is `{ paid, label, request(ctx, n) → Promise<{ text | events, usage: { input, output }, usd, model }> }`.

## What is sent (`H.ai.context`)
Year and development year, age (era), country, town, world type, story setting; the head's age, sex, trade, rank, health band, wealth band, generation; whether there is a spouse and the children's ages; regime, office, war, occupation; rival houses (game-made names); trades that exist now; people the family met through the AI; the last 12 memory notes; titles to avoid. About 2,000 characters.

Never sent: the character's name, the house name, the spouse's name. Memory notes keep them as `{name}`, `{house}`, `{spouse}`; `H.ai.recall` writes them back for the player. Tested in part G.

## Memory
Written by the engine only: one `choice` note per AI event answered ("title: what was chosen", with "(it went badly)" when a risk struck), one `fact` note when the chosen option carried `remember` and went well, one at each succession. At most 40 notes, at most 24 of them choices. People: at most 16; after 45 years a person counts as no longer alive and is never offered to the AI again. The player can read it all and erase it (Menu → Living World AI → What the AI remembers).

## Money
The demo provider is free. A paid provider's cost (`usd` in its answer, computed by the server from the provider's own token counts) is added to `s.ai.spent`; when the month's total reaches the player's limit (1, 2, 5, 10, 20 or 50 dollars, default 5) no paid request is sent. This is the game's own guard; the server enforces its limits independently, and the provider's own spending limit should be set as the last line.

## Tests and checks
- `node tests/ai-director.test.cjs` — 1,911 assertions: AI off = same game (six ages, and against the engine loaded without the AI files); validator (every reserve story in every age, more than 30 kinds of bad proposal); engine-owned numbers; six 90-year campaigns with the demo provider; memory, people, succession, expiry, repair of damaged and doctored saves; spending, failure, stale answers; privacy; daily challenge.
- `node tests/ai-server.test.cjs` — 133 assertions on the Worker's code in Node (in-memory storage, stubbed `fetch`).
- `node tools/qa/ai.cjs` — 39 checks in Chrome by clicking only, including the game server path against the Worker's code on localhost (needs Playwright).
- The whole suite: `node tests/run-all.cjs`.

## Known limits (0.8.1)
- No real AI model has answered yet: no key, no spending authorised. The demo provider tells hand-written stories; real invention starts with the server.
- The anachronism list is short and only catches obvious words. In "historical" mode the prompt also asks the model to stay in its age; that is a request, not a guarantee.
- Stories are single events. Stories that continue over several events, conversations, free actions and a living world are later milestones (`docs/AI-ROADMAP.md`).
- Reserve stories repeat their patterns after roughly a dozen events for one household.
- Not checked: real phones, Safari, Firefox, screen readers. (Checked in headless Chrome: `tools/qa/ai.cjs`, `tools/qa/journey.cjs`, and `tools/qa/offline.cjs` both fresh and as an update from Beta 0.8.0.)
