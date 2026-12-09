export type TipoServico = 'gravacao' | 'adesivagem';

export const NUMERO_DE_ETAPAS = 8;

/** Uma etapa concluída, com a data em que o pedido saiu dela. */
export interface EtapaConcluida {
  etapa: number;
  concluidaEm: string; // ISO
}

export interface Pedido {
  id: number;
  numero: string;
  cliente: string;
  pvNumero: string;
  quantidade: number;
  prazo: string; // "YYYY-MM-DD"
  tipoServico: TipoServico;
  logoComVetor: boolean;
  maquina: string | null;
  /** O que será feito (texto livre do PV). */
  descricao: string;
  /** Pedido-surpresa / venda de última hora de valor alto: passa na frente de tudo. */
  prioridadeExtrema: boolean;
  /** Etapa em que o pedido está (1..8). Depois de concluir a 8 continua 8 e `concluido` vira true. */
  etapaAtual: number;
  concluido: boolean;
  /** Ids dos itens marcados, por etapa. */
  marcas: Record<number, string[]>;
  etapasConcluidas: EtapaConcluida[];
  criadoEm: string; // ISO
  atualizadoEm: string; // ISO
}

/** Dados que o usuário informa ao cadastrar um pedido. */
export interface NovoPedido {
  numero: string;
  cliente: string;
  pvNumero: string;
  quantidade: number;
  prazo: string;
  tipoServico: TipoServico;
  logoComVetor: boolean;
  maquina?: string | null;
  descricao?: string;
  prioridadeExtrema?: boolean;
}
