// Versão de demonstração que roda só no navegador (artefato do Claude).
// Usa as mesmas regras do servidor (criarServico), com os dados em memória
// e salvos no localStorage deste navegador.
import type { NovoPedido, Pedido } from '../src/lib/pedidos/tipos';
import { ErroFluxo, ErroTrava, NaoEncontrado, criarServico, type Loja } from '../src/lib/producao/servico';
import type { LiberacaoDiaAnterior, OrdemDoDia, Trava } from '../src/lib/travas/index.js';
import { hojeEmSaoPaulo } from '../src/lib/ordem-do-dia/index.ts';
import { semearDemonstracao } from '../src/server/demo';

const CHAVE = 'beco-crm-demo-v3';
interface Dados { pedidos: Pedido[]; travas: Trava[]; ordens: OrdemDoDia[]; liberacoes: LiberacaoDiaAnterior[] }
const vazio = (): Dados => ({ pedidos: [], travas: [], ordens: [], liberacoes: [] });

function carregar(): Dados {
  try { return { ...vazio(), ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') }; } catch { return vazio(); }
}
let d = carregar();
const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch { /* sem armazenamento */ } };
const copia = <T,>(x: T): T => structuredClone(x);
const trocar = <T,>(lista: T[], item: T, igual: (a: T) => boolean) => {
  const i = lista.findIndex(igual);
  if (i >= 0) lista[i] = copia(item); else lista.push(copia(item));
  gravar();
};

const loja: Loja = {
  listar: () => copia(d.pedidos),
  obter: (id) => copia(d.pedidos.find((x) => x.id === id) ?? null),
  criar(n: NovoPedido, agora = new Date()) {
    if (d.pedidos.some((p) => p.numero === n.numero)) throw new ErroFluxo(`Já existe um pedido com o número ${n.numero}.`);
    const iso = agora.toISOString();
    const p: Pedido = {
      id: Math.max(0, ...d.pedidos.map((x) => x.id)) + 1, numero: n.numero, cliente: n.cliente, pvNumero: n.pvNumero,
      quantidade: n.quantidade, prazo: n.prazo, tipoServico: n.tipoServico, logoComVetor: n.logoComVetor,
      maquina: n.maquina ?? null, descricao: n.descricao ?? '', prioridadeExtrema: !!n.prioridadeExtrema,
      etapaAtual: 1, concluido: false, marcas: {}, etapasConcluidas: [], criadoEm: iso, atualizadoEm: iso,
    };
    trocar(d.pedidos, p, (x) => x.id === p.id);
    return copia(p);
  },
  salvar(p) { trocar(d.pedidos, p, (x) => x.id === p.id); return copia(p); },
  listarTravas: () => copia(d.travas),
  salvarTrava: (t) => trocar(d.travas, t, (x) => x.id === t.id),
  listarOrdens: () => copia(d.ordens),
  salvarOrdem: (o) => trocar(d.ordens, o, (x) => x.dia === o.dia),
  listarLiberacoes: () => copia(d.liberacoes),
  salvarLiberacao: (l) => trocar(d.liberacoes, l, (x) => x.dia === l.dia),
};
if (!d.pedidos.length) semearDemonstracao(loja);
const s = criarServico(loja);

type Rota = [string, RegExp, (m: RegExpMatchArray, corpo: any) => unknown, number?];
const rotas: Rota[] = [
  ['GET', /^\/api\/etapas$/, () => s.config()],
  ['GET', /^\/api\/pedidos$/, () => s.listar()],
  ['POST', /^\/api\/pedidos$/, (_m, c) => s.criar(c), 201],
  ['GET', /^\/api\/pedidos\/(\d+)$/, (m) => s.obter(+m[1])],
  ['PATCH', /^\/api\/pedidos\/(\d+)\/maquina$/, (m, c) => s.definirMaquina(+m[1], c?.maquina || null)],
  ['POST', /^\/api\/pedidos\/(\d+)\/itens$/, (m, c) => s.marcar(+m[1], c?.etapa, c?.itemId, c?.marcado)],
  ['POST', /^\/api\/pedidos\/(\d+)\/avancar$/, (m) => s.avancar(+m[1])],
  ['POST', /^\/api\/pedidos\/(\d+)\/travas$/, (m, c) => s.travar(+m[1], c ?? {}), 201],
  ['POST', /^\/api\/travas\/([^/]+)\/avisos$/, (m, c) => s.avisar(m[1], c?.pessoa)],
  ['POST', /^\/api\/travas\/([^/]+)\/liberar$/, (m, c) => s.liberar(m[1], c ?? {})],
  ['GET', /^\/api\/travas$/, () => s.painel()],
  ['POST', /^\/api\/dia-anterior\/liberar$/, (_m, c) => s.liberarDiaAnterior(c ?? {})],
];

const fetchOriginal = window.fetch.bind(window);
window.fetch = async (entrada: RequestInfo | URL, opcoes: RequestInit = {}) => {
  const url = new URL(String(entrada), location.href);
  const caminho = url.pathname.replace(/^.*(\/api\/)/, '$1');
  if (!caminho.startsWith('/api/')) return fetchOriginal(entrada, opcoes);
  const metodo = (opcoes.method ?? 'GET').toUpperCase();
  let status = 404, dados: unknown = { erro: 'Não encontrado.' };
  try {
    for (const [m, re, fn, ok] of rotas) {
      const achou = m === metodo && caminho.match(re);
      if (achou) { dados = fn(achou, opcoes.body ? JSON.parse(String(opcoes.body)) : undefined); status = ok ?? 200; break; }
    }
  } catch (e) {
    status = e instanceof ErroFluxo || e instanceof ErroTrava ? 422 : e instanceof NaoEncontrado ? 404 : 500;
    dados = { erro: e instanceof Error ? e.message : 'Erro.' };
  }
  return new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json' } });
};

(window as any).CRMDemo = {
  ordemHTML: (gerente: string | null = null) => s.ordemDoDia(hojeEmSaoPaulo(), gerente),
  reiniciar() { d = vazio(); gravar(); semearDemonstracao(loja); },
};
