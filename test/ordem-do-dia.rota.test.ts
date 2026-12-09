import express from 'express';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarRotaOrdemDoDia } from '../src/server/ordem-do-dia.ts';
import { PEDIDOS_EXEMPLO } from '../src/server/exemplo-pedidos.ts';

let base = '';
let servidor: ReturnType<ReturnType<typeof express>['listen']>;
const datasPedidas: string[] = [];

beforeAll(async () => {
  const app = express();
  app.use(
    criarRotaOrdemDoDia({
      listarPedidos: (data) => {
        datasPedidas.push(data);
        return PEDIDOS_EXEMPLO;
      },
      hoje: () => '2026-11-25',
    }),
  );
  await new Promise<void>((ok) => {
    servidor = app.listen(0, () => ok());
  });
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((ok) => servidor.close(() => ok())));

describe('GET /ordem-do-dia', () => {
  it('usa hoje quando não vem data', async () => {
    const r = await fetch(`${base}/ordem-do-dia`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/html');
    expect(await r.text()).toContain('quarta, 25/11/2026');
    expect(datasPedidas.at(-1)).toBe('2026-11-25');
  });

  it('aceita data e gerente do dia', async () => {
    const r = await fetch(`${base}/ordem-do-dia?data=2026-11-26&gerente=Jo%C3%A3o`);
    const h = await r.text();
    expect(h).toContain('quinta, 26/11/2026');
    expect(h).toContain('<strong>João</strong>');
  });

  it('recusa data inválida', async () => {
    const r = await fetch(`${base}/ordem-do-dia?data=2026-02-30`);
    expect(r.status).toBe(400);
  });
});
