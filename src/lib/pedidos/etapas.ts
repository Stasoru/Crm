import type { Pedido } from './tipos';

export interface ItemChecklist {
  id: string;
  texto: string;
  /** Quando existe, o item só vale para pedidos em que a condição é verdadeira. */
  aplicaSe?: (pedido: Pick<Pedido, 'logoComVetor' | 'tipoServico'>) => boolean;
}

export interface Etapa {
  numero: number;
  nome: string;
  quemFaz: string;
  /** 'todos': todos os itens precisam estar marcados. 'qualquer': basta um (alternativas). */
  regra: 'todos' | 'qualquer';
  itens: ItemChecklist[];
}

export const MAQUINAS = ['UV 1', 'UV 2', 'UV 3', 'UV 4', 'Galvo', 'Fiber', 'DTF UV', 'DTF têxtil'] as const;

export const TIPOS_SERVICO = [
  { valor: 'gravacao', rotulo: 'Gravação' },
  { valor: 'adesivagem', rotulo: 'Adesivagem' },
] as const;

/**
 * As 8 etapas fixas, com o mínimo de itens: um toque por etapa na maioria delas.
 * Cliente, serviço e prazo já vêm do cadastro; defeito e cliente sumido viram trava.
 */
export const ETAPAS: readonly Etapa[] = [
  {
    numero: 1,
    nome: 'Receber o card',
    quemFaz: 'Gerente do dia',
    regra: 'todos',
    itens: [
      { id: 'pv', texto: 'PV e logo conferidos' },
      { id: 'vetorizar', texto: 'Logo vetorizada', aplicaSe: (p) => !p.logoComVetor },
    ],
  },
  { numero: 2, nome: 'Pegar o material', quemFaz: 'Produção', regra: 'todos', itens: [{ id: 'material', texto: 'Material na produção' }] },
  {
    numero: 3,
    nome: 'Conferir e contar',
    quemFaz: 'Produção',
    regra: 'todos',
    itens: [{ id: 'conferido', texto: 'Quantidade certa, sem defeito' }],
  },
  { numero: 4, nome: 'Gabarito', quemFaz: 'Operador', regra: 'todos', itens: [{ id: 'gabarito', texto: 'Gabarito pronto' }] },
  { numero: 5, nome: 'Parâmetro', quemFaz: 'Operador', regra: 'todos', itens: [{ id: 'parametro', texto: 'Parâmetro ajustado e salvo' }] },
  {
    numero: 6,
    nome: 'Prova piloto',
    quemFaz: 'Operador',
    regra: 'todos',
    itens: [{ id: 'prova', texto: '1 peça aprovada pelo dono e foto ao vendedor' }],
  },
  {
    numero: 7,
    nome: 'Aprovação',
    quemFaz: 'Vendedor ou dono',
    regra: 'qualquer',
    itens: [
      { id: 'cliente-aprovou', texto: 'Cliente aprovou' },
      { id: 'igual-mockup', texto: 'Igual ao mockup, dono liberou' },
    ],
  },
  { numero: 8, nome: 'Produção', quemFaz: 'Operador', regra: 'todos', itens: [{ id: 'produzido', texto: 'Tudo produzido e entregue à qualidade' }] },
];

export function etapaPorNumero(numero: number): Etapa {
  const etapa = ETAPAS.find((e) => e.numero === numero);
  if (!etapa) throw new Error(`Etapa inexistente: ${numero}`);
  return etapa;
}
