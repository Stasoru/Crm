import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../src/server/app';
import { RepositorioPedidos } from '../src/server/db';

let repo: RepositorioPedidos;
let server: Server;
let base: string;

beforeEach(async () => {
  repo = new RepositorioPedidos(':memory:');
  server = criarApp(repo).listen(0);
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

const novo = {
  numero: '500',
  cliente: 'Padaria Boa',
  pvNumero: 'PV-77',
  quantidade: 120,
  prazo: '2026-12-18',
  tipoServico: 'gravacao',
  logoComVetor: true,
};

describe('API de pedidos', () => {
  it('cadastra, lista e busca um pedido na etapa 1', async () => {
    const criado = await req('POST', '/api/pedidos', novo);
    expect(criado.status).toBe(201);
    expect(criado.corpo).toMatchObject({ numero: '500', etapaAtual: 1, concluido: false, podeAvancar: false, pendentes: 4 });
    expect(criado.corpo.checklist).toHaveLength(4);

    const lista = await req('GET', '/api/pedidos');
    expect(lista.corpo).toHaveLength(1);
    const um = await req('GET', `/api/pedidos/${criado.corpo.id}`);
    expect(um.corpo.cliente).toBe('Padaria Boa');
  });

  it('recusa dados inválidos (422) e número repetido (409)', async () => {
    expect((await req('POST', '/api/pedidos', { ...novo, quantidade: -1 })).status).toBe(422);
    expect((await req('POST', '/api/pedidos', novo)).status).toBe(201);
    const dup = await req('POST', '/api/pedidos', novo);
    expect(dup.status).toBe(409);
    expect(dup.corpo.erro).toMatch(/Já existe/);
  });

  it('só avança quando o checklist da etapa está completo', async () => {
    const { corpo: p } = await req('POST', '/api/pedidos', novo);
    const bloqueado = await req('POST', `/api/pedidos/${p.id}/avancar`);
    expect(bloqueado.status).toBe(422);
    expect(bloqueado.corpo.erro).toMatch(/Faltam itens/);

    let atual = p;
    for (const item of p.checklist) {
      atual = (await req('POST', `/api/pedidos/${p.id}/itens`, { itemId: item.id, marcado: true })).corpo;
    }
    expect(atual.podeAvancar).toBe(true);
    const avancado = await req('POST', `/api/pedidos/${p.id}/avancar`);
    expect(avancado.status).toBe(200);
    expect(avancado.corpo.etapaAtual).toBe(2);
    expect(avancado.corpo.checklist.map((i: { id: string }) => i.id)).toEqual(['pv-fisico', 'material-retirado']);

    // persistido
    expect(repo.obter(p.id)?.etapaAtual).toBe(2);
  });

  it('leva um pedido até o fim pelas 8 etapas', async () => {
    const { corpo: p } = await req('POST', '/api/pedidos', { ...novo, logoComVetor: false });
    let atual = p;
    for (let n = 1; n <= 8; n++) {
      const itens = n === 7 ? [atual.checklist[0]] : atual.checklist;
      for (const item of itens) await req('POST', `/api/pedidos/${p.id}/itens`, { itemId: item.id, marcado: true });
      atual = (await req('POST', `/api/pedidos/${p.id}/avancar`)).corpo;
    }
    expect(atual.concluido).toBe(true);
    expect((await req('POST', `/api/pedidos/${p.id}/avancar`)).status).toBe(422);
  });

  it('troca a máquina e recusa máquina desconhecida', async () => {
    const { corpo: p } = await req('POST', '/api/pedidos', novo);
    expect((await req('PATCH', `/api/pedidos/${p.id}/maquina`, { maquina: 'Fiber' })).corpo.maquina).toBe('Fiber');
    expect((await req('PATCH', `/api/pedidos/${p.id}/maquina`, { maquina: 'Outra' })).status).toBe(422);
  });

  it('404 para pedido inexistente e etapas expostas', async () => {
    expect((await req('GET', '/api/pedidos/999')).status).toBe(404);
    const { corpo } = await req('GET', '/api/etapas');
    expect(corpo.etapas).toHaveLength(8);
    expect(corpo.maquinas).toContain('UV 1');
  });
});
