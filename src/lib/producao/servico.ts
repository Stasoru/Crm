/**
 * Regras da produção juntas: pedidos + travas + trava do dia anterior + Ordem do Dia.
 * Não conhece banco nem HTTP: recebe uma "loja" (SQLite no servidor, memória no navegador).
 */
import { ETAPAS, MAQUINAS, TIPOS_SERVICO } from '../pedidos/etapas';
import {
  ErroFluxo, avancar, itensDaEtapa, itensPendentes, marcarItem, ordenarPorPrazo,
  podeAvancar, producaoIniciadaEm, validarNovoPedido,
} from '../pedidos/fluxo';
import type { NovoPedido, Pedido } from '../pedidos/tipos';
import {
  ErroTrava, NOME_DA_TRAVA, PROPRIETARIOS, VETORIZADOR, abrirTrava, ETAPA_DA_TRAVA, liberarDiaAnterior,
  liberarTrava, painelDeTravas, podeSairDaEtapa1, quemPodeLiberar, registrarAviso, situacaoDiaAnterior,
  travaParaOrdemDoDia, travasAbertas, type Etapa, type LiberacaoDiaAnterior, type OrdemDoDia as OrdemEmitida,
  type Pessoa, type Proprietario, type TipoTrava, type Trava,
} from '../travas/index.js';
import { hojeEmSaoPaulo, montarOrdemDoDia, renderizarOrdemDoDia, type PedidoOrdem } from '../ordem-do-dia/index.ts';

export interface Loja {
  listar(): Pedido[];
  obter(id: number): Pedido | null;
  criar(dados: NovoPedido, agora?: Date): Pedido;
  salvar(p: Pedido): Pedido;
  listarTravas(): Trava[];
  salvarTrava(t: Trava): void;
  listarOrdens(): OrdemEmitida[];
  salvarOrdem(o: OrdemEmitida): void;
  listarLiberacoes(): LiberacaoDiaAnterior[];
  salvarLiberacao(l: LiberacaoDiaAnterior): void;
}

export class NaoEncontrado extends Error {}
export { ErroFluxo, ErroTrava };

const TIPOS_TRAVA = Object.keys(ETAPA_DA_TRAVA) as TipoTrava[];

