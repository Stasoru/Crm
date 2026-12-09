import { describe, expect, it } from 'vitest';
import {
  abrirTrava,
  ErroTrava,
  formatarDuracao,
  liberarDiaAnterior,
  liberarTrava,
  painelDeTravas,
  pedidoTravado,
  podeSairDaEtapa1,
  quemPodeLiberar,
  registrarAviso,
  situacaoDiaAnterior,
  travaParaOrdemDoDia,
  type Etapa,
  type OrdemDoDia,
  type PedidoTravavel,
} from './index.js';

const pedido = (id: number, etapaAtual: Etapa, concluido = false): PedidoTravavel => ({
  id,
  etapaAtual,
  concluido,
});
const T0 = '2026-12-09T11:00:00.000Z';
const T1 = '2026-12-09T13:15:00.000Z';

describe('trava de peça com defeito sem reposição (etapa 3)', () => {
  const abrir = () =>
    abrirTrava({ id: 't1', pedido: pedido(10, 3), tipo: 'defeito_sem_reposicao', descricao: '3 canecas amassadas', agora: T0 });

  it('avisa os três proprietários ao abrir', () => {
    const t = abrir();
    expect(t.etapa).toBe(3);
    expect(t.avisados.map((a) => a.pessoa)).toEqual(['Evandro', 'Wandersson', 'Cassirlane']);
    expect(t.avisados.every((a) => a.em === T0)).toBe(true);
    expect(pedidoTravado(10, [t])).toBe(true);
  });

  it('só abre na etapa 3', () => {
    expect(() =>
      abrirTrava({ id: 't', pedido: pedido(10, 4), tipo: 'defeito_sem_reposicao', descricao: 'x', agora: T0 }),
    ).toThrow(ErroTrava);
  });

  it('não abre duas vezes a mesma trava', () => {
    const t = abrir();
    expect(() =>
      abrirTrava({ id: 't2', pedido: pedido(10, 3), tipo: 'defeito_sem_reposicao', descricao: 'x', agora: T0, travasDoPedido: [t] }),
    ).toThrow('já tem essa trava');
  });

  it('qualquer proprietário libera, com motivo e decisão; Lopez não', () => {
    const t = abrir();
    expect(() => liberarTrava(t, { por: 'Lopez', motivo: 'ok', agora: T1, decisaoDefeito: 'seguir_com_menos_pecas' })).toThrow(
      'não pode liberar',
    );
    expect(() => liberarTrava(t, { por: 'Wandersson', motivo: 'ok', agora: T1 })).toThrow('menos peças');
    expect(() => liberarTrava(t, { por: 'Wandersson', motivo: ' ', agora: T1, decisaoDefeito: 'aguardar_reposicao' })).toThrow(
      'motivo',
    );
    const liberada = liberarTrava(t, {
      por: 'Wandersson',
      motivo: 'Cliente aceita 97 peças',
      agora: T1,
      decisaoDefeito: 'seguir_com_menos_pecas',
    });
    expect(liberada.liberacao).toEqual({
      por: 'Wandersson',
      em: T1,
      motivo: 'Cliente aceita 97 peças',
      decisaoDefeito: 'seguir_com_menos_pecas',
    });
    expect(pedidoTravado(10, [liberada])).toBe(false);
    expect(() =>
      liberarTrava(liberada, { por: 'Evandro', motivo: 'de novo', agora: T1, decisaoDefeito: 'aguardar_reposicao' }),
    ).toThrow('já liberada');
  });
});

describe('trava de logo difícil de vetorizar (etapa 1)', () => {
  it('só Lopez libera', () => {
    const t = abrirTrava({ id: 't', pedido: pedido(11, 1), tipo: 'logo_dificil', descricao: 'Logo em JPG borrado', agora: T0 });
    expect(quemPodeLiberar(t)).toEqual(['Lopez']);
    expect(t.avisados).toEqual([{ pessoa: 'Lopez', em: T0 }]);
    expect(() => liberarTrava(t, { por: 'Evandro', motivo: 'ok', agora: T1 })).toThrow(ErroTrava);
    expect(liberarTrava(t, { por: 'Lopez', motivo: 'Vetor anexado', agora: T1 }).liberacao?.por).toBe('Lopez');
  });

  it('não abre fora da etapa 1', () => {
    expect(() => abrirTrava({ id: 't', pedido: pedido(11, 2), tipo: 'logo_dificil', descricao: 'x', agora: T0 })).toThrow(
      'etapa 1',
    );
  });
});

