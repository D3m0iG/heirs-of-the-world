# Game server for Heirs of the World AI (Cloudflare Worker)

Status: **written and tested locally, not deployed. No AI provider has been called and no money has been spent.** Deploying, creating keys and setting a budget need the owner's explicit word.

`worker.js` is one file with no dependencies. It stands between the game and an AI provider:

- the provider's key is a secret of the Worker and never reaches the game;
- the game sends a description of the game state, not a prompt; the prompt is written here, so the address cannot be used as a free general-purpose AI;
- every request's cost is computed from the provider's own token counts and written down; requests are refused when the month's limit (for everyone, and per player) would be passed;
- Anthropic, OpenAI and Google are supported; switching is a setting.

## Addresses
| | |
|---|---|
| `GET /v1/status` | `{ ok, provider, model, budget: { month, spent, cap } }` |
| `POST /v1/events` | body `{ v: 1, n, ctx }` → `{ v: 1, events, usage: { input, output }, usd, model, budget }` |
| `POST /v1/chronicle` | body `{ v: 1, ctx }` with `ctx.chron` (Heirs AI 4.0: `{kind:'annals', from, to, facts, family, houses}` or `{kind:'life', life}`) → `{ v: 1, chronicle, usage, usd, model, budget }` |
| `POST /v1/adventure` | body `{ v: 1, ctx }` with `ctx.adv` (Heirs AI 6.0: the next scene of an adventure; the player's deed is screened like a wish) → `{ v: 1, adventure: { title, end, scene }, usage, usd, model, budget }` |
| `POST /v1/legacy` | body `{ v: 1, ctx }` with `ctx.legacy.kinds` (Heirs AI 9.0: the kinds of aim the game can check now, with their ranges) → `{ v: 1, legacy: { aims }, usage, usd, model, budget }`; the game brings every target inside its range and sets the reward |
| `POST /v1/wish` | body `{ v: 1, ctx }` with `ctx.wish.text` (Heirs AI 3.0) → `{ v: 1, wish, usage, usd, model, budget }`; a wish that reads like manipulation, a demand for gold or titles, or an impossible wish is refused with 400 and `refused: kind` before the provider is called (nothing is counted) |

Headers from the game: `x-hotw-player` (anonymous id made by the browser), `x-hotw-code` (access code). Errors are `{ "error": "plain words" }` with 400, 401, 402 (limit reached), 403, 413, 429, 502 or 503 (not set up).

## Settings
| Name | Kind | Meaning |
|---|---|---|
| `HOTW_KV` | KV binding | Where the counters live. Required. |
| `PROVIDER` | var | `mock` (no network, no cost, two fixed events), `anthropic`, `openai` or `gemini`. |
| `MODEL` | var | The provider's model id. Required unless `mock`. |
| `PRICE_IN`, `PRICE_OUT` | var | US dollars per million input / output tokens, copied from the provider's price page. Required unless `mock`: the server refuses to run without them rather than count costs as zero. |
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` / `GEMINI_API_KEY` | **secret** | The key of the chosen provider. |
| `ACCESS_CODES` | **secret** | One or more codes separated by commas. A player types one in Menu → Living World AI → Game server. |
| `OPEN_ACCESS` | var | `1` lets anyone in without a code. Not recommended while you pay for every request. |
| `ALLOWED_ORIGINS` | var | The pages allowed to call the server, separated by commas, e.g. `https://heirs-ai.pages.dev`. |
| `ALLOW_LOCALHOST` | var | `1` also allows `http://localhost` pages (testing only). |
| `MONTHLY_CAP_USD` | var | Most the server may spend in a calendar month (UTC). Default 5. |
| `PLAYER_MONTHLY_USD` | var | Most one player may spend in a month. Default: the same as the cap. |
| `PLAYER_DAILY_REQUESTS` | var | Requests per player per day. Default 40. |
| `MAX_OUTPUT_TOKENS` | var | Longest answer asked of the model. Default 2500; the example `wrangler.toml` uses 6000 because six events do not fit in 2500 (Haiku 5.5 cut off at 2500 in the first real test). |
| `PROVIDER_TIMEOUT_MS` | var | How long the Worker waits for the model (default 40000, from 5000 to 110000). A slower model such as Sonnet 5.5 needs more for six events; the game itself gives up after 45 seconds, so raise both together. |

Example for the cheapest current Claude model, with the list prices of 2026-12-01 (check the price page on the day): `PROVIDER=anthropic`, `MODEL=claude-haiku-5-5`, `PRICE_IN=0.10`, `PRICE_OUT=0.50`. Which provider and model to use is an open decision (see `docs/AI-ROADMAP.md`); it should be made after trying them with the authorised test budget.

## Deploying (when authorised)
With the Cloudflare dashboard only:
1. Workers & Pages → Create → Worker. Paste `worker.js` into the editor. Deploy.
2. Storage & Databases → KV → create a namespace. In the Worker: Settings → Bindings → add KV namespace, variable name `HOTW_KV`.
3. Settings → Variables and Secrets: add the vars above as text and `ACCESS_CODES` (and later the provider key) as secrets.
4. Start with `PROVIDER=mock`. Put the Worker's address into `ai-config.js` (or type it in the game), type an access code, and use "Test connection". Nothing is spent.
5. Only then set a real provider, its model, prices and key, and a small `MONTHLY_CAP_USD`.

With the command line: fill in `wrangler.toml` (KV id, origins), then `npx wrangler deploy`, `npx wrangler secret put ACCESS_CODES`, `npx wrangler secret put ANTHROPIC_API_KEY`.

Also set a spending limit in the provider's own console. It is the last line of defence if anything here is wrong.

## Limits to know (Cloudflare free plan, as documented on 2026-12-01)
- Workers: 100,000 requests a day, 10 ms of CPU time per request (waiting for the AI provider does not count).
- KV: 100,000 reads and 1,000 writes a day; one write a second to the same key. Each AI request makes up to two writes, so the free plan carries about 500 AI requests a day.
- KV is not instant everywhere: two requests in the same second can both read the old total. The server therefore refuses a request that *might* pass the limit, and a failed counter write never hides an answer. For one tester this is exact; for many simultaneous players the monthly total can overshoot by a few requests. A strictly consistent counter (a Durable Object) is planned for the hardening phase.

## What has and has not been verified
- Verified in Node (`node tests/ai-server.test.cjs`, 133 assertions): the prompt matches the game's tables; requests are rebuilt from known fields; setup errors, origins, access codes, sizes; the mock provider end to end with the game's validator; cost arithmetic; the monthly limit stops under the cap; per-player limits; what each adapter sends and reads, against stubbed answers; the key never appears in an answer.
- Verified in Chrome (`node tools/qa/ai.cjs`): the game talking to this code on localhost with the mock provider, including a wrong access code.
- **Not verified:** the code running on Cloudflare; any real call to Anthropic, OpenAI or Google (the adapters follow the public API references and have only met stubbed answers); the quality of what a model writes; CPU time on the free plan.

## Privacy
The game sends: year and age, country and town, the head of the household's trade, rank, age, health and wealth bands, the family's shape, rival houses, and the memory notes the player can read in the game. It does not send the names the player typed. The server stores only counters: money spent per month, and per anonymous player id the month's spending and today's request count. Counters expire after 70 days. No request text is stored.
