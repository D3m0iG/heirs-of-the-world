# Recomendações open source — Heirs of the World

Data: 2026-12-04 · Estado: propostas para avaliação, não aprovadas para implementação.

Este documento é um backlog de opções, não uma alteração ao roadmap aprovado nem uma autorização para instalar, substituir sistemas, lançar builds, executar testes completos ou incorrer em custos. Antes de trabalhar, confirmar o estado atual do código e as regras do projeto. As licenças abaixo são indicativas da pesquisa preliminar: confirmar a licença da versão/commit escolhido e de todas as dependências, dados e assets antes de integrar.

Não substituir os sistemas de dinastias, turnos, economia, geografia ou saves. Heirs of Aldermere continua independente. Respeitar o handoff e as branches de versão existentes.

| Projeto público | Licença indicativa | Prioridade |
|---|---|---|
| [InkJS](https://github.com/y-lohse/inkjs) | MIT | Média |
| [AJV](https://github.com/ajv-validator/ajv) | MIT | Condicional, caso exista geração/importação JSON estruturada |

### HW-OS-01 — Eventos narrativos
Avaliar InkJS para eventos familiares, políticos e diplomáticos ramificados, quando o sistema atual precisar dessa capacidade. Variáveis narrativas devem refletir o estado do motor, nunca substituir regras de jogo. Aceitação: escolhas e consequências consistentes, reprodutibilidade, compatibilidade com saves e turnos, execução local, sem IA paga obrigatória.

### HW-OS-02 — Validação de eventos
AJV só se justifica caso existam esquemas JSON suficientes para eventos gerados/importados. Validar formato e rejeitar conteúdo inválido; o motor continua a validar efeitos, recursos, limites e coerência histórica. Aceitação: casos malformados/repetidos rejeitados, sem alteração das regras ou exigência de backend.

## Protocolo de avaliação e aceitação
1. Ler regras, roadmap e handoff; verificar branch, código real, tarefas concorrentes e se a funcionalidade já existe.
2. Comparar com a implementação atual; confirmar manutenção, licença, compatibilidade, vulnerabilidades, scripts, permissões e custos. Não executar código externo não revisto.
3. Propor a opção mínima com benefício verificável, plano de testes e reversão; obter aprovação do proprietário para a implementação quando exigida.
4. Se aprovada, testar isoladamente, fixar versão/commit, preservar dados e funcionalidades, registar origem, licença, atribuição e dependências. Atualizar decisões, estado e handoff.
5. Se o ganho não justificar o risco ou a dependência, manter a solução existente.

Entrega deste documento: apenas documentação. Nenhuma dependência instalada, nenhum teste de integração executado, nenhuma alteração de código ou de dados.
