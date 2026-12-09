import {
  PROPRIETARIOS,
  VETORIZADOR,
  type Aviso,
  type DecisaoDefeito,
  type Etapa,
  type ISO,
  type Pessoa,
  type PedidoTravavel,
  type Proprietario,
  type TipoTrava,
  type Trava,
} from './tipos.js';

export class ErroTrava extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroTrava';
  }
}

/** Em qual etapa cada trava pode acontecer. */
export const ETAPA_DA_TRAVA: Record<TipoTrava, Etapa> = {
  logo_dificil: 1,
  defeito_sem_reposicao: 3,
  cliente_sem_resposta: 7,
};

export const NOME_DA_TRAVA: Record<TipoTrava, string> = {
  logo_dificil: 'Logo difícil de vetorizar',
  defeito_sem_reposicao: 'Peça com defeito sem reposição',
  cliente_sem_resposta: 'Cliente não responde a aprovação',
};

export function ehProprietario(pessoa: string): pessoa is Proprietario {
  return (PROPRIETARIOS as readonly string[]).includes(pessoa);
}

/** Quem pode liberar cada trava. */
export function quemPodeLiberar(trava: Pick<Trava, 'tipo' | 'validouProvaPiloto'>): Pessoa[] {
  switch (trava.tipo) {
    case 'defeito_sem_reposicao':
      return [...PROPRIETARIOS];
    case 'logo_dificil':
      return [VETORIZADOR];
    case 'cliente_sem_resposta':
      return trava.validouProvaPiloto ? [trava.validouProvaPiloto] : [];
  }
}

export interface AbrirTravaEntrada {
  id: string;
  pedido: PedidoTravavel;
  tipo: TipoTrava;
  descricao: string;
  agora: ISO;
  /** Obrigatório para cliente_sem_resposta. */
  validouProvaPiloto?: Proprietario;
  /** Travas já existentes do pedido, para não abrir duas iguais. */
  travasDoPedido?: Trava[];
}

/**
 * Trava o pedido. Quem pode liberar já entra como avisado, com o horário
 * de abertura, para o painel mostrar desde o primeiro minuto quem foi chamado.
 */
export function abrirTrava(e: AbrirTravaEntrada): Trava {
  const etapa = ETAPA_DA_TRAVA[e.tipo];
  if (e.pedido.concluido) {
    throw new ErroTrava('Pedido já concluído não pode ser travado.');
  }
  if (e.pedido.etapaAtual !== etapa) {
    throw new ErroTrava(
      `"${NOME_DA_TRAVA[e.tipo]}" só acontece na etapa ${etapa}; o pedido está na etapa ${e.pedido.etapaAtual}.`,
    );
  }
  if (!e.descricao.trim()) {
    throw new ErroTrava('Descreva o que aconteceu para abrir a trava.');
  }
  if (e.tipo === 'cliente_sem_resposta' && !e.validouProvaPiloto) {
    throw new ErroTrava('Informe qual proprietário validou a prova piloto.');
  }
  if (e.validouProvaPiloto && !ehProprietario(e.validouProvaPiloto)) {
    throw new ErroTrava(`${e.validouProvaPiloto} não é proprietário.`);
  }
  const jaAberta = (e.travasDoPedido ?? []).find(
    (t) => t.pedidoId === e.pedido.id && t.tipo === e.tipo && !t.liberacao,
  );
  if (jaAberta) {
    throw new ErroTrava('Esse pedido já tem essa trava aberta.');
  }

  const trava: Trava = {
    id: e.id,
    pedidoId: e.pedido.id,
    tipo: e.tipo,
    etapa,
    abertaEm: e.agora,
    descricao: e.descricao.trim(),
    avisados: [],
    ...(e.tipo === 'cliente_sem_resposta' ? { validouProvaPiloto: e.validouProvaPiloto } : {}),
  };
  trava.avisados = quemPodeLiberar(trava).map((pessoa) => ({ pessoa, em: e.agora }));
  return trava;
}

/** Registra um novo aviso (ex.: cobrou de novo pelo WhatsApp). */
export function registrarAviso(trava: Trava, pessoa: Pessoa, agora: ISO): Trava {
  if (trava.liberacao) throw new ErroTrava('Trava já liberada.');
  const aviso: Aviso = { pessoa, em: agora };
  return { ...trava, avisados: [...trava.avisados, aviso] };
}

export interface LiberarTravaEntrada {
  por: Pessoa;
  motivo: string;
  agora: ISO;
  /** Trava de defeito: seguir com menos peças ou seguir aguardando reposição. */
  decisaoDefeito?: DecisaoDefeito;
  /** Trava de cliente sem resposta: a peça ficou igual ao mockup? */
  pecaIgualAoMockup?: boolean;
}

export function liberarTrava(trava: Trava, e: LiberarTravaEntrada): Trava {
  if (trava.liberacao) throw new ErroTrava('Trava já liberada.');
  const podem = quemPodeLiberar(trava);
  if (!podem.includes(e.por)) {
    throw new ErroTrava(`${e.por} não pode liberar esta trava. Quem libera: ${podem.join(', ')}.`);
  }
  if (!e.motivo.trim()) throw new ErroTrava('Informe o motivo da liberação.');
  if (trava.tipo === 'defeito_sem_reposicao' && !e.decisaoDefeito) {
    throw new ErroTrava('Escolha: seguir com menos peças ou seguir aguardando reposição.');
  }
  if (trava.tipo === 'cliente_sem_resposta' && e.pecaIgualAoMockup !== true) {
    throw new ErroTrava('Só dá para seguir sem o cliente se a peça ficou igual ao mockup.');
  }
  return {
    ...trava,
    liberacao: {
      por: e.por,
      em: e.agora,
      motivo: e.motivo.trim(),
      ...(trava.tipo === 'defeito_sem_reposicao' ? { decisaoDefeito: e.decisaoDefeito } : {}),
    },
  };
}

export function travasAbertas(travas: Trava[], pedidoId?: number): Trava[] {
  return travas.filter((t) => !t.liberacao && (pedidoId === undefined || t.pedidoId === pedidoId));
}

export function pedidoTravado(pedidoId: number, travas: Trava[]): boolean {
  return travasAbertas(travas, pedidoId).length > 0;
}