describe('trava de cliente sem resposta (etapa 7)', () => {
  const abrir = () =>
    abrirTrava({
      id: 't',
      pedido: pedido(12, 7),
      tipo: 'cliente_sem_resposta',
      descricao: 'Foto enviada às 9h, sem resposta',
      agora: T0,
      validouProvaPiloto: 'Cassirlane',
    });

  it('exige saber quem validou a prova piloto', () => {
    expect(() =>
      abrirTrava({ id: 't', pedido: pedido(12, 7), tipo: 'cliente_sem_resposta', descricao: 'x', agora: T0 }),
    ).toThrow('validou a prova piloto');
  });

  it('só o proprietário que validou a prova piloto libera, e só se ficou igual ao mockup', () => {
    const t = abrir();
    expect(t.avisados).toEqual([{ pessoa: 'Cassirlane', em: T0 }]);
    expect(() => liberarTrava(t, { por: 'Evandro', motivo: 'ok', agora: T1, pecaIgualAoMockup: true })).toThrow(
      'não pode liberar',
    );
    expect(() => liberarTrava(t, { por: 'Cassirlane', motivo: 'ok', agora: T1, pecaIgualAoMockup: false })).toThrow(
      'igual ao mockup',
    );
    expect(() => liberarTrava(t, { por: 'Cassirlane', motivo: 'ok', agora: T1 })).toThrow('igual ao mockup');
    const ok = liberarTrava(t, { por: 'Cassirlane', motivo: 'Igual ao mockup', agora: T1, pecaIgualAoMockup: true });
    expect(ok.liberacao?.por).toBe('Cassirlane');
  });
});

describe('painel: tempo parado e quem foi avisado', () => {
  it('formata durações', () => {
    expect(formatarDuracao(0)).toBe('0 min');
    expect(formatarDuracao(45 * 60_000)).toBe('45 min');
    expect(formatarDuracao(3 * 3_600_000)).toBe('3 h');
    expect(formatarDuracao(135 * 60_000)).toBe('2 h 15 min');
    expect(formatarDuracao(52 * 3_600_000)).toBe('2 d 4 h');
  });

  it('lista só abertas, da mais antiga para a mais nova, com o último aviso de cada pessoa', () => {
    const antiga = abrirTrava({ id: 'a', pedido: pedido(1, 1), tipo: 'logo_dificil', descricao: 'logo', agora: '2026-12-09T08:00:00.000Z' });
    let nova = abrirTrava({ id: 'b', pedido: pedido(2, 3), tipo: 'defeito_sem_reposicao', descricao: 'riscado', agora: T0 });
    nova = registrarAviso(nova, 'Evandro', '2026-12-09T12:30:00.000Z');
    const liberada = liberarTrava(
      abrirTrava({ id: 'c', pedido: pedido(3, 1), tipo: 'logo_dificil', descricao: 'x', agora: T0 }),
      { por: 'Lopez', motivo: 'feito', agora: T1 },
    );

    const painel = painelDeTravas([nova, liberada, antiga], T1);
    expect(painel.map((l) => l.travaId)).toEqual(['a', 'b']);
    expect(painel[0].paradoHa).toBe('5 h 15 min');
    expect(painel[1].paradoHa).toBe('2 h 15 min');
    expect(painel[1].ultimoAvisoHa).toBe('45 min');
    expect(painel[1].avisados).toEqual([
      { pessoa: 'Evandro', em: '2026-12-09T12:30:00.000Z' },
      { pessoa: 'Wandersson', em: T0 },
      { pessoa: 'Cassirlane', em: T0 },
    ]);
  });

  it('converte para a seção Travados da Ordem do Dia', () => {
    const t = abrirTrava({ id: 'a', pedido: pedido(1, 1), tipo: 'logo_dificil', descricao: 'JPG borrado', agora: T0 });
    expect(travaParaOrdemDoDia(t)).toEqual({
      motivo: 'Logo difícil de vetorizar: JPG borrado',
      desde: '2026-12-09',
      quemLibera: 'Lopez',
      liberado: false,
    });
  });
});

