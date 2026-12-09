/**
 * Dados de pedido que a Ordem do Dia lê.
 *
 * É um subconjunto do Pedido do app (src/lib/pedidos) mais alguns campos
 * opcionais que só a Ordem do Dia usa. Qualquer objeto com esses campos
 * serve, então o Pedido completo pode ser passado direto.
 */
export type TipoServico = 'gravacao' | 'adesivagem';

export interface Trava {
  /** Por que travou, ex.: "12 copos com defeito, sem reposição". */
  motivo: string;
  /** Data em que travou, "YYYY-MM-DD". */
  desde: string;
  /** Quem pode liberar, ex.: "Um proprietário" ou "Lopez". */
  quemLibera: string;
  liberado: boolean;
}

export interface PedidoOrdem {
  numero: string | number;
  cliente: string;
  quantidade: number;
  /** Prazo de entrega, "YYYY-MM-DD". */
  prazo: string;
  tipoServico?: TipoServico;
  maquina?: string | null;
  /** 1 a 8. */
  etapaAtual: number;
  concluido: boolean;

  /** Texto livre do que é o pedido, ex.: "300 canetas, gravação laser". */
  descricao?: string | null;
  /** Próximo passo combinado para o pedido. */
  proximoPasso?: string | null;
  /** Pedido-surpresa ou venda de última hora de valor alto. */
  prioridadeExtrema?: boolean;
  /**
   * Dia em que o pedido começou a andar na produção, "YYYY-MM-DD".
   * Se for antes do dia da folha e o pedido não terminou, é pendente de ontem.
   * No app vem de producaoIniciadaEm() em src/lib/pedidos/fluxo.ts.
   */
  producaoIniciadaEm?: string | null;
  /** Peças já produzidas, para calcular o que falta. */
  quantidadeProduzida?: number | null;
  /** Trava aberta do pedido (travaParaOrdemDoDia() em src/lib/travas). */
  trava?: Trava | null;
}

export interface LinhaPendente {
  pedido: PedidoOrdem;
  oQueE: string;
  etapa: string;
  oQueFalta: string;
}

export interface LinhaFila {
  ordem: number;
  pedido: PedidoOrdem;
  oQueE: string;
  etapa: string;
  proximoPasso: string;
  entrega: string;
}

export interface LinhaTravado {
  pedido: PedidoOrdem;
  motivo: string;
  desde: string;
  quemLibera: string;
}

export interface OrdemDoDia {
  /** "YYYY-MM-DD" */
  data: string;
  /** Ex.: "quarta, 25/11/2026" */
  dataPorExtenso: string;
  gerenteDoDia: string | null;
  contadores: {
    pendentes: number;
    prioridade: number;
    fila: number;
    travados: number;
  };
  /** Verdadeiro quando há pendência de ontem: nenhum pedido novo começa. */
  bloqueiaPedidosNovos: boolean;
  pendentes: LinhaPendente[];
  prioridade: LinhaFila[];
  fila: LinhaFila[];
  travados: LinhaTravado[];
}
