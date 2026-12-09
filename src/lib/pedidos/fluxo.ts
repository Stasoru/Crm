import { ETAPAS, MAQUINAS, etapaPorNumero, type ItemChecklist } from './etapas';
import { NUMERO_DE_ETAPAS, type NovoPedido, type Pedido } from './tipos';

/** Erro de regra de negócio: a mensagem é mostrada ao usuário. */
export class ErroFluxo extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroFluxo';
  }
}

/** Itens do checklist que valem para este pedido nesta etapa. */
export function itensDaEtapa(pedido: Pick<Pedido, 'logoComVetor' | 'tipoServico'>, etapa: number): ItemChecklist[] {
  return etapaPorNumero(etapa).itens.filter((item) => !item.aplicaSe || item.aplicaSe(pedido));
}

/** Itens que ainda faltam marcar na etapa atual para o pedido poder avançar. */
export function itensPendentes(pedido: Pedido): ItemChecklist[] {
  const etapa = etapaPorNumero(pedido.etapaAtual);
  const itens = itensDaEtapa(pedido, etapa.numero);
  const marcados = new Set(pedido.marcas[etapa.numero] ?? []);
  if (etapa.regra === 'qualquer') {
    return itens.some((i) => marcados.has(i.id)) ? [] : itens;
  }
  return itens.filter((i) => !marcados.has(i.id));
}

export function podeAvancar(pedido: Pedido): boolean {
  return !pedido.concluido && itensPendentes(pedido).length === 0;
}

/** Marca ou desmarca um item do checklist. Só a etapa atual pode ser alterada. */
export function marcarItem(pedido: Pedido, etapa: number, itemId: string, marcado: boolean, agora = new Date()): Pedido {
  if (pedido.concluido) throw new ErroFluxo('Pedido já concluído: o checklist não pode mais ser alterado.');
  if (etapa !== pedido.etapaAtual) {
    throw new ErroFluxo(`Só é possível marcar itens da etapa atual (${pedido.etapaAtual}).`);
  }
  const item = itensDaEtapa(pedido, etapa).find((i) => i.id === itemId);
  if (!item) throw new ErroFluxo(`Item "${itemId}" não existe na etapa ${etapa} deste pedido.`);

  const atuais = new Set(pedido.marcas[etapa] ?? []);
  if (marcado) atuais.add(itemId);
  else atuais.delete(itemId);

  return {
    ...pedido,
    marcas: { ...pedido.marcas, [etapa]: [...atuais] },
    atualizadoEm: agora.toISOString(),
  };
}

/** Passa o pedido para a próxima etapa (ou conclui, se estiver na 8). Exige o checklist completo. */
export function avancar(pedido: Pedido, agora = new Date()): Pedido {
  if (pedido.concluido) throw new ErroFluxo('Pedido já concluído.');
  const pendentes = itensPendentes(pedido);
  if (pendentes.length > 0) {
    const etapa = etapaPorNumero(pedido.etapaAtual);
    const lista = pendentes.map((i) => `"${i.texto}"`).join(', ');
    const msg =
      etapa.regra === 'qualquer'
        ? `Marque uma das opções da etapa ${etapa.numero} (${etapa.nome}) antes de avançar.`
        : `Faltam itens da etapa ${etapa.numero} (${etapa.nome}): ${lista}.`;
    throw new ErroFluxo(msg);
  }
  const iso = agora.toISOString();
  const etapasConcluidas = [...pedido.etapasConcluidas, { etapa: pedido.etapaAtual, concluidaEm: iso }];
  if (pedido.etapaAtual === NUMERO_DE_ETAPAS) {
    return { ...pedido, concluido: true, etapasConcluidas, atualizadoEm: iso };
  }
  return { ...pedido, etapaAtual: pedido.etapaAtual + 1, etapasConcluidas, atualizadoEm: iso };
}

