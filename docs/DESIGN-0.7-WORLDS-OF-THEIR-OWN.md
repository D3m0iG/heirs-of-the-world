# Beta 0.7 — Worlds of their own

Status: implemented on branch `beta-0.7` (2026-11-29). Not merged into `main` until the owner says so.

## 1. What the owner asked for

> "I want my save and yours to be completely different. I do not want both of us to reach 2000 in the same situation."

Before 0.7 every save followed the same calendar: the printing press around 1455, steam around 1766, the Modern Age in 1900, in every game and in every country. Saves only differed in details (regimes, events, populations).

The owner chose option 2 of three (2026-11-29): vary the dates **and** the political course of the world, keeping the logical order of the ages; keep "recorded history" as an option; only new games change.

## 2. The idea in one paragraph

Each new game is a **world of its own**. The world has its own tempo (faster or slower than the history books, with surges and slow centuries), each of the 27 countries leads or lags, national fortunes rise and decline, and empires form and break up before the modern age. The rules of the game do not ask "which year is it?" any more to decide what exists; they ask "which year of recorded history is this country living through?" — the **development year**. The calendar year is still used for ages, dates, durations and the chronicle.

## 3. Development year

- `H.dy(s)`: development year of the dynasty's country. It decides the age (era), prices, trades, goods, vehicles, properties, patrons, events with a date window, the plague and the earthquake, titles, colonies, banks, the international layer (1800/1900/1950 gates), space missions and the "reached the last age" milestone.
- `H.epoch.of(s, country, year)`: development year of any country at any calendar year. Used for that country's own regime changes, births, deaths, health, migration and strength in war.
- Technology is discovered by the **most advanced** country of the world (`H.technology.frontier`), so a lagging country hears of discoveries before it lives in that age.
- Recorded history, the original Aldermere game, the daily challenge and every save made before 0.7: development year = calendar year. Nothing changes for them.

### How the clock is built (`world-epoch.js`)

- One world seed per new game. Everything is computed from the seed; only the seed, the home country and a small table of adjustments are stored in the save (`s.epoch`).
- World tempo: a base pace per world (about ×0.73 to ×1.38) multiplied by a smooth wave with a knot every 80 years (golden and slow centuries).
- Country factor: a small permanent bias plus its own wave (knot every 120 years). Countries behind the middle of the world catch up a little; those far ahead slow a little.
- A year always advances the clock by 0.35 to 2.2 development years, so development never stops or goes backwards.
- After the game starts, a prosperous country at peace advances a little faster and a poor, fighting or subject country a little slower (at most ±0.25 a year). This is how governing well changes the future of the player's country.

### Starting a game

The 16 start choices are now **starting ages**. The game begins in the first calendar year in which the chosen country reaches that age in the rolled world. The New game screen shows the world code and the year for every age, and offers "Roll another world". Example: in one world Portugal reaches the Age of Discovery in 1508, in another in 1594.

## 4. Political divergence (unique worlds only)

- **National fortunes** (`world-politics.js`): prosperity and arms of each country drift around a level that differs per country and per world and that rises and declines over centuries. In recorded history the fortune is always 0 and the old formulas give the same numbers as before.
- **Empires before the modern age** (`world-conquest.js`): until the dynasty's country reaches 1900 the detailed conflict rules do not run. A light yearly process lets strong, advanced states take weaker ones (same continent, or overseas once they are 50 development years ahead and past 1500) and lets subject countries break free. The same process writes the history of the world before the game starts, so a game that starts in the Global Age already has its own map of empires.
- Protections: the light process never takes the dynasty's own country nor its three neighbour kingdoms (the old war rules are played against them), and the dynasty's country only expands by itself while the player is not governing it. From 1900 on the existing rules take over unchanged.
- In war, a country ahead of the world average fights with better arms (up to ±10 strength).

## 5. Population model 2 (owner decision P4)

Used by every game started from 0.7 on (both kinds of world). Growth follows each country's development instead of the number of calendar years, and is scaled per country so that a typical world reaches roughly the size the country had around 2000 when it reaches that age. The reference sizes are approximate round figures written from memory (not checked against a source) and are used only to scale fictional growth. Saves made before 0.7 keep the old model and their own numbers.

## 6. What the player sees

- New game: "World history" (A world of its own / Recorded history), world code, years on the 16 age cards, "Roll another world".
- First screen of a new world: a notice with the world code, the year and age, the most and least advanced countries and the player's place.
- Realm → Progress → **Ages of the world**: current age, when it began here, next age (estimated year), place among countries, pace of the world lately, all 27 countries by age (with who rules whom), and the powers of the world.
- Every "available from 1850"-style text shows this world's own (estimated) year.
- Realm → State → Sovereignty already listed who administers whom and the chronicle; it now also covers the centuries before 1900.

## 7. Measured (see CHANGELOG for the commands)

- Clock, 600 worlds, Portugal: development year in calendar 1500 is 1349 … 1497 … 1718 (2% … median … 98%); in calendar 2000 it is 1706 … 1999 … 2416. In calendar 2000, 16% of worlds are still before the Industrial Age and 34% are in the Space age. The Global Age starts between 1702 and 2406 (median 2002). Leader and laggard countries are about 147 development years apart. All 27 countries lead in some world.
- 60 new worlds per age, Portugal: every one of 60 has a different map of empires from the Age of Reason on; 4–5 empires in the median world, the largest holding 2–3 countries (most seen: 8); the home country rules others in 23–30% of worlds.
- Populations: Portugal in the Global Age 6.8 … 10.7 … 15.6 million (was 12–27 million before); 27 countries together 1.9 … 4.3 … 8.5 billion.

## 8. Safety net

- `tests/recorded-identity.test.cjs`: 51 seeded campaigns of 80 years (48 in recorded history, 3 in Aldermere) must be identical, byte for byte, to the state produced by the unmodified 0.6.1 engine at every checkpoint (303 complete-state hashes). The reference file was written before any 0.7 change. The test uses a switch (`legacyDemography`) that keeps the old population model; everything else is the normal game.
- The same 576 balance campaigns as in 0.6.1, played in recorded history, give identical outcomes in all 576.

## 9. Limits and what is not verified

- New-game creation takes about 0.35–0.85 s on the development machine (it was already 0.32–0.70 s in 0.6.1 because a thousand years of history are written); not measured on a phone.
- The interface was checked in headless Chrome only. Real phones, Safari, Firefox and screen readers were not tested.
- Country sizes around 2000 and the pacing constants are the author's round figures, not sourced data.
- Balance was measured with the two bots of 0.5 (576 campaigns); slow and fast worlds were not tuned separately.
- Events were written for the history-book calendar; in a fast world an age can pass in two generations, in a slow one it can last six. No event text was rewritten for that.
- Colonies overseas by other countries are still not simulated (only conquest between the 27 countries).

## 10. Open decisions for the owner

- **How different should worlds be?** Today the slowest and fastest 2% of worlds are about 290 years behind/410 ahead in calendar 2000. (a) keep; (b) narrower (about ±150): safer, less surprising; (c) wider. Recommendation: keep, play a few worlds, then decide.
- **Should the home country be allowed to fall under foreign rule before 1900?** Today no (it would lock the feudal game). Recommendation: keep.
- **Default for new games**: a world of its own (today) or recorded history. Recommendation: keep the new default; the owner asked for it.
