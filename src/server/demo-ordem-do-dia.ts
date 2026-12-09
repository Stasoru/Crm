import express from 'express';
import { criarRotaOrdemDoDia } from './ordem-do-dia.ts';
import { PEDIDOS_EXEMPLO } from './exemplo-pedidos.ts';

// Demonstração com os pedidos inventados do modelo.
// Abra http://localhost:3000/ordem-do-dia?data=2026-11-25
const app = express();
app.use(criarRotaOrdemDoDia({ listarPedidos: () => PEDIDOS_EXEMPLO }));
const porta = Number(process.env.PORT ?? 3000);
app.listen(porta, () => console.log(`Ordem do Dia em http://localhost:${porta}/ordem-do-dia?data=2026-11-25`));
