import { NOME_DA_TRAVA, quemPodeLiberar, travasAbertas } from './travas.js';
import type { Aviso, ISO, Pessoa, Trava } from './tipos.js';

/** "45 min", "3 h 10 min", "2 d 4 h". */
export function formatarDuracao(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`;
}

export function tempoParadoMs(trava: Trava, agora: ISO): number {
  const fim = trava.liberacao ? trava.liberacao.em : agora;
  return Date.parse(fim) - Date.parse(trava.abertaEm);
}

export interface LinhaPainel {
  travaId: string;
  pedidoId: number;
  etapa: number;
  trava: string;
  descricao: string;
  paradoHaMs: number;
  paradoHa: string;
  quemLibera: Pessoa[];
  /** Último aviso de cada pessoa, na ordem em que foram avisadas. */
  avisados: Aviso[];
  ultimoAvisoHa: string;
}

function ultimoAvisoPorPessoa(avisados: Aviso[]): Aviso[] {
  const porPessoa = new Map<Pessoa, Aviso>();
  for (const a of avisados) {
    const atual = porPessoa.get(a.pessoa);
    if (!atual || a.em > atual.em) porPessoa.set(a.pessoa, a);
  }
  return [...porPessoa.values()];
}

/** Travas abertas, da mais antiga para a mais nova. */
export function painelDeTravas(travas: Trava[], agora: ISO): LinhaPainel[] {
  return travasAbertas(travas)
    .map((t) => {
      const parado = tempoParadoMs(t, agora);
      const ultimo = t.avisados.reduce<string>((m, a) => (a.em > m ? a.em : m), t.abertaEm);
      return {
        travaId: t.id,
        pedidoId: t.pedidoId,
        etapa: t.etapa,
        trava: NOME_DA_TRAVA[t.tipo],
        descricao: t.descricao,
        paradoHaMs: parado,
        paradoHa: formatarDuracao(parado),
        quemLibera: quemPodeLiberar(t),
        avisados: ultimoAvisoPorPessoa(t.avisados),
        ultimoAvisoHa: formatarDuracao(Date.parse(agora) - Date.parse(ultimo)),
      };
    })
    .sort((a, b) => b.paradoHaMs - a.paradoHaMs);
}

/** Resumo de uma trava no formato da seção "Travados" da Ordem do Dia. */
export interface TravaNaOrdemDoDia {
  motivo: string;
  /** Dia em que travou (YYYY-MM-DD, pela data ISO de abertura). */
  desde: string;
  quemLibera: string;
  liberado: boolean;
}

export function travaParaOrdemDoDia(trava: Trava): TravaNaOrdemDoDia {
  return {
    motivo: `${NOME_DA_TRAVA[trava.tipo]}: ${trava.descricao}`,
    desde: trava.abertaEm.slice(0, 10),
    quemLibera: quemPodeLiberar(trava).join(', '),
    liberado: Boolean(trava.liberacao),
  };
}