export function criarServico(loja: Loja, relogio: () => Date = () => new Date()) {
  const agora = () => relogio().toISOString();
  const hoje = () => hojeEmSaoPaulo(relogio());

  const situacao = () =>
    situacaoDiaAnterior(loja.listarOrdens(), loja.listar() as never, loja.listarLiberacoes(), hoje());

  function buscar(id: number): Pedido {
    const p = loja.obter(id);
    if (!p) throw new NaoEncontrado('Pedido não encontrado.');
    return p;
  }

  function buscarTrava(id: string): Trava {
    const t = loja.listarTravas().find((x) => x.id === id);
    if (!t) throw new NaoEncontrado('Trava não encontrada.');
    return t;
  }

  /** Pedido pronto para a tela: checklist da etapa, travas abertas e bloqueio do dia anterior. */
  function paraTela(p: Pedido, travas = loja.listarTravas(), sit = situacao()) {
    const marcados = new Set(p.marcas[p.etapaAtual] ?? []);
    const abertas = travasAbertas(travas, p.id).map((t) => ({ ...t, nome: NOME_DA_TRAVA[t.tipo], quemLibera: quemPodeLiberar(t) }));
    const bloqueio = p.concluido ? { permitido: true } : podeSairDaEtapa1(p as never, sit);
    return {
      ...p,
      checklist: itensDaEtapa(p, p.etapaAtual).map((i) => ({ id: i.id, texto: i.texto, marcado: marcados.has(i.id) })),
      pendentes: p.concluido ? 0 : itensPendentes(p).length,
      podeAvancar: podeAvancar(p) && abertas.length === 0 && bloqueio.permitido,
      travas: abertas,
      bloqueioDiaAnterior: bloqueio.permitido ? null : bloqueio.motivo,
      travasPossiveis: p.concluido ? [] : TIPOS_TRAVA.filter((t) => ETAPA_DA_TRAVA[t] === p.etapaAtual).map((tipo) => ({ tipo, nome: NOME_DA_TRAVA[tipo] })),
      pendenteDeOntem: sit.pendentes.some((x) => x.id === p.id),
    };
  }

  return {
    hoje,
    config() {
      return {
        etapas: ETAPAS.map(({ numero, nome, quemFaz, regra, itens }) => ({
          numero, nome, quemFaz, regra,
          itens: itens.map(({ id, texto, aplicaSe }) => ({ id, texto, condicional: !!aplicaSe })),
        })),
        maquinas: MAQUINAS,
        tiposServico: TIPOS_SERVICO,
        proprietarios: PROPRIETARIOS,
        vetorizador: VETORIZADOR,
      };
    },

    listar() {
      const travas = loja.listarTravas();
      const sit = situacao();
      return ordenarPorPrazo(loja.listar()).map((p) => paraTela(p, travas, sit));
    },

    obter: (id: number) => paraTela(buscar(id)),
    criar: (dados: unknown) => paraTela(loja.criar(validarNovoPedido(dados), relogio())),

    definirMaquina(id: number, maquina: string | null) {
      const p = buscar(id);
      if (maquina !== null && !(MAQUINAS as readonly string[]).includes(maquina)) {
        throw new ErroFluxo(`Máquina inválida. Opções: ${MAQUINAS.join(', ')}.`);
      }
      return paraTela(loja.salvar({ ...p, maquina, atualizadoEm: agora() }));
    },

    marcar(id: number, etapa: number | undefined, itemId: unknown, marcado: unknown) {
      if (typeof itemId !== 'string' || typeof marcado !== 'boolean') {
        throw new ErroFluxo('Informe itemId (texto) e marcado (verdadeiro ou falso).');
      }
      const p = buscar(id);
      return paraTela(loja.salvar(marcarItem(p, etapa === undefined ? p.etapaAtual : Number(etapa), itemId, marcado, relogio())));
    },

    avancar(id: number) {
      const p = buscar(id);
      const abertas = travasAbertas(loja.listarTravas(), id);
      if (abertas.length) {
        throw new ErroFluxo(`Pedido travado: ${NOME_DA_TRAVA[abertas[0].tipo]}. Quem libera: ${quemPodeLiberar(abertas[0]).join(', ')}.`);
      }
      const b = podeSairDaEtapa1(p as never, situacao());
      if (!b.permitido) throw new ErroFluxo(b.motivo!);
      return paraTela(loja.salvar(avancar(p, relogio())));
    },

    /* ---------- Travas ---------- */
    travar(id: number, dados: { tipo?: unknown; descricao?: unknown; validouProvaPiloto?: unknown }) {
      const p = buscar(id);
      if (!TIPOS_TRAVA.includes(dados.tipo as TipoTrava)) throw new ErroTrava('Tipo de trava inválido.');
      const trava = abrirTrava({
        id: `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        pedido: { id: p.id, etapaAtual: p.etapaAtual as Etapa, concluido: p.concluido },
        tipo: dados.tipo as TipoTrava,
        descricao: String(dados.descricao ?? ''),
        agora: agora(),
        validouProvaPiloto: (dados.validouProvaPiloto || undefined) as Proprietario | undefined,
        travasDoPedido: loja.listarTravas(),
      });
      loja.salvarTrava(trava);
      return paraTela(p);
    },

    avisar(travaId: string, pessoa: unknown) {
      const t = registrarAviso(buscarTrava(travaId), String(pessoa) as Pessoa, agora());
      loja.salvarTrava(t);
      return t;
    },

    liberar(travaId: string, dados: { por?: unknown; motivo?: unknown; decisaoDefeito?: unknown; pecaIgualAoMockup?: unknown }) {
      const t = liberarTrava(buscarTrava(travaId), {
        por: String(dados.por ?? '') as Pessoa,
        motivo: String(dados.motivo ?? ''),
        agora: agora(),
        decisaoDefeito: (dados.decisaoDefeito || undefined) as never,
        pecaIgualAoMockup: dados.pecaIgualAoMockup === true,
      });
      loja.salvarTrava(t);
      return t;
    },

    painel() {
      const pedidos = new Map(loja.listar().map((p) => [p.id, p]));
      const sit = situacao();
      return {
        travas: painelDeTravas(loja.listarTravas(), agora()).map((l) => ({
          ...l,
          numero: pedidos.get(l.pedidoId)?.numero ?? '?',
          cliente: pedidos.get(l.pedidoId)?.cliente ?? '',
        })),
        diaAnterior: {
          bloqueado: sit.bloqueado,
          liberacao: sit.liberacao ?? null,
          pendentes: sit.pendentes.map((x) => {
            const p = pedidos.get(x.id)!;
            return { id: p.id, numero: p.numero, cliente: p.cliente, etapaAtual: p.etapaAtual };
          }),
        },
      };
    },

    liberarDiaAnterior(dados: { por?: unknown; motivo?: unknown }) {
      const l = liberarDiaAnterior(loja.listarLiberacoes(), {
        por: String(dados.por ?? ''), motivo: String(dados.motivo ?? ''), agora: agora(), hoje: hoje(),
      });
      loja.salvarLiberacao(l);
      return l;
    },

    /* ---------- Ordem do Dia ---------- */
    pedidosDaOrdem(): PedidoOrdem[] {
      const travas = loja.listarTravas();
      return loja.listar().map((p) => {
        const aberta = travasAbertas(travas, p.id)[0];
        return { ...p, producaoIniciadaEm: producaoIniciadaEm(p), trava: aberta ? travaParaOrdemDoDia(aberta) : null };
      });
    },

    /** Gera a folha e registra quais pedidos estavam nela (base da trava do dia anterior). */
    ordemDoDia(data: string, gerente: string | null) {
      const ordem = montarOrdemDoDia(this.pedidosDaOrdem(), { data, gerenteDoDia: gerente });
      const ids = [...ordem.pendentes, ...ordem.prioridade, ...ordem.fila].map((l) => Number((l.pedido as Pedido).id));
      if (data === hoje() && ids.length) {
        const ja = loja.listarOrdens().find((o) => o.dia === data);
        loja.salvarOrdem({ dia: data, pedidoIds: [...new Set([...(ja?.pedidoIds ?? []), ...ids])] });
      }
      return renderizarOrdemDoDia(ordem);
    },
  };
}

export type Servico = ReturnType<typeof criarServico>;
