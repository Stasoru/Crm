import { dataPorExtenso, diaMes } from './datas.ts';
import { proximoPassoPadrao, rotuloEtapa } from './etapas.ts';
import type { LinhaFila, OrdemDoDia, PedidoOrdem } from './tipos.ts';

const SERVICO: Record<string, string> = {
  gravacao: 'gravação',
  adesivagem: 'adesivagem',
};

export function oQueE(p: PedidoOrdem): string {
  if (p.descricao) return p.descricao;
  const servico = p.tipoServico ? `, ${SERVICO[p.tipoServico] ?? p.tipoServico}` : '';
  return `${p.quantidade} peças${servico}`;
}

function oQueFalta(p: PedidoOrdem): string {
  if (p.proximoPasso) return p.proximoPasso;
  if (p.quantidadeProduzida != null) {
    const falta = Math.max(p.quantidade - p.quantidadeProduzida, 0);
    return `Produzir ${falta} peças restantes`;
  }
  return 'Terminar a produção';
}

function estaTravado(p: PedidoOrdem): boolean {
  return !!p.trava && !p.trava.liberado;
}

/** Ficou de ontem: começou antes do dia da folha e não terminou. */
function ehPendenteDeOntem(p: PedidoOrdem, data: string): boolean {
  return !!p.producaoIniciadaEm && p.producaoIniciadaEm < data;
}

/** Por prazo de entrega; empate pelo número do pedido. */
function porPrazo(a: PedidoOrdem, b: PedidoOrdem): number {
  if (a.prazo !== b.prazo) return a.prazo < b.prazo ? -1 : 1;
  return String(a.numero).localeCompare(String(b.numero), 'pt-BR', { numeric: true });
}

function linhaFila(p: PedidoOrdem, i: number): LinhaFila {
  return {
    ordem: i + 1,
    pedido: p,
    oQueE: oQueE(p),
    etapa: rotuloEtapa(p.etapaAtual),
    proximoPasso: p.proximoPasso || proximoPassoPadrao(p.etapaAtual),
    entrega: diaMes(p.prazo),
  };
}

export interface OpcoesOrdemDoDia {
  /** Dia da folha, "YYYY-MM-DD". */
  data: string;
  gerenteDoDia?: string | null;
}

/**
 * Separa os pedidos em aberto nas seções da Ordem do Dia.
 *
 * Cada pedido aparece em uma só seção, nesta ordem de precedência:
 * travado > pendente de ontem > prioridade extrema > fila do dia.
 * Pedidos concluídos ficam de fora.
 */
export function montarOrdemDoDia(pedidos: PedidoOrdem[], opcoes: OpcoesOrdemDoDia): OrdemDoDia {
  const { data } = opcoes;
  const abertos = pedidos.filter((p) => !p.concluido);

  const travados = abertos.filter(estaTravado);
  const livres = abertos.filter((p) => !estaTravado(p));
  const pendentes = livres.filter((p) => ehPendenteDeOntem(p, data)).sort(porPrazo);
  const resto = livres.filter((p) => !ehPendenteDeOntem(p, data));
  const prioridade = resto.filter((p) => p.prioridadeExtrema).sort(porPrazo);
  const fila = resto.filter((p) => !p.prioridadeExtrema).sort(porPrazo);

  travados.sort((a, b) => (a.trava!.desde < b.trava!.desde ? -1 : a.trava!.desde > b.trava!.desde ? 1 : porPrazo(a, b)));

  return {
    data,
    dataPorExtenso: dataPorExtenso(data),
    gerenteDoDia: opcoes.gerenteDoDia?.trim() || null,
    contadores: {
      pendentes: pendentes.length,
      prioridade: prioridade.length,
      fila: fila.length,
      travados: travados.length,
    },
    bloqueiaPedidosNovos: pendentes.length > 0,
    pendentes: pendentes.map((p) => ({
      pedido: p,
      oQueE: oQueE(p),
      etapa: rotuloEtapa(p.etapaAtual),
      oQueFalta: oQueFalta(p),
    })),
    prioridade: prioridade.map(linhaFila),
    fila: fila.map(linhaFila),
    travados: travados.map((p) => ({
      pedido: p,
      motivo: p.trava!.motivo,
      desde: diaMes(p.trava!.desde),
      quemLibera: p.trava!.quemLibera,
    })),
  };
}
