import type { PedidoOrdem } from '../lib/ordem-do-dia/index.ts';

/**
 * Pedidos inventados, iguais aos do modelo aprovado (25/11/2026).
 * Só para a demonstração e os testes; o app usa os pedidos do banco.
 */
export const PEDIDOS_EXEMPLO: PedidoOrdem[] = [
  { numero: 1041, cliente: 'Clínica Sorriso', quantidade: 300, quantidadeProduzida: 180, descricao: '300 canetas, gravação laser', prazo: '2026-11-25', etapaAtual: 8, concluido: false, producaoIniciadaEm: '2026-11-24' },
  { numero: 1058, cliente: 'Construtora Horizonte', quantidade: 50, descricao: '50 garrafas térmicas, gravação fiber', prazo: '2026-11-26', etapaAtual: 1, concluido: false, prioridadeExtrema: true, proximoPasso: 'Logo sem vetor: vetorizar' },
  { numero: 1049, cliente: 'Academia Forte', quantidade: 80, descricao: '80 squeezes, DTF UV', prazo: '2026-11-26', etapaAtual: 5, concluido: false, proximoPasso: 'Usar parâmetro salvo "squeeze PP"' },
  { numero: 1052, cliente: 'Escritório Lima', quantidade: 200, descricao: '200 cadernos, gravação UV', prazo: '2026-11-27', etapaAtual: 4, concluido: false, proximoPasso: 'Gabarito existe: "caderno A5"' },
  { numero: 1055, cliente: 'Colégio Aurora', quantidade: 150, descricao: '150 camisetas, DTF têxtil', prazo: '2026-11-28', etapaAtual: 2, concluido: false, proximoPasso: 'Retirar na loja com o PV' },
  { numero: 1057, cliente: 'Farmácia Vida', quantidade: 500, descricao: '500 chaveiros, galvo', prazo: '2026-11-30', etapaAtual: 3, concluido: false, proximoPasso: 'Contar e checar defeitos' },
  { numero: 1044, cliente: 'Hotel Mirante', quantidade: 60, prazo: '2026-11-27', etapaAtual: 3, concluido: false, trava: { motivo: '12 copos com defeito, sem reposição', desde: '2026-11-23', quemLibera: 'Um proprietário', liberado: false } },
  { numero: 1050, cliente: 'Pet Shop Amigo', quantidade: 100, prazo: '2026-11-29', etapaAtual: 1, concluido: false, trava: { motivo: 'Logo difícil de vetorizar', desde: '2026-11-24', quemLibera: 'Lopez', liberado: false } },
  { numero: 1030, cliente: 'Padaria Central', quantidade: 40, prazo: '2026-11-24', etapaAtual: 8, concluido: true, producaoIniciadaEm: '2026-11-20' },
];
