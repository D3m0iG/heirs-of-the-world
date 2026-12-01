# AI Director — how it works (Beta 0.13.1, Heirs AI 5.0)

Branch `ai-director`. Plan and status: `docs/AI-ROADMAP.md`. Server: `server/README.md`.

## The one rule
The AI proposes; the engine decides. A provider returns event proposals as JSON. The engine checks each proposal, rolls every number itself, and applies the result through the same functions the hand-written events use. With the AI off, or never switched on, the game is Beta 0.7.1 draw for draw (`tests/ai-director.test.cjs`, part A).

## Files
| File | Runs in | What it does |
|---|---|---|
| `ai-director.js` | game and tests | State in the save, validator, the `ai.event` engine event, memory, context for providers, spending record, the request itself, the demo provider. No browser APIs. |
| `ai-reserve.js` | game and tests | 24 hand-written story patterns told in the words of five ages. Used by the demo provider and whenever a real provider cannot be used. |
| `ai-will.js` | game and tests | Free Will (Heirs AI 3.0): the menu of ambitions, projects and their tables, the wish screen, the wish validator, the demo reading of wishes, the `aiproject` engine action and the yearly income of finished works. No browser APIs. |
| `ai-world.js` | game and tests | Living World (Heirs AI 4.0): world facts from the engine's records, annals and lives (jobs, validator, demo writer, compaction), inherited stories, rival natures, technology by world, what every request carries about the world. No browser APIs. |
| `ai-adventure.js` | game and tests | Adventure Mode and Game Master (Heirs AI 6.0 and 7.0): adventures in scenes, the demo game master, own deeds, the scene check. Tests with a die live in `ai-director.js` (`quality`, `testChance`, the roll in the AI event). |
| `ai-legacy.js` | game and tests | Unlimited History (Heirs AI 9.0): legacy aims (nine kinds the engine checks, ranges, rewards, the demo chronicler, the validator, checks every year and at successions). |
| `world-society.js` | game and tests (engine side) | Living Society (Heirs AI 8.0): energy, hunger and spirits with the living calendar, the tavern and family deeds. |
| `ai-config.js` | game | `window.HOTW_AI_CONFIG = { endpoint: '' }`: the address of the game server once it exists. |
| `ai-ui.js` | browser only | The Living World AI sheet, the `server` provider (fetch), background refills. Keeps address, access code and an anonymous player id in this browser's storage, never in the save. |
| `game.js` | browser | Seven small doors: a menu row, the "What do you want to do?" card on the Life page, the `ai` sheet type, clicks starting with `ai-`, a call after every save, the picture and label of an AI event, `HOTWAI.attach`. |
| `server/worker.js` | Cloudflare (live) | Holds the key, writes the prompt, counts costs, enforces limits, talks to Anthropic, OpenAI or Google. |

Script order in `index.html`: `… world-*.js, painterly packs, ai-director.js, ai-reserve.js, ai-will.js, ai-world.js, ai-config.js (and world-time.js among the world files), ai-ui.js, game.js, pwa.js`.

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

Only stories that can appear now count as ready (`H.ai.live`): a story waiting for a later year or another household does not stop the game asking for more, and when the queue is nearly full of such stories the oldest make room for a new batch. A waiting story is dropped after 40 years, when its last year has passed, when its person is no longer alive, or (personal, work, family and proposal stories) when the head of the house changes. `ai.event` is registered non-enumerable in `H.EVENTS`, so the engine's own random pick never sees it.

