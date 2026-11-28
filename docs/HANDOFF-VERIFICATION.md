# Handoff — verification and reporting protocol

Read-only onboarding; the owner must explicitly approve implementation. Use European Portuguese for the first report. Cite paths, function names and line ranges/commit hashes where possible. Do not copy previous reports as if newly verified.

## First report (required before starting)
1. Confirm repo and remote, current branch/HEAD, version visible in index.html and sw.js, working tree status and whether local differs from main. Do not reset or discard local changes. If access is blocked, state it.
2. Enumerate every tracked documentation file and confirm individually what was read. For each of the three handoff files and every older doc give a brief concrete summary, current relevance and any contradictions/outdated statements. Include newly discovered files too.
3. Map code modules, actual screen/navigation paths, storage key/export/schema, version/cache and script load order. Validate claims of counts (eras, dates, origins, political states, localities, active slots, technology/missions and art) against code or data. Distinguish facts verified from reports, assumptions, and things not checked.
4. Inspect all test files, their coverage, how to run them, dependencies and what is missing. If safe non-mutating tests are run in an isolated environment, report command, result, failed assertions and test count. Do not install dependencies during read-only onboarding. Do not touch personal browser saves.
5. Check prior 0.4.2k/l/m/n integration and outstanding runtime acceptance. Summarize known limitations, risks, legacy code and conflicts between old docs/new code. Specifically assess UI problems with evidence, not guesses. Record whether live deployment and browser/mobile behavior could actually be checked.
6. Propose a concrete 0.4.3 plan (ordered tasks, files likely affected, testing, scope boundaries, risks, decisions requiring owner input and definition of done). Give your recommendation for first task only; do not implement.
7. End with “A aguardar autorização para iniciar a Beta 0.4.3.” Stop. Do not treat a request to read, audit, or report as permission to edit.

## Baseline verification commands (after access confirmed)
- git status --short; git branch --show-current; git rev-parse HEAD; git log -10 --oneline; git ls-files
- Review index.html script tags and sw.js cache list and version, manifest.webmanifest, pwa.js. Check all referenced files and paths. Review game.js render/dispatch/save routes and core/world modules.
- node --check for actual JS/CJS files; avoid executing giant assets merely to read base64. Count assets via registry or data URI keys; inspect actual illustrations rather than treating syntax as visual approval.
- node tests/geography.test.js
- node tests/painterly-buildings.cjs
- node tests/painterly-localities.cjs
- node tests/painterly-events.cjs
- node tests/painterly-space.cjs
- Discover any additional tests from current git tree. Inspect scripts before execution; if incomplete or failing, report actual result, not a silently modified test. No package.json or CI workflow was found in the pre-handoff tree; verify current state.
- Prior documentation contains historical assertions with different scope, overlapping cases and stubs. Do not sum those counts into a single regression total. 0.4.2n: 66 JS/static and 24 isolated panel assertions reported, Node script explicitly not executed in Node during that session. Runtime, real mobile, offline and live checks outstanding.

## Minimum manual/browser QA matrix after authorization
Use disposable profiles/fixtures and never real player data. If a browser/device is unavailable, mark NOT RUN.
- New game: all 16 starting dates via automated checks, multiple origins and careers, soldier/merchant layouts, founder portrait/arms, random/select location, accented names.
- Typical flow: work/learn/year advance, forced event with choices, marry/children, succession, income/estate/transport, rank, map/locality, career and technology.
- Politics: differences by seed/country, monarchy/republic, election and term expiry, loss of title and family wealth retained, government budgets vs personal funds, federation/conquest.
- Space: no agency, locked/eligible/active/completed mission, lunar and Mars bases, action permissions and continuity through succession.
- Art: verify all registry keys, missing-art fallback, actual crop/wardrobe fit, no flat vector stand-ins, future imagery clearly conceptual; light/dark.
- Responsive: 320, 360, 390/412, 480, tablet, desktop; portrait/landscape, font zoom, long text and numbers, scrolling/modals; report actual browser viewport and screenshots. Physical-device acceptance separate.
- Storage: reload, export/import, corrupt import rejection, previous-version save, succession persistence, write failure feedback, offline revisit, pending service-worker update acceptance/decline and same-version cache. No destructive tests on live profile.
- Production: inspect actual deployed version and assets, console/network, install/offline where feasible; separate commit verified from site deployed.

## Delivery report per authorized phase
Version, branch and exact commit(s); concise task checklist and progress percentage tied to defined scope, changed files with reasons; tests with commands, counts and limitations; screenshots/links if available; saved-game compatibility and rollback; known bugs/risks; next recommended phase and explicit stop for user acceptance. Update CHANGELOG.md and relevant roadmap, maintain this handoff as historical context. No claim of completion for work not performed.
