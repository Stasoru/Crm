# Fluxo CRM

CRM para vendas por WhatsApp, com funis em Kanban, contatos, tarefas e inbox.

## Travas da produção (`src/lib/travas/`)

Regra de domínio pura (sem framework e sem banco), testada com vitest (`npm test`).

- **Logo difícil de vetorizar** (etapa 1): só Lopez libera.
- **Peça com defeito sem reposição** (etapa 3): qualquer proprietário (Evandro, Wandersson, Cassirlane) libera, escolhendo seguir com menos peças ou seguir aguardando reposição.
- **Cliente não responde a aprovação** (etapa 7): só o proprietário que validou a prova piloto libera, e só se a peça ficou igual ao mockup.
- Toda liberação registra quem, quando e o motivo. Quem pode liberar é avisado ao abrir a trava; novos avisos ficam no histórico.
- `painelDeTravas` mostra há quanto tempo cada pedido está parado e quem foi avisado.
- **Trava do dia anterior**: se algum pedido da última Ordem do Dia não terminou a etapa 8, pedidos novos não saem da etapa 1 até terminar ou um proprietário liberar (vale só para o dia).
