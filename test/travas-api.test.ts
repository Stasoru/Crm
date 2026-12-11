import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../src/server/app';
import { RepositorioPedidos } from '../src/server/db';

let repo: RepositorioPedidos;
let server: Server;
let base: string;
let agora = new Date('2026-12-11T13:00:00Z');

beforeEach(async () => {
  agora = new Date('2026-12-11T13:00:00Z');
  repo = new RepositorioPedidos(':memory:');
  server = criarApp(repo, () => agora).listen(0);
  await new Promise<void>((ok) => server.once('listening', () => ok()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise((ok) => server.close(ok));
  repo.fechar();
});

async function req(metodo: string, caminho: string, corpo?: unknown) {
  const r = await fetch(base + caminho, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: r.status, corpo: await r.json() };
}

const novo = (numero: string, extra = {}) => ({
  numero, cliente: 'Cliente ' + numero, pvNumero: 'PV-' + numero, quantidade: 10, prazo: '2026-12-18',
  tipoServico: 'gravacao', logoComVetor: false, ...extra,
});

async function completarEtapa(id: number) {
  const p = (await req('GET', `/api/pedidos/${id}`)).corpo;
  for (const i of p.checklist) await req('POST', `/api/pedidos/${id}/itens`, { itemId: i.id, marcado: true });
}

describe('API de travas', () => {
  it('trava o pedido, impede avançar e só quem pode libera', async () => {
    const { corpo: p } = await req('POST', '/api/pedidos', novo('700'));
    await completarEtapa(p.id);

    const travado = await req('POST', `/api/pedidos/${p.id}/travas`, { tipo: 'logo_dificil', descricao: 'Logo em foto borrada' });
    expect(travado.status).toBe(201);
    expect(travado.corpo.travas).toHaveLength(1);
    expect(travado.corpo.podeAvancar).toBe(false);

    const bloqueado = await req('POST', `/api/pedidos/${p.id}/avancar`);
    expect(bloqueado.status).toBe(422);
    expect(bloqueado.corpo.erro).toMatch(/travado/);

    const painel = await req('GET', '/api/travas');
    expect(painel.corpo.travas[0]).toMatchObject({ numero: '700', quemLibera: ['Lopez'] });

    const tid = travado.corpo.travas[0].id;
    expect((await req('POST', `/api/travas/${tid}/liberar`, { por: 'Evandro', motivo: 'ok' })).status).toBe(422);
    agora = new Date('2026-12-11T14:30:00Z');
    expect((await req('POST', `/api/travas/${tid}/avisos`, { pessoa: 'Lopez' })).status).toBe(200);
    expect((await req('POST', `/api/travas/${tid}/liberar`, { por: 'Lopez', motivo: 'Vetorizei' })).status).toBe(200);
    expect((await req('POST', `/api/pedidos/${p.id}/avancar`)).corpo.etapaAtual).toBe(2);
  });

  it('trava do dia anterior segura pedidos novos na etapa 1 até um proprietário liberar', async () => {
    const { corpo: velho } = await req('POST', '/api/pedidos', novo('701', { logoComVetor: true }));
    // Ordem do Dia de ontem com o pedido 701, que não terminou
    agora = new Date('2026-12-10T13:00:00Z');
    expect((await fetch(base + '/ordem-do-dia')).status).toBe(200);
    agora = new Date('2026-12-11T13:00:00Z');

    const { corpo: p } = await req('POST', '/api/pedidos', novo('702', { logoComVetor: true }));
    await completarEtapa(p.id);
    const r = await req('POST', `/api/pedidos/${p.id}/avancar`);
    expect(r.status).toBe(422);
    expect(r.corpo.erro).toMatch(/dia anterior/);

    // o pendente de ontem continua andando
    await completarEtapa(velho.id);
    expect((await req('POST', `/api/pedidos/${velho.id}/avancar`)).status).toBe(200);

    expect((await req('POST', '/api/dia-anterior/liberar', { por: 'Lopez', motivo: 'x' })).status).toBe(422);
    expect((await req('POST', '/api/dia-anterior/liberar', { por: 'Cassirlane', motivo: 'Cliente grande' })).status).toBe(200);
    expect((await req('POST', `/api/pedidos/${p.id}/avancar`)).corpo.etapaAtual).toBe(2);
  });
});
