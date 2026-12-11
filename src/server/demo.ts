import { avancar, itensDaEtapa, marcarItem } from '../lib/pedidos/fluxo';
import type { NovoPedido, Pedido } from '../lib/pedidos/tipos';
import type { Loja } from '../lib/producao/servico';
import { abrirTrava } from '../lib/travas/index.js';
import { hojeEmSaoPaulo } from '../lib/ordem-do-dia/index.ts';

/** Data "YYYY-MM-DD" daqui a `dias` dias (negativo = passado). */
function dia(dias: number, base = new Date()): string {
  const d = new Date(base.getTime() + dias * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function marcarTudo(p: Pedido, agora: Date, limite = Infinity): Pedido {
  let atual = p;
  for (const item of itensDaEtapa(atual, atual.etapaAtual).slice(0, limite)) {
    atual = marcarItem(atual, atual.etapaAtual, item.id, true, agora);
  }
  return atual;
}

/** Avança o pedido `etapas` vezes, marcando todo o checklist de cada etapa. */
function andar(p: Pedido, etapas: number, agora: Date): Pedido {
  let atual = p;
  for (let i = 0; i < etapas; i++) atual = avancar(marcarTudo(atual, agora), agora);
  return atual;
}

/**
 * Pedidos de exemplo para o link de demonstração. Só roda com o banco vazio.
 * Os prazos são relativos a hoje para sempre ter atrasado, urgente e folgado.
 */

export function semearDemonstracao(repo: Loja, hoje = new Date()): void {
  if (repo.listar().length > 0) return;
  const ontem = new Date(hoje.getTime() - 86_400_000);
  const base = { logoComVetor: true, tipoServico: 'gravacao' } as const;
  const novos: Array<[NovoPedido, (p: Pedido) => Pedido]> = [
    [{ ...base, numero: '1048', cliente: 'Studio Arte', pvNumero: 'PV-881', quantidade: 60, prazo: dia(11, hoje), logoComVetor: false, descricao: '60 copos térmicos, gravação laser', prioridadeExtrema: true }, (p) => p],
    [{ ...base, numero: '1042', cliente: 'Mariotti Agro', pvNumero: 'PV-874', quantidade: 120, prazo: dia(-1, hoje), tipoServico: 'adesivagem', maquina: 'DTF UV', descricao: '120 garrafas, adesivo DTF UV' }, (p) => andar(p, 1, ontem)],
    [{ ...base, numero: '1041', cliente: 'Franciosi Sementes', pvNumero: 'PV-870', quantidade: 300, prazo: dia(1, hoje), maquina: 'UV 1', descricao: '300 canetas, gravação', prioridadeExtrema: true }, (p) => marcarTudo(andar(p, 2, hoje), hoje)],
    [{ ...base, numero: '1049', cliente: 'Loja Azul', pvNumero: 'PV-890', quantidade: 90, prazo: dia(3, hoje), descricao: '90 chaveiros de madeira' }, (p) => andar(p, 3, hoje)],
    [{ ...base, numero: '1044', cliente: 'Café Sertão', pvNumero: 'PV-877', quantidade: 80, prazo: dia(7, hoje), maquina: 'Fiber', descricao: '80 canecas inox' }, (p) => marcarTudo(andar(p, 4, hoje), hoje, 1)],
    [{ ...base, numero: '1045', cliente: 'Clínica Verde', pvNumero: 'PV-879', quantidade: 200, prazo: dia(5, hoje), maquina: 'Galvo', descricao: '200 squeezes' }, (p) => andar(p, 5, hoje)],
    [{ ...base, numero: '1050', cliente: 'Fama Eventos', pvNumero: 'PV-893', quantidade: 50, prazo: dia(4, hoje), descricao: '50 crachás de acrílico' }, (p) => andar(p, 6, hoje)],
  ];
  const criados = novos.map(([dados, preparar]) => repo.salvar(preparar(repo.criar(dados, hoje))));
  const porNumero = (n: string) => criados.find((p) => p.numero === n)!;

  // Travas de exemplo: defeito na conferência e logo difícil para o Lopez vetorizar.
  const haHoras = (h: number) => new Date(hoje.getTime() - h * 3_600_000).toISOString();
  const p1041 = porNumero('1041');
  repo.salvarTrava(abrirTrava({
    id: 'demo-defeito', pedido: { id: p1041.id, etapaAtual: 3, concluido: false }, tipo: 'defeito_sem_reposicao',
    descricao: '12 canetas riscadas, estoque sem reposição hoje', agora: haHoras(2.2),
  }));
  const p1048 = porNumero('1048');
  repo.salvarTrava(abrirTrava({
    id: 'demo-logo', pedido: { id: p1048.id, etapaAtual: 1, concluido: false }, tipo: 'logo_dificil',
    descricao: 'Logo em foto de baixa resolução, com degradê', agora: haHoras(0.75),
  }));

  // Ordem do Dia de ontem com um pedido que não terminou: liga a trava do dia anterior.
  repo.salvarOrdem({ dia: hojeEmSaoPaulo(ontem), pedidoIds: [porNumero('1042').id] });
}
