# CRM de Produção

CRM da produção de brindes personalizados. Cada pedido passa pelas mesmas 8 etapas, cada etapa tem um
checklist fixo, e o pedido só avança quando todos os itens da etapa estão marcados.

1. Receber o card · 2. Pegar o material · 3. Conferir e contar · 4. Montar o gabarito ·
5. Tirar parâmetro · 6. Prova piloto · 7. Aprovação · 8. Produção

## Como rodar

Precisa do Node.js 22.13 ou mais novo.

```bash
npm install
npm start          # abre em http://localhost:3000
npm test           # testes (vitest)
npm run typecheck  # checagem de tipos
```

Variáveis opcionais: `PORT` (padrão 3000) e `DB_PATH` (arquivo do banco SQLite, padrão `crm.db`).

## Organização

- `src/lib/pedidos/` regra de negócio pura, sem banco nem framework:
  - `tipos.ts` tipo `Pedido`
  - `etapas.ts` as 8 etapas e seus checklists, máquinas e tipos de serviço
  - `fluxo.ts` marcar itens, avançar etapa, validar cadastro, ordem de ataque
- `src/server/` servidor HTTP (Express 5) e banco (SQLite embutido do Node, `node:sqlite`)
- `public/` tela (HTML, CSS e JavaScript, sem build)
- `test/` testes

## API

| Método | Caminho | O que faz |
| --- | --- | --- |
| GET | `/api/etapas` | As 8 etapas com os checklists, máquinas e tipos de serviço |
| GET | `/api/pedidos` | Pedidos na ordem de ataque (prioridade extrema, depois prazo) |
| POST | `/api/pedidos` | Cadastra um pedido (entra na etapa 1) |
| GET | `/api/pedidos/:id` | Um pedido com o checklist da etapa atual |
| PATCH | `/api/pedidos/:id/maquina` | Define a máquina |
| POST | `/api/pedidos/:id/itens` | Marca ou desmarca um item: `{ "itemId": "pv", "marcado": true }` |
| POST | `/api/pedidos/:id/avancar` | Avança para a próxima etapa (422 se faltar item) |


## Produção: Ordem do Dia

Folha A4 impressa toda manhã para o gerente do dia (pendentes de ontem, prioridade extrema,
fila por prazo de entrega, travados, fechamento com assinaturas e, no verso, as 8 etapas).

- Lógica e HTML: `src/lib/ordem-do-dia/` (puro, recebe `PedidoOrdem[]`).
- Rota Express: `criarRotaOrdemDoDia({ listarPedidos })` em `src/server/ordem-do-dia.ts`,
  servindo `GET /ordem-do-dia?data=AAAA-MM-DD&gerente=Nome`.
- Demonstração com os pedidos de exemplo do modelo: `npm run ordem-do-dia:demo` e abrir
  `http://localhost:3000/ordem-do-dia?data=2026-11-25`.
- Testes: `npm test`.


## Travas da produção (`src/lib/travas/`)

Regra de domínio pura (sem framework e sem banco), testada com vitest (`npm test`).

- **Logo difícil de vetorizar** (etapa 1): só Lopez libera.
- **Peça com defeito sem reposição** (etapa 3): qualquer proprietário (Evandro, Wandersson, Cassirlane) libera, escolhendo seguir com menos peças ou seguir aguardando reposição.
- **Cliente não responde a aprovação** (etapa 7): só o proprietário que validou a prova piloto libera, e só se a peça ficou igual ao mockup.
- Toda liberação registra quem, quando e o motivo. Quem pode liberar é avisado ao abrir a trava; novos avisos ficam no histórico.
- `painelDeTravas` mostra há quanto tempo cada pedido está parado e quem foi avisado.
- **Trava do dia anterior**: se algum pedido da última Ordem do Dia não terminou a etapa 8, pedidos novos não saem da etapa 1 até terminar ou um proprietário liberar (vale só para o dia).

## Travas

Defeito sem reposição (etapa 3, libera um proprietário), logo difícil (etapa 1, libera o Lopez) e cliente sem
resposta (etapa 7, libera quem validou a prova piloto, se a peça ficou igual ao mockup). Pedido travado não avança.
A trava do dia anterior segura pedidos novos na etapa 1 quando sobrou pedido da Ordem do Dia de ontem.

| Método | Caminho | O que faz |
| --- | --- | --- |
| GET | `/api/travas` | Painel de travas abertas e situação do dia anterior |
| POST | `/api/pedidos/:id/travas` | Trava o pedido: `{ tipo, descricao, validouProvaPiloto? }` |
| POST | `/api/travas/:id/avisos` | Registra que avisou de novo: `{ pessoa }` |
| POST | `/api/travas/:id/liberar` | Libera: `{ por, motivo, decisaoDefeito?, pecaIgualAoMockup? }` |
| POST | `/api/dia-anterior/liberar` | Proprietário libera a trava do dia anterior: `{ por, motivo }` |

## Demonstração

- `npm run demo` sobe o app com pedidos e travas de exemplo (banco `demo.db`).
- `npm run demo:navegador` gera `demo-navegador/dist/demo.js`, a versão que roda só no navegador (sem servidor).
- Na Vercel, `api/index.ts` sobe o app com os dados de exemplo em `/tmp` (voltam ao exemplo quando a função reinicia).
