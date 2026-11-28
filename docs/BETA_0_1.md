# Beta 0.1 — Quality & Gameplay

## Implemented
- 12 new era-gated events from 1800 onward: industrial training, railway business, workplace safety, recession, public health, reconstruction, continuing education, computing, digital markets, digital disruptions, automation and space industry.
- Modern random event pool excludes explicitly medieval events; already queued legacy events are preserved. Career XP respects the original skill cap. New events use procedural illustrations.
- Bounded economic cycles and conflict-related pressure on modern career income, with independently adjusting AI state tax and spending policies.
- International AI trade, peace and alliance offers; abstract modern conflicts from 1900, costs to public treasury, economic and support effects, defence posture, negotiated ceasefires and eight-year truces. Existing treaties, alliances and federation membership protect partners. Active legacy wars prevent new modern conflicts involving the home country.
- Realm → Military: modern defence status, conflicts, pressure and chronicle. State budget forecasts include current conflict expenses. Existing legacy-war controls retained.
- Existing saves gain optional betaWorld state; classic/daily games retain original behavior.

## Validation
996 engine assertions passed in the final regression run, plus syntax checks of 13 JavaScript files. Coverage included 14 origins, all 16 starting scenarios, modern event costs/choices, maximum skill level, save migration, public/private funds separation, conflict gates, annual conflict cost, idempotence and ceasefires. Seven automated work-and-year smoke runs were attempted for 25 years; Australia reached that target, six other dynasties naturally ended earlier without eligible heirs. These runs are not full campaign tests or a comprehensive balancing exercise.

## Remaining
Modern conflicts are abstract, without tactical battles, territorial annexation or complete multilateral diplomacy. Many legacy features and events remain. Population, detailed historical borders, full locality import, comprehensive economic balancing and real-device visual testing remain unfinished. Live Pages deployment has not been independently verified. Next priority: full multi-generation playthroughs and practical player feedback before any 1.0 release.