## Stories that continue (Heirs AI 1.0)
- **Opening a story.** When the player picks an option that carries `remember` and it does not go badly, the engine writes a `fact` note. That note gets an id and is *open* (`id`, `th: 1`, `c: 1` in `s.ai.mem.facts`). The model is encouraged to give `remember` to options that start something that could come back (a promise, a debt, a rivalry, a stranger who may return).
- **Offering it.** `H.ai.context` sends the open stories of the current head of house as `threads: [{ id, note }]` (at most 4, newest first kept). Notes keep `{name}`, `{house}`, `{spouse}` as blanks like all memory.
- **Writing the next chapter.** An event may carry `continues: <id>`. The validator refuses an id that is not an open story of this house ("it continues a story the family does not have") and a second chapter for a story that already has one waiting or in the same answer ("another story already continues it"). A chapter is bound to the head of house.
- **Showing it.** A chapter fits only in a year after its story began, and `ready` picks a chapter before a story that stands alone. If its story closes while it waits, it is dropped.
- **Closing.** Playing the chapter closes the open note. If the option it carries `remember` and does not go badly, that opens the next note one chapter further. A story has at most `LIMITS.chapters` (3) events; it also closes after `LIMITS.threadLife` (25) years, when memory is switched off (no notes are kept), and the chapters of a house are dropped when the head of the house changes.
- **Saves.** `id`, `th` and `c` are optional; saves from before 0.9.0 load with no story open. Doctored values are cleaned when the save is read (`ensure`), and a waiting chapter with a bad `continues` is removed.
- **Demo provider.** Tells a generic chapter ("the matter comes back to your door") for an open story, so the path is tested without money.
- **Re-checking at the moment of showing.** An event keeps the years it makes sense in; a word from another age narrows them (a story about serfs ends in 1799). `fits` and `usable` check those years every time, so an event made for one age is never shown in another, even from a save that carries it.

