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

/** As 8 etapas fixas, conforme o "Passo a passo da produção". */
export const ETAPAS: readonly Etapa[] = [
  {
    numero: 1,
    nome: 'Receber o card',
    quemFaz: 'Gerente do dia',
    regra: 'todos',
    itens: [
      { id: 'cliente', texto: 'Nome do cliente preenchido' },
      { id: 'pv', texto: 'Pedido de venda (PV) anexado com quantidade e prazo' },
      { id: 'tipo-servico', texto: 'Tipo de serviço definido: gravação ou adesivagem' },
      { id: 'logo', texto: 'Logo do cliente anexada e marcada como com vetor ou sem vetor' },
      {
        id: 'vetorizar',
        texto: 'Logo vetorizada (produção faz; logo difícil vai para Lopez)',
        aplicaSe: (p) => !p.logoComVetor,
      },
    ],
  },
  {
    numero: 2,
    nome: 'Pegar o material',
    quemFaz: 'Produção',
    regra: 'todos',
    itens: [
      { id: 'pv-fisico', texto: 'PV físico recebido do estoque' },
      { id: 'material-retirado', texto: 'Material retirado na loja e levado para a produção' },
    ],
  },
  {
    numero: 3,
    nome: 'Conferir e contar',
    quemFaz: 'Produção',
    regra: 'todos',
    itens: [
      { id: 'quantidade', texto: 'Quantidade confere com o PV' },
      { id: 'sem-defeito', texto: 'Nenhuma peça amassada, estragada ou com outro defeito' },
      { id: 'pecas-iguais', texto: 'Todas as peças iguais entre si (cor, modelo, acabamento)' },
      { id: 'defeitos-devolvidos', texto: 'Peças com defeito separadas e devolvidas ao estoque (se houver)' },
    ],
  },
  {
    numero: 4,
    nome: 'Montar o gabarito',
    quemFaz: 'Operador da máquina',
    regra: 'todos',
    itens: [
      { id: 'buscar-gabarito', texto: 'Procurar o gabarito na biblioteca (material + máquina)' },
      { id: 'gabarito-pronto', texto: 'Gabarito pronto (se não existia: montado na hora e cadastrado com foto)' },
    ],
  },
  {
    numero: 5,
    nome: 'Tirar parâmetro',
    quemFaz: 'Operador da máquina',
    regra: 'todos',
    itens: [
      { id: 'buscar-parametros', texto: 'Buscar parâmetros salvos para esse material e máquina' },
      { id: 'ajustar', texto: 'Ajustar foco, velocidade, potência, crosshatch, limpeza e contorno' },
      { id: 'salvar-parametros', texto: 'Salvar os parâmetros usados na biblioteca' },
    ],
  },
  {
    numero: 6,
    nome: 'Prova piloto',
    quemFaz: 'Operador (sempre 1 peça)',
    regra: 'todos',
    itens: [
      { id: 'produzir-1', texto: 'Produzir 1 peça' },
      { id: 'validar-proprietario', texto: 'Validar com um dos proprietários' },
      { id: 'foto-vendedor', texto: 'Tirar foto e enviar ao vendedor, que repassa ao cliente' },
    ],
  },
  {
    numero: 7,
    nome: 'Aprovação',
    quemFaz: 'Vendedor (com o cliente) ou proprietário',
    regra: 'qualquer',
    itens: [
      { id: 'cliente-aprovou', texto: 'Cliente aprovou' },
      {
        id: 'igual-mockup',
        texto: 'Peça ficou igual ao mockup enviado ao cliente e o proprietário liberou seguir sem esperar resposta',
      },
    ],
  },
  {
    numero: 8,
    nome: 'Produção',
    quemFaz: 'Operador',
    regra: 'todos',
    itens: [
      { id: 'produzir-total', texto: 'Produzir a quantidade total do PV' },
      { id: 'entregar-qualidade', texto: 'Entregar para qualidade e logística' },
    ],
  },
];

export function etapaPorNumero(numero: number): Etapa {
  const etapa = ETAPAS.find((e) => e.numero === numero);
  if (!etapa) throw new Error(`Etapa inexistente: ${numero}`);
  return etapa;
}
