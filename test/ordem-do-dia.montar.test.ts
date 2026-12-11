import { describe, expect, it } from 'vitest';
import { montarOrdemDoDia, type PedidoOrdem } from '../src/lib/ordem-do-dia/index.ts';
import { PEDIDOS_EXEMPLO } from '../src/server/exemplo-pedidos.ts';

const DIA = '2026-11-25';
const base = (x: Partial<PedidoOrdem>): PedidoOrdem => ({
  numero: 1, cliente: 'Cliente', quantidade: 10, prazo: '2026-12-01', etapaAtual: 1, concluido: false, ...x,
});

describe('montarOrdemDoDia', () => {
  it('reproduz o modelo aprovado com os pedidos de exemplo', () => {
    const o = montarOrdemDoDia(PEDIDOS_EXEMPLO, { data: DIA });
    expect(o.dataPorExtenso).toBe('quarta, 25/11/2026');
    expect(o.contadores).toEqual({ pendentes: 1, prioridade: 1, fila: 4, travados: 2 });
    expect(o.bloqueiaPedidosNovos).toBe(true);
    expect(o.pendentes[0].pedido.numero).toBe(1041);
    expect(o.pendentes[0].etapa).toBe('8. Produção');
    expect(o.pendentes[0].oQueFalta).toBe('Produzir 120 peças restantes');
    expect(o.prioridade.map((l) => l.pedido.numero)).toEqual([1058]);
    expect(o.fila.map((l) => [l.ordem, l.pedido.numero, l.entrega])).toEqual([
      [1, 1049, '26/11'], [2, 1052, '27/11'], [3, 1055, '28/11'], [4, 1057, '30/11'],
    ]);
    expect(o.travados.map((l) => [l.pedido.numero, l.desde, l.quemLibera])).toEqual([
      [1044, '23/11', 'Um proprietário'], [1050, '24/11', 'Lopez'],
    ]);
  });

  it('deixa pedidos concluídos de fora', () => {
    const o = montarOrdemDoDia([base({ concluido: true })], { data: DIA });
    expect(o.contadores).toEqual({ pendentes: 0, prioridade: 0, fila: 0, travados: 0 });
  });

  it('ordena a fila por prazo de entrega e desempata pelo número', () => {
    const o = montarOrdemDoDia(
      [base({ numero: 30, prazo: '2026-12-03' }), base({ numero: 12, prazo: '2026-12-01' }), base({ numero: 9, prazo: '2026-12-01' })],
      { data: DIA },
    );
    expect(o.fila.map((l) => l.pedido.numero)).toEqual([9, 12, 30]);
    expect(o.fila.map((l) => l.ordem)).toEqual([1, 2, 3]);
  });

  it('cada pedido cai em uma só seção: travado > pendente > prioridade > fila', () => {
    const o = montarOrdemDoDia(
      [
        base({ numero: 1, prioridadeExtrema: true, producaoIniciadaEm: '2026-11-24', trava: { motivo: 'x', desde: '2026-11-24', quemLibera: 'Lopez', liberado: false } }),
        base({ numero: 2, prioridadeExtrema: true, producaoIniciadaEm: '2026-11-24' }),
        base({ numero: 3, prioridadeExtrema: true }),
        base({ numero: 4 }),
      ],
      { data: DIA },
    );
    expect(o.travados.map((l) => l.pedido.numero)).toEqual([1]);
    expect(o.pendentes.map((l) => l.pedido.numero)).toEqual([2]);
    expect(o.prioridade.map((l) => l.pedido.numero)).toEqual([3]);
    expect(o.fila.map((l) => l.pedido.numero)).toEqual([4]);
  });

  it('trava já liberada não segura o pedido', () => {
    const o = montarOrdemDoDia(
      [base({ trava: { motivo: 'x', desde: '2026-11-24', quemLibera: 'Lopez', liberado: true } })],
      { data: DIA },
    );
    expect(o.travados).toHaveLength(0);
    expect(o.fila).toHaveLength(1);
  });

  it('só é pendente de ontem o que começou antes do dia da folha', () => {
    const o = montarOrdemDoDia([base({ producaoIniciadaEm: DIA })], { data: DIA });
    expect(o.pendentes).toHaveLength(0);
    expect(o.bloqueiaPedidosNovos).toBe(false);
  });

  it('monta "o que é" e "próximo passo" quando o pedido não tem texto', () => {
    const o = montarOrdemDoDia([base({ quantidade: 80, tipoServico: 'adesivagem', etapaAtual: 4 })], { data: DIA });
    expect(o.fila[0].oQueE).toBe('80 peças, adesivagem');
    expect(o.fila[0].etapa).toBe('4. Montar gabarito');
    expect(o.fila[0].proximoPasso).toBe('Usar o da biblioteca ou montar e cadastrar com foto');
  });

  it('usa o gerente do dia quando informado', () => {
    expect(montarOrdemDoDia([], { data: DIA, gerenteDoDia: '  Ana ' }).gerenteDoDia).toBe('Ana');
    expect(montarOrdemDoDia([], { data: DIA, gerenteDoDia: '' }).gerenteDoDia).toBeNull();
  });
});