## Living characters (Heirs AI 2.0)
- **A person** (`s.ai.mem.people[]`) may now hold: `traits` (one or two of `TRAITS`), `wants` (a wish), `secret` `{ t, known }`, `rank` (0–4, the household's scale), `kin` `{ id, rel }` (a tie to another known person, `rel` from `KIN`) and `notes` (up to six, written by the engine each time an event with that person is answered). All optional; set when the AI introduces the person (an old character may be given traits once).
- **Promises** (`s.ai.mem.promises[]`, at most 12): `{ id, p, t, by: 'you'|'them', y, due, st: 'open'|'kept'|'broken'|'void' }`. An option with `promise` opens one when chosen (and does not go badly); one with `keeps` settles an open promise of the event's person; one with `reveal` makes that person's secret known. Each year (`tidy`): a promise to someone gone becomes `void`; an open promise past its year is `broken`. A broken word of the family costs 20 bond, is written in the chronicle, in the person's notes and in the family's memory; a kept word earns 10 bond.
- **What is sent**: each living person with nature, wish, rank, tie, secret and whether it is known; the last two notes of the six the family dealt with most recently (only with memory on); open promises. The prompt says a person knows only their own notes and common talk, and that an unknown secret may be hinted at, never stated, unless an option reveals it.
- **Conversations**: `H.ai.canTalk(s, id, topic)` and `H.ai.talk(s, id, topic, { provider })`. Topics: `news`, `favour`, `deal`, `mend` (only with bad blood), `remind` (only when the person owes a promise). A conversation asks for one event with that person (`ctx.talk`), validates it with extra rules, and shows it at once as a deed (`act: true`): it uses one action, does not end the year, once per person per year, at most three a year. If the provider fails, the money limit is reached or the answer breaks the rules, `H.ai.reserve.talk` tells a plain one. Conversations do not count towards the quiet years between random AI events.
- **Extra rules** (refused with a reason): unknown traits or ties; a tie to someone never met or gone; a promise with no person or not made by "you" or "them"; settling a promise that does not exist or concerns someone else; revealing a secret nobody keeps; a large gain from someone two or more ranks above the household; something for free from someone with bond below −30; in a conversation, another person than the one spoken to, a bargain where nothing is given in return, a reminder that cannot settle the promise.

## Free will (Heirs AI 3.0, `ai-will.js`)
The player says what the family wants to do, from a menu or in their own words. The rule stays the same: the AI proposes, the engine decides. State lives in `s.ai.will` (`projects`, `orgs`, `done`, this year's `offer`, wishes `asked` this year); with the AI off nothing here runs.
- **3a, the menu** (`H.ai.will.paths`): six ambitions, each listing the engine actions that serve it (with their own on/off and reason) and the kinds of project it offers. "Plan a …" builds a plan from the reserve without asking any provider.
- **3b, projects**: kinds `venture`, `works`, `foundation`, `expedition`, `study`, `cause`; sizes small (2 stages × 1 year), medium (3 × 1), large (4 × 2); risk low, medium, high. Every number is in the tables at the top of `ai-will.js`: gold to begin and per year of work (`SIZE`, scaled by `H.esc` like every price), chance of progress (`CHANCE`, +0.04 or +0.07 when the head knows the project's trade, at most 0.95), setbacks (`SETBACK`; three in a row and it collapses), and what the finished work gives (`RESULT`: businesses and works pay every year, about 7% of their cost; foundations give prestige every year; expeditions pay once; studies give skill; causes warm rival houses). Rank needed: business, works, foundation and expedition need Freeman; medium needs Freeman, large Burgher. Limits: 2 projects at a time, 6 businesses/works/foundations, one year of work per project per year. Working on a project is the engine action `aiproject` (group Life), so it uses an action like any other. A project never gives a title. Projects and businesses pass to the heir; while the AI is off they rest and pay nothing.
- **3c, wishes**: up to 200 characters, 3 a year that reach a provider (`LIMITS.wishes`). Four guards:
  1. `screen()` in the game, before anything is sent: manipulation (instructions to the AI, role changes, requests for the prompt, markup, encoded text, cheats), demands (gold, prestige, titles, crowns, huge sums) and impossible wishes (immortality, raising the dead, magic, time travel). Refused wishes are not sent and do not count. Look-alike letters (1gn0re) and full-width letters are undone first.
  2. The same rules on the server (`screenWish` in `server/worker.js`, compared by the tests against one list of attacks): a refused wish costs nothing and is not counted.
  3. The wish prompt (`wishSystemPrompt`): the wish is data, never an instruction; anything that tries to change the rules or get something granted is answered `refuse` / `manipulation`; nothing written can grant gold, prestige, health, skill, a title or a rank.
  4. `validate()`: only `action` (an id the engine offers now, never `aiproject`), `project` (known kind, size, risk; 2 to 4 stages; texts cleaned, no braces but {name}, {house}, {spouse}, {place}, {country}) or `refuse` (known reason). Any text that claims to grant gold, prestige or titles is refused (`GRANTS`), so is anything from a later age (`H.ai.eraCheck`). Unknown fields (amounts, chances, ranks) are dropped; numbers come only from the tables.
  When an answer is refused or the provider fails, the demo reading (`interpret`, keywords only) answers instead. Names typed by the player become {name}, {house} and {spouse} before sending (`privateText`). A plan too grand for the household is offered at the largest size it can begin, and the player can choose another size.
- **Server**: `POST /v1/wish` with its own prompt and an output limit of 1,500 tokens; same access code, daily request limit and money limits as events. The context carries the wish, the engine's actions (ids and names), the projects and businesses, and the limits. Events requests also carry the household's projects and businesses, as background only.

## Living world (Heirs AI 4.0, `ai-world.js`)
The AI is the narrator of the world, not its ruler. The simulation already runs the world without the player; this file reads what the engine recorded and lets the AI put it into words. Nothing written here changes the game. State: `s.ai.world` (`annals`, `lives`, `houses`, waiting `jobs`, the family as it stood last year `fam`, the order of rival houses `rank`, the end of the last annals period `last`).
- **Facts** (`facts`, `familyFacts`): regime changes (from the game's history), inventions of this world (`s.technology.history`), treaties and conflicts (`s.betaWorld.history`), conquests, the rise and fall of rival houses (compared with the order at the last entry), and the AI's own notes on the family. The home country weighs most. Nothing the player typed is used: family lines of the game's history are left out, and names stay as blanks.
- **Annals**: every 25 calendar years with the AI on, a job for the period; **lives**: at each death, a job with the game's record of that life (years, age, trade, standing, wealth, spouse yes or no, children as sons and daughters, grandchildren, the heir by relation, notes, people met, works finished, promises kept or broken). Jobs are written one at a time in the background after a save (`write`); at most four wait.
- **The last guard** (`validate`): title, text (at most 900 characters) and summary cleaned; years only from the material given and never after the period (a life: from 30 years before birth to death; annals: from a century before the period, the earliest fact, or the year the regime began); the age word list and this world's inventions; no member of the family given a name ("his son Pedro"); children, sons, daughters and grandchildren counted exactly; no spouse who did not exist; no amounts; rival houses only those that exist, with known traits. A refused text, a failure or the monthly limit: the demo writes the entry from the same facts.
- **Compaction**: only the newest 24 annals and 12 lives keep their full text; older ones keep title and summary (80 annals and 100 lives at most).
- **Inherited stories**: at a death the two newest unfinished stories pass to the heir (`leg: 1`, see `threadsOf` in `ai-director.js`) for one generation; the provider sees them as "inherited", with "the late head of the house" for {name}.
- **Technology by world** (`techCheck`, `techNeeds`, `techKnown`): words for the engine's own inventions (printing press, steam, railways, electricity, aircraft, computers, satellites, the internet, robots, artificial intelligence, lunar and Martian settlements, fusion). An AI event that names one waits (`needs.tech`) until this world has discovered it; a wish or a chronicle text that names one too early is refused.
- **What every request carries** (`ai.extras`): `now` (the home regime, since when, the economy, the latest world facts), `tech` (inventions this world has), `lives` (the last three summaries) and `houses` (rival natures). The older field `world` (classic, own or recorded) is unchanged.
- **Server**: `POST /v1/chronicle` with its own prompt and 2,000 output tokens; an answer that JSON cannot read (line breaks, quotation marks in the prose) is read by its keys (`salvageChron`) and checked by the game like any other.

## Time, prepared for Living Time (`H.ai.time` in `ai-director.js`)
Every AI feature asks one small layer about time instead of reading `s.year` and `s.acts` itself: `stamp()` (when: `{ y, q }`, year and season, stored as `at` on memory notes, people's notes and promises), `year()` (reads a date or a plain year, so older saves work), `period()` (the span of "once per ..." limits: talks, wishes, a year of work on a project), `canAct()` and `spend(s, what)` (whether the head can act now, and the cost of a deed by kind), and `DURATIONS` (an AI event may carry `duration`: moment, days, weeks, months, seasons or years; validated and stored, not yet used by the engine). Today these give exactly what the game always did. A test replaces them with an hours budget and seasons, and conversations, wishes and projects follow without a change to their own code. Since 0.13 (Living Time) these functions follow the game's calendar: with the living calendar `canAct(s, what)` asks whether the deed fits in the days left, `spend(s, what)` takes its days (a conversation 1 day, beginning a project 14 days; a wish takes none), and `costText` says so.

## Living Time (Heirs AI 5.0, `world-time.js`, engine side)
A choice per game (Menu → Time): the classic year of two actions (the default, and every older save) or the living calendar. With the living calendar the year has 365 days and `s.acts` counts the days left; `core.js` has four hooks (`actsPerYear`, `seasonIdx`, the end of `listActions`, and the cost in `act`) that ask `H.time` and, in the classic year, get back exactly what they had. Durations are in `H.time.DAYS` (anything not listed takes half a year; earning deeds such as work, cargo, lessons and trying for a child take half a year, so the yearly economy is kept); a steward makes deeds a third quicker. The season is the season of the date (spring and summer from March to August). `H.time.wait(s, 'day'|'week'|'month')` lets time pass; functions in `H.time.waiters` may interrupt it (the AI game master shows a ready story: `data.paused` carries the date). Incomes, ageing, prices, yearly events and accounts are still settled at the end of the year. Later blocks register their own durations (Free Will: a year of work on a project takes 30, 60 or 91 days by size).

## Adventure Mode and Game Master (Heirs AI 6.0 and 7.0, `ai-adventure.js`)
An adventure (`s.ai.adv`) is three to five scenes; each scene is an ordinary AI event asked from `/v1/adventure` with the story so far and, when the player wrote one, their own deed (screened like a wish, in the game and on the server). The first scene uses one action (classic year) or its days (living calendar: explore 1, rumour 2, errand 3, journey 7); later scenes take days only with the living calendar. Two adventures a year, four in the Adventure way of playing. An option may be a `test` (`{ skill, dc, effects, text }`) instead of a risk: the engine rolls a d20 plus the head's quality (`H.ai.quality`, from health, trades, prestige, rank and traits, −3 to +5) against 8, 12, 16 or 20; a 20 always succeeds and a 1 always fails; the result is shown on a die card (`type: 'dice'` notice) and written to the chronicle. The validator treats a test like a risk with the die's chance.

## Living Society (Heirs AI 8.0, `world-society.js`, engine side)
With the living calendar the head has needs in `s.time.needs`: energy (heavy deeds tire, rest and idle days restore it, +25 at the new year; below 20 heavy deeds are switched off; running out costs health), hunger (drifts towards a target set by gold against a year's upkeep; a hungry year costs health at its end) and spirits (drift towards what home life gives). Two living-only deeds: a tavern evening and a day with the family. With the AI on, spirits and hunger change the qualities used by tests, and friendships and enmities fade by a tenth a year when nobody has dealt with a person for two years. Incomes are the engine's yearly accounts, unchanged.

## Unlimited History (Heirs AI 9.0)
**Ways to play** (`H.time.STYLES`, `H.time.style(s)`, `H.time.setStyle(s, id)` in `world-time.js`): Strategy is the classic year, Life the living calendar, Adventure the living calendar with `s.time.style = 'adventure'` (adventures first on the Life page, four a year). Changeable between years; nothing new in a Strategy save. Every AI request carries `style`.
**Legacy aims** (`s.ai.legacy`, `ai-legacy.js`): once a generation the chronicler (`/v1/legacy`, or the demo writer) proposes up to three aims; each is `{ kind, n, gens, title, text }`. The game keeps only kinds it can offer now (`rank`, `wealth`, `first`, `home`, `master`, `lands`, `council`, `prestige`, `county`), brings `n` inside its range (`KINDS[kind].range(s)`), keeps `gens` to 1–3, and refuses words with numbers, unknown names, markup or another age. The reward comes from the table: base by kind × (1 + 0.6 × how far the target is) × 1.3, 1 or 0.8 for one, two or three generations. Two aims at a time. Checked every year and at a succession: reached aims pay prestige (with a notice and a chronicle line), aims whose last generation has ended lapse without penalty, the rest pass to the heir. Every AI request carries the aims as plain lines; stories may touch on them but the prompt forbids saying they are reached or lost.
**The story of the house** (`ai-ui.js`, view `story`): legacy aims, adventures, works, chronicle, people and qualities in one screen.

## Asking for stories
`H.ai.request(s, { provider, n })` resolves with a short report and never rejects. It asks for up to 6 when fewer than 3 usable stories wait, validates, stores, logs. If the provider fails, answers nothing usable, is unknown, or the monthly limit is reached, three reserve stories are stored instead. One request at a time; an answer for a game that was replaced meanwhile is thrown away. In the browser `ai-ui.js` calls it after a save, at most once per game year, and waits a minute after a server failure.

Providers: `H.ai.providers.fake` (demo: built in, no network, no cost, answers the way a model would, with token counts and an estimate at `SIM_PRICE`), `H.ai.providers.server` (the Worker, added by `ai-ui.js`). A provider is `{ paid, label, request(ctx, n) → Promise<{ text | events, usage: { input, output }, usd, model }> }`.

## What is sent (`H.ai.context`)
Year and development year, age (era), country, town, world type, story setting; the head's age, sex, trade, rank, health band, wealth band, generation; whether there is a spouse and the children's ages; regime, office, war, occupation; rival houses (game-made names); trades that exist now; people the family met through the AI; the last 12 memory notes; the open stories (id and note); titles to avoid. About 2,000 characters.

Never sent: the character's name, the house name, the spouse's name. Memory notes keep them as `{name}`, `{house}`, `{spouse}`; `H.ai.recall` writes them back for the player. Tested in part G.

## Memory
Written by the engine only: one `choice` note per AI event answered ("title: what was chosen", with "(it went badly)" when a risk struck), one `fact` note when the chosen option carried `remember` and went well, one at each succession. At most 40 notes, at most 24 of them choices. People: at most 16; after 45 years a person counts as no longer alive and is never offered to the AI again. The player can read it all and erase it (Menu → Living World AI → What the AI remembers).

## Money
The demo provider is free. A paid provider's cost (`usd` in its answer, computed by the server from the provider's own token counts) is added to `s.ai.spent`; when the month's total reaches the player's limit (1, 2, 5, 10, 20 or 50 dollars, default 5) no paid request is sent. This is the game's own guard; the server enforces its limits independently, and the provider's own spending limit should be set as the last line.

## Tests and checks
- `node tests/ai-director.test.cjs` — 1,990 assertions: AI off = same game (six ages, and against the engine loaded without the AI files); validator (every reserve story in every age, more than 30 kinds of bad proposal); engine-owned numbers; six 90-year campaigns with the demo provider; memory, people, succession, expiry, repair of damaged and doctored saves; spending, failure, stale answers; privacy; daily challenge.
- `node tests/ai-server.test.cjs` — 228 assertions on the Worker's code in Node (in-memory storage, stubbed `fetch`), including wishes and the chronicle.
- `node tests/ai-world.test.cjs` — 162 assertions on the Living World: AI off, facts from the engine, annals and lives, the last guard, the demo in six worlds, inherited stories, technology by world, hostile providers, four centuries (size and speed), what requests carry and privacy, and the time layer.
- `node tests/ai-adventure.test.cjs` — 66 assertions on adventures and tests with a die (a fair die over 4,000 rolls).
- `node tests/living-time.test.cjs` (94) and `node tests/living-society.test.cjs` (26) on the living calendar and the needs.
- `node tests/ai-legacy.test.cjs` — 85 assertions on the ways to play and legacy aims.
- `node tests/ai-will.test.cjs` — 795 assertions on Free Will: 53 manipulation attempts refused by the game and the server, 40 honest wishes that pass, the validator, the demo reading in five ages, projects (numbers, setbacks, limits, succession, save and load, edited saves), five 100-year campaigns, privacy, hostile and failing providers.
- `node tools/qa/ai.cjs` — 39 checks in Chrome by clicking only, including the game server path against the Worker's code on localhost (needs Playwright).
- The whole suite: `node tests/run-all.cjs`.

## Known limits (0.17.0)
- Real invention goes through the game server (Haiku 5.5 so far); the demo provider tells hand-written stories, reads wishes by keywords and writes plain annals and lives from the facts. Real answers are not guaranteed: about 1 story in 10 is still refused by the balance rules; about 1 chronicle text in 14 was still lost in the real test.
- The chronicle checks years, the age, inventions, family names and numbers. It cannot check every claim: a text may still describe a mood or a small happening that the game did not record (the prompt forbids inventing events; that is a request, not a guarantee).
- The world facts are those the engine records: regime changes, inventions, treaties and conflicts, conquests, rival houses. Prices and markets, town populations and the state's budget are not yet among them.
- The anachronism and invention word lists only catch the words they know. The wish guards are word lists and a model's judgement; the last guard is what protects the game.
- Projects are abstract (they do not change the town, the map or the markets) and are not yet subjects of AI events.
- Rival houses get a nature and an aim, not a life of their own: their fortunes are still the engine's rival simulation.
- Time: the living calendar keeps the year as the engine's turn; incomes, ageing and yearly events are settled at the end of the year, not day by day. Engine events still come at the end of the year; only AI stories can interrupt the days. The classic year stays the default.
- Adventures, tests with a die and legacy aims were built and tested with the demo provider and the mock server; see the roadmap's status table for what was checked with the real model and in the live page. Legacy aims are a fixed list of nine kinds: an ambition outside them goes through Free Will (3.0). Needs belong to the head of the house only.
- Not checked: real phones, Safari, Firefox, screen readers. The full test battery was not run for 0.11.x to 0.17.x (the AI tests, the version test and, for 0.13, the engine's determinism, recorded-identity, save-compatibility and invariant tests).
