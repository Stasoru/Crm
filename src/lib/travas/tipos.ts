/**
 * Tipos das travas da produção.
 *
 * Regra de domínio pura: sem framework e sem banco. O pedido é descrito só
 * pelos campos que as travas precisam, de forma compatível com o tipo Pedido
 * de src/lib/pedidos/tipos.ts (id number, etapaAtual 1..8, concluido boolean).
 */

export const PROPRIETARIOS = ['Evandro', 'Wandersson', 'Cassirlane'] as const;
export type Proprietario = (typeof PROPRIETARIOS)[number];

/** Lopez vetoriza logos difíceis; não é proprietário para as outras travas. */
export const VETORIZADOR = 'Lopez' as const;
export type Pessoa = Proprietario | typeof VETORIZADOR;

export type Etapa = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Datas e horários sempre em ISO 8601 (ex.: 2026-12-09T08:30:00.000Z). */
export type ISO = string;
/** Dia no formato YYYY-MM-DD, no fuso da fábrica. */
export type Dia = string;

/** Campos do pedido que as travas usam. */
export interface PedidoTravavel {
  id: number;
  etapaAtual: Etapa;
  /** true quando a etapa 8 terminou. */
  concluido: boolean;
}

export type TipoTrava =
  | 'defeito_sem_reposicao' // etapa 3
  | 'logo_dificil' // etapa 1
  | 'cliente_sem_resposta'; // etapa 7

export interface Aviso {
  pessoa: Pessoa;
  em: ISO;
}

/** Para a trava de defeito: o dono decide seguir com menos peças ou aguardar. */
export type DecisaoDefeito = 'seguir_com_menos_pecas' | 'aguardar_reposicao';

export interface Liberacao {
  por: Pessoa;
  em: ISO;
  motivo: string;
  decisaoDefeito?: DecisaoDefeito;
}

export interface Trava {
  id: string;
  pedidoId: number;
  tipo: TipoTrava;
  etapa: Etapa;
  abertaEm: ISO;
  /** O que aconteceu, escrito por quem abriu (ex.: "3 canecas amassadas"). */
  descricao: string;
  /** Só na trava de cliente sem resposta: quem validou a prova piloto. */
  validouProvaPiloto?: Proprietario;
  /** Quem foi avisado e quando. O primeiro aviso é feito ao abrir a trava. */
  avisados: Aviso[];
  liberacao?: Liberacao;
}

/** Pedidos de uma Ordem do Dia. */
export interface OrdemDoDia {
  dia: Dia;
  pedidoIds: number[];
}

/** Liberação da trava do dia anterior, válida só no dia em que foi dada. */
export interface LiberacaoDiaAnterior {
  dia: Dia;
  por: Proprietario;
  em: ISO;
  motivo: string;
}
