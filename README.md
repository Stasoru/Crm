# Fluxo CRM

CRM para vendas por WhatsApp, com funis em Kanban, contatos, tarefas e inbox.

## Produção: Ordem do Dia

Folha A4 impressa toda manhã para o gerente do dia (pendentes de ontem, prioridade extrema,
fila por prazo de entrega, travados, fechamento com assinaturas e, no verso, as 8 etapas).

- Lógica e HTML: `src/lib/ordem-do-dia/` (puro, recebe `PedidoOrdem[]`).
- Rota Express: `criarRotaOrdemDoDia({ listarPedidos })` em `src/server/ordem-do-dia.ts`,
  servindo `GET /ordem-do-dia?data=AAAA-MM-DD&gerente=Nome`.
- Demonstração com os pedidos de exemplo do modelo: `npm run ordem-do-dia:demo` e abrir
  `http://localhost:3000/ordem-do-dia?data=2026-11-25`.
- Testes: `npm test`.