const PRAZO_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Valida e normaliza os dados de um novo pedido. Lança ErroFluxo com todas as falhas. */
export function validarNovoPedido(dados: unknown): NovoPedido {
  const d = (dados ?? {}) as Record<string, unknown>;
  const erros: string[] = [];
  const texto = (campo: string, rotulo: string) => {
    const v = typeof d[campo] === 'string' ? (d[campo] as string).trim() : '';
    if (!v) erros.push(`${rotulo} é obrigatório.`);
    return v;
  };

  const numero = texto('numero', 'Número do pedido');
  const cliente = texto('cliente', 'Cliente');
  const pvNumero = texto('pvNumero', 'Número do PV');

  const quantidade = Number(d.quantidade);
  if (!Number.isInteger(quantidade) || quantidade <= 0) erros.push('Quantidade deve ser um número inteiro maior que zero.');

  const prazo = typeof d.prazo === 'string' ? d.prazo : '';
  if (!PRAZO_RE.test(prazo) || Number.isNaN(Date.parse(`${prazo}T00:00:00Z`))) {
    erros.push('Prazo deve ser uma data válida (AAAA-MM-DD).');
  }

  const tipoServico = d.tipoServico;
  if (tipoServico !== 'gravacao' && tipoServico !== 'adesivagem') {
    erros.push('Tipo de serviço deve ser gravação ou adesivagem.');
  }

  if (typeof d.logoComVetor !== 'boolean') erros.push('Informe se a logo é com ou sem vetor.');

  let maquina: string | null = null;
  if (d.maquina !== undefined && d.maquina !== null && d.maquina !== '') {
    if (typeof d.maquina !== 'string' || !(MAQUINAS as readonly string[]).includes(d.maquina)) {
      erros.push(`Máquina inválida. Opções: ${MAQUINAS.join(', ')}.`);
    } else {
      maquina = d.maquina;
    }
  }

  const descricao = typeof d.descricao === 'string' ? d.descricao.trim() : '';
  if (d.prioridadeExtrema !== undefined && typeof d.prioridadeExtrema !== 'boolean') {
    erros.push('Prioridade extrema deve ser sim ou não.');
  }
  const prioridadeExtrema = d.prioridadeExtrema === true;

  if (erros.length) throw new ErroFluxo(erros.join(' '));
  return {
    numero,
    cliente,
    pvNumero,
    quantidade,
    prazo,
    tipoServico: tipoServico as NovoPedido['tipoServico'],
    logoComVetor: d.logoComVetor as boolean,
    maquina,
    descricao,
    prioridadeExtrema,
  };
}

/** Ordem de ataque: prioridade extrema primeiro, depois o prazo mais próximo, depois o número. */
export function ordenarPorPrazo<T extends Pick<Pedido, 'prazo' | 'numero'> & { prioridadeExtrema?: boolean }>(
  pedidos: T[],
): T[] {
  return [...pedidos].sort(
    (a, b) =>
      Number(!!b.prioridadeExtrema) - Number(!!a.prioridadeExtrema) ||
      a.prazo.localeCompare(b.prazo) ||
      a.numero.localeCompare(b.numero, 'pt-BR', { numeric: true }),
  );
}

export const FUSO_PADRAO = 'America/Sao_Paulo';

/** Data local (YYYY-MM-DD) de um instante ISO, no fuso da fábrica. */
export function dataLocal(iso: string, fuso = FUSO_PADRAO): string {
  // en-CA formata como YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(iso),
  );
}

/** Data local (YYYY-MM-DD) em que o pedido saiu da etapa 1, ou null se ainda não saiu. */
export function producaoIniciadaEm(pedido: Pick<Pedido, 'etapasConcluidas'>, fuso = FUSO_PADRAO): string | null {
  const saida = pedido.etapasConcluidas.find((e) => e.etapa === 1);
  return saida ? dataLocal(saida.concluidaEm, fuso) : null;
}

export { ETAPAS };
