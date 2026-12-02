# AGENTS.md — Heirs of the World

Fonte partilhada de instruções para qualquer agente (Claude, Codex, Gemini, ChatGPT). Regras globais do dono: repositório privado `D3m0iG/global-rules` (`GLOBAL_RULES.md`). Estas regras do projeto complementam-nas e prevalecem em caso de conflito.

## Antes de trabalhar
1. Lê `docs/PROJECT_STATE.md` (estado verificado e ligações), depois `docs/HANDOFF-START-HERE.md`, `CHANGELOG.md` e o documento da fase em curso.
2. Confirma no código real (`git log`, `index.html`, `sw.js`) — os documentos antigos são fotografias do passado.
3. Se não houver autorização do dono para implementar, trabalha só em leitura e relata em português de Portugal.

## O que é
Jogo de dinastias em browser: HTML/CSS/JS estático em GitHub Pages, PWA instalável, sem backend pago obrigatório. Texto do jogo em inglês; comunicação com o dono em português de Portugal. Independente de Heirs of Aldermere.

## Regras específicas (herdadas de `docs/HANDOFF-START-HERE.md`; verifica antes de mudar)
- Chave de save `heirs-of-the-world-v1`, prefixo de exportação `HOTW1:`, `H.VERSION` 6. Nunca misturar com saves ou dados do Aldermere. Não subir o esquema do save por trabalho cosmético.
- Preservar IDs estáveis, história com semente, importação/exportação e sucessão.
- Ordem de carregamento dos scripts em `index.html` tem de ser preservada.
- Ano de calendário (`s.year`) ≠ ano de desenvolvimento (`H.dy(s)`, `H.epoch.of(...)`): decidir em cada uso qual dos dois se quer; nunca comparar `s.year` com um ano dos livros de história.
- `tests/recorded-identity.test.cjs` tem de continuar verde; se uma regra mudar de propósito, regenerar a fixture e explicar no changelog.
- Arte: manter o estilo pictórico realista aprovado; sem substitutos vetoriais planos para arte principal; sem serviço externo de imagens em runtime; sem gerar imagens nem gastar créditos sem autorização.
- Versão consistente em `index.html`, `sw.js` e interface (há teste `version-consistency`).
- Não removas ficheiros legados (por exemplo `assets.js`) sem provar que não são usados.

## Testes
Suite: `node tests/run-all.cjs` (ficheiros em `tests/`). Só correr a bateria completa com autorização explícita do dono. Browser, telemóvel real e Safari/Firefox continuam por validar; não declarar o contrário sem evidência.

## Git
- Branches `docs/…`, `feature/…`, `fix/…`; commits pequenos; PR para integrar.
- Não fazer merge na `main`, publicar nem apagar branches sem autorização do dono.
- **Branch `ai-director` (versão com IA): decisão do dono em 2026-12-02 — não mexer.**

## Fim de uma sessão
Atualizar `docs/PROJECT_STATE.md` (HEAD, versão, o que mudou) e o `CHANGELOG.md`; seguir o relatório de entrega das regras globais.
