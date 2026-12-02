# Estado do projeto — Heirs of the World

Verificado em 2026-12-02 contra o repositório (não contra relatórios antigos). Atualizar no fim de cada sessão.

## Código
- Branch `main`: `b13e897` («Beta 0.7.1: docs, changelog, measurements, version»). A branch `beta-0.7` aponta para o mesmo commit, ou seja, a 0.7.0 e a 0.7.1 estão integradas na `main`.
- Versão em `index.html`: Beta 0.7.1; cache do service worker `hotw-beta-0.7.1-painted`.
- Testes: 29 ficheiros .js/.cjs em `tests/`, incluindo `run-all.cjs` (o changelog fala em 28; contagem desta auditoria: 29) — `node tests/run-all.cjs`. **Esta atualização documental não correu testes.** Última verificação por browser, telemóvel real e Safari/Firefox: não verificada.
- Sem `.github/` (sem CI no repositório).

## Branches remotas (11/2026)
`main`, `beta-0.7`, `beta-0.6.1`, `beta-0.6`, `beta-0.5`, `beta-0.4.4`, `beta-0.4.3`, `beta-0.4.2m`, `beta-0.4.2k-buildings`, `ai-director`.
- Se as branches antigas `beta-0.4.x` a `beta-0.6.1` já estão contidas na `main`: **não verificado** (clone superficial).
- `ai-director` (`61609cc`): versão com IA, **não integrada**. Decisão do dono (2026-12-02): não mexer.

## Documentos (ordem de leitura)
1. `docs/HANDOFF-START-HERE.md` — arranque (tem uma nota de atualização no topo).
2. `docs/HANDOFF-NEXT-PHASES.md`, `docs/HANDOFF-VERIFICATION.md`
3. `CHANGELOG.md` — fonte principal do que cada versão faz.
4. `docs/DESIGN-0.7-WORLDS-OF-THEIR-OWN.md` — desenho da 0.7; tem três decisões em aberto no fim.
5. `docs/STATE-AUDIT-2026-11-28.md` — auditoria (fotografia de 28/11).
Restantes documentos de fase (`ALPHA_*`, `BETA_*`, `DESIGN-0.6-*`, `BALANCE-REPORT-0.5`, `QA-MATRIX-0.5`) são históricos.

## Em aberto (segundo os documentos; confirmar com o dono)
- As três decisões no fim do desenho 0.7; importação GeoNames (D12); 7 eventos que nenhum teste alcança; testes em dispositivo real; portas propostas até à 1.0.
