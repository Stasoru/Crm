// Versão de demonstração que roda só no navegador (artefato do Claude).
// Troca o servidor por uma "API" em memória, salva no localStorage deste navegador.
import { ETAPAS, MAQUINAS, TIPOS_SERVICO } from '../src/lib/pedidos/etapas';
import {
  ErroFluxo, avancar, itensDaEtapa, itensPendentes, marcarItem, ordenarPorPrazo,
  podeAvancar, producaoIniciadaEm, validarNovoPedido,
} from '../src/lib/pedidos/fluxo';
import type { NovoPedido, Pedido } from '../src/lib/pedidos/tipos';
import { montarOrdemDoDia, renderizarOrdemDoDia } from '../src/lib/ordem-do-dia/index.ts';
import { semearDemonstracao } from '../src/server/demo';

const CHAVE = 'beco-crm-demo-v1';

function carregar(): Pedido[] {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? '[]'); } catch { return []; }
}
let pedidos: Pedido[] = carregar();
const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(pedidos)); } catch { /* sem armazenamento */ } };

const repo = {
  listar: () => pedidos.map((p) => structuredClone(p)),
  obter: (id: number) => { const p = pedidos.find((x) => x.id === id); return p ? structuredClone(p) : null; },
  criar(d: NovoPedido, agora = new Date()): Pedido {
    if (pedidos.some((p) => p.numero === d.numero)) throw new ErroFluxo(`Já existe um pedido com o número ${d.numero}.`);
    const iso = agora.toISOString();
    const p: Pedido = {
      id: Math.max(0, ...pedidos.map((x) => x.id)) + 1, numero: d.numero, cliente: d.cliente, pvNumero: d.pvNumero,
      quantidade: d.quantidade, prazo: d.prazo, tipoServico: d.tipoServico, logoComVetor: d.logoComVetor,
      maquina: d.maquina ?? null, descricao: d.descricao ?? '', prioridadeExtrema: !!d.prioridadeExtrema,
      etapaAtual: 1, concluido: false, marcas: {}, etapasConcluidas: [], criadoEm: iso, atualizadoEm: iso,
    };
    pedidos.push(p); gravar(); return structuredClone(p);
  },
  salvar(p: Pedido): Pedido { pedidos = pedidos.map((x) => (x.id === p.id ? structuredClone(p) : x)); gravar(); return structuredClone(p); },
};
if (!pedidos.length) semearDemonstracao(repo);

function comChecklist(p: Pedido) {
  const marcados = new Set(p.marcas[p.etapaAtual] ?? []);
  return {
    ...p,
    checklist: itensDaEtapa(p, p.etapaAtual).map((i) => ({ id: i.id, texto: i.texto, marcado: marcados.has(i.id) })),
    pendentes: p.concluido ? 0 : itensPendentes(p).length,
    podeAvancar: podeAvancar(p),
  };
}

function rotear(metodo: string, caminho: string, corpo: any): [number, unknown] {
  if (caminho === '/api/etapas') {
    return [200, {
      etapas: ETAPAS.map(({ numero, nome, quemFaz, regra, itens }) => ({
        numero, nome, quemFaz, regra, itens: itens.map(({ id, texto, aplicaSe }) => ({ id, texto, condicional: !!aplicaSe })),
      })),
      maquinas: MAQUINAS, tiposServico: TIPOS_SERVICO,
    }];
  }
  if (caminho === '/api/pedidos' && metodo === 'GET') return [200, ordenarPorPrazo(repo.listar()).map(comChecklist)];
  if (caminho === '/api/pedidos' && metodo === 'POST') return [201, comChecklist(repo.criar(validarNovoPedido(corpo)))];
  const m = caminho.match(/^\/api\/pedidos\/(\d+)(?:\/(maquina|itens|avancar))?$/);
  if (!m) return [404, { erro: 'Não encontrado.' }];
  const p = repo.obter(Number(m[1]));
  if (!p) return [404, { erro: 'Pedido não encontrado.' }];
  if (!m[2]) return [200, comChecklist(p)];
  if (m[2] === 'maquina') {
    const maquina = corpo?.maquina || null;
    if (maquina !== null && !(MAQUINAS as readonly string[]).includes(maquina)) throw new ErroFluxo('Máquina inválida.');
    return [200, comChecklist(repo.salvar({ ...p, maquina, atualizadoEm: new Date().toISOString() }))];
  }
  if (m[2] === 'itens') {
    const { etapa, itemId, marcado } = corpo ?? {};
    return [200, comChecklist(repo.salvar(marcarItem(p, etapa === undefined ? p.etapaAtual : Number(etapa), itemId, marcado)))];
  }
  return [200, comChecklist(repo.salvar(avancar(p)))];
}

const fetchOriginal = window.fetch.bind(window);
window.fetch = async (entrada: RequestInfo | URL, opcoes: RequestInit = {}) => {
  const url = new URL(String(entrada), location.href);
  const caminho = url.pathname.replace(/^.*(\/api\/)/, '$1');
  if (!caminho.startsWith('/api/')) return fetchOriginal(entrada, opcoes);
  let status: number, dados: unknown;
  try {
    [status, dados] = rotear((opcoes.method ?? 'GET').toUpperCase(), caminho, opcoes.body ? JSON.parse(String(opcoes.body)) : undefined);
  } catch (e) {
    status = e instanceof ErroFluxo ? 422 : 500;
    dados = { erro: e instanceof Error ? e.message : 'Erro.' };
  }
  return new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json' } });
};

function hojeLocal(): string { return new Date().toLocaleDateString('en-CA'); }

(window as any).CRMDemo = {
  ordemHTML(gerente: string | null = null) {
    const ordem = montarOrdemDoDia(repo.listar().map((p) => ({ ...p, producaoIniciadaEm: producaoIniciadaEm(p) })), { data: hojeLocal(), gerenteDoDia: gerente });
    return renderizarOrdemDoDia(ordem);
  },
  reiniciar() { pedidos = []; gravar(); semearDemonstracao(repo); },
};