describe('trava do dia anterior', () => {
  const ordens: OrdemDoDia[] = [
    { dia: '2026-12-04', pedidoIds: [1] },
    { dia: '2026-12-08', pedidoIds: [2, 3] },
    { dia: '2026-12-09', pedidoIds: [2, 4] },
  ];
  const hoje = '2026-12-09';

  it('bloqueia pedido novo de sair da etapa 1 se sobrou pedido da Ordem de ontem', () => {
    const pedidos = [pedido(1, 5), pedido(2, 8), pedido(3, 8, true), pedido(4, 1)];
    const s = situacaoDiaAnterior(ordens, pedidos, [], hoje);
    expect(s.bloqueado).toBe(true);
    expect(s.pendentes.map((p) => p.id)).toEqual([2]); // pedido 1 é de outra Ordem
    const r = podeSairDaEtapa1(pedido(4, 1), s);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toContain('1 pedido de ontem');
  });

  it('pendentes de ontem e pedidos em outras etapas seguem normalmente', () => {
    const pedidos = [pedido(2, 1), pedido(3, 6)];
    const s = situacaoDiaAnterior(ordens, pedidos, [], hoje);
    expect(s.bloqueado).toBe(true);
    expect(podeSairDaEtapa1(pedido(2, 1), s).permitido).toBe(true);
    expect(podeSairDaEtapa1(pedido(9, 4), s).permitido).toBe(true);
  });

  it('não bloqueia quando a Ordem de ontem terminou a etapa 8', () => {
    const pedidos = [pedido(2, 8, true), pedido(3, 8, true), pedido(4, 1)];
    const s = situacaoDiaAnterior(ordens, pedidos, [], hoje);
    expect(s.bloqueado).toBe(false);
    expect(podeSairDaEtapa1(pedido(4, 1), s).permitido).toBe(true);
  });

  it('usa a última Ordem antes de hoje (segunda olha a sexta)', () => {
    const s = situacaoDiaAnterior([{ dia: '2026-12-04', pedidoIds: [1] }], [pedido(1, 7)], [], '2026-12-07');
    expect(s.bloqueado).toBe(true);
  });

  it('sem Ordem anterior não bloqueia', () => {
    expect(situacaoDiaAnterior([], [pedido(1, 1)], [], hoje).bloqueado).toBe(false);
  });

  it('proprietário libera com motivo, e fica registrado quem e quando, só para hoje', () => {
    const pedidos = [pedido(3, 8), pedido(4, 1)];
    expect(() => liberarDiaAnterior([], { por: 'Lopez', motivo: 'x', agora: T0, hoje })).toThrow('Só um proprietário');
    expect(() => liberarDiaAnterior([], { por: 'Evandro', motivo: '', agora: T0, hoje })).toThrow('motivo');

    const lib = liberarDiaAnterior([], { por: 'Evandro', motivo: 'Pedido urgente de cliente grande', agora: T0, hoje });
    expect(lib).toEqual({ dia: hoje, por: 'Evandro', em: T0, motivo: 'Pedido urgente de cliente grande' });
    expect(() => liberarDiaAnterior([lib], { por: 'Cassirlane', motivo: 'y', agora: T1, hoje })).toThrow('já foi liberada');

    const s = situacaoDiaAnterior(ordens, pedidos, [lib], hoje);
    expect(s.bloqueado).toBe(false);
    expect(s.pendentes.map((p) => p.id)).toEqual([3]);
    expect(s.liberacao?.por).toBe('Evandro');
    expect(podeSairDaEtapa1(pedido(4, 1), s).permitido).toBe(true);

    // No dia seguinte a liberação não vale mais.
    const amanha = situacaoDiaAnterior([...ordens, { dia: '2026-12-10', pedidoIds: [] }], [pedido(2, 8), pedido(4, 1)], [lib], '2026-12-10');
    expect(amanha.bloqueado).toBe(true);
  });
});
