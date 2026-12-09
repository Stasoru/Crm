import { ErroTrava, ehProprietario } from './travas.js';
import type {
  Dia,
  ISO,
  LiberacaoDiaAnterior,
  OrdemDoDia,
  PedidoTravavel,
  Proprietario,
} from './tipos.js';

/**
 * A Ordem do Dia "de ontem" é a última emitida antes de hoje. Assim a segunda-feira
 * olha a Ordem de sexta (ou de sábado, se teve produção).
 */
export function ordemAnterior(ordens: OrdemDoDia[], hoje: Dia): OrdemDoDia | undefined {
  return ordens
    .filter((o) => o.dia < hoje)
    .sort((a, b) => (a.dia < b.dia ? 1 : -1))[0];
}

/** Pedidos da Ordem anterior que ainda não terminaram a etapa 8. */
export function pendentesDoDiaAnterior(
  ordens: OrdemDoDia[],
  pedidos: PedidoTravavel[],
  hoje: Dia,
): PedidoTravavel[] {
  const ordem = ordemAnterior(ordens, hoje);
  if (!ordem) return [];
  const ids = new Set(ordem.pedidoIds);
  return pedidos.filter((p) => ids.has(p.id) && !p.concluido);
}

export function liberacaoDeHoje(
  liberacoes: LiberacaoDiaAnterior[],
  hoje: Dia,
): LiberacaoDiaAnterior | undefined {
  return liberacoes.find((l) => l.dia === hoje);
}

export interface SituacaoDiaAnterior {
  /** true quando pedidos novos não podem sair da etapa 1. */
  bloqueado: boolean;
  pendentes: PedidoTravavel[];
  liberacao?: LiberacaoDiaAnterior;
}

export function situacaoDiaAnterior(
  ordens: OrdemDoDia[],
  pedidos: PedidoTravavel[],
  liberacoes: LiberacaoDiaAnterior[],
  hoje: Dia,
): SituacaoDiaAnterior {
  const pendentes = pendentesDoDiaAnterior(ordens, pedidos, hoje);
  const liberacao = liberacaoDeHoje(liberacoes, hoje);
  return {
    bloqueado: pendentes.length > 0 && !liberacao,
    pendentes,
    ...(liberacao ? { liberacao } : {}),
  };
}

export interface PodeSairDaEtapa1 {
  permitido: boolean;
  motivo?: string;
}

/**
 * Só trava pedidos novos saindo da etapa 1. Os pendentes de ontem continuam
 * normalmente, e qualquer pedido em outra etapa também.
 */
export function podeSairDaEtapa1(
  pedido: PedidoTravavel,
  situacao: SituacaoDiaAnterior,
): PodeSairDaEtapa1 {
  if (pedido.etapaAtual !== 1) return { permitido: true };
  if (!situacao.bloqueado) return { permitido: true };
  if (situacao.pendentes.some((p) => p.id === pedido.id)) return { permitido: true };
  const n = situacao.pendentes.length;
  return {
    permitido: false,
    motivo:
      `Trava do dia anterior: ${n} pedido${n > 1 ? 's' : ''} de ontem ainda não terminou a produção. ` +
      'Termine-os ou peça a um proprietário para liberar.',
  };
}

export function liberarDiaAnterior(
  liberacoes: LiberacaoDiaAnterior[],
  e: { por: string; motivo: string; agora: ISO; hoje: Dia },
): LiberacaoDiaAnterior {
  if (!ehProprietario(e.por)) {
    throw new ErroTrava(`${e.por} não pode liberar a trava do dia anterior. Só um proprietário.`);
  }
  if (!e.motivo.trim()) throw new ErroTrava('Informe o motivo da liberação.');
  if (liberacaoDeHoje(liberacoes, e.hoje)) {
    throw new ErroTrava('A trava do dia anterior já foi liberada hoje.');
  }
  return { dia: e.hoje, por: e.por as Proprietario, em: e.agora, motivo: e.motivo.trim() };
}
