/** As 8 etapas da produção, com o resumo de uma linha do verso da folha. */
export const ETAPAS = [
  { numero: 1, nome: 'Receber o card', resumo: 'conferir cliente, PV, prazo, serviço e se a logo tem vetor.' },
  { numero: 2, nome: 'Pegar o material', resumo: 'retirar na loja com o PV físico.' },
  { numero: 3, nome: 'Conferir e contar', resumo: 'quantidade, defeitos e peças iguais; defeito volta ao estoque.' },
  { numero: 4, nome: 'Montar gabarito', resumo: 'usar o da biblioteca ou montar e cadastrar com foto.' },
  { numero: 5, nome: 'Tirar parâmetro', resumo: 'foco, velocidade, potência, crosshatch, limpeza, contorno; salvar.' },
  { numero: 6, nome: 'Prova piloto', resumo: '1 peça, validar com proprietário, foto para o vendedor.' },
  { numero: 7, nome: 'Aprovação', resumo: 'cliente aprova, ou proprietário libera se ficou igual ao mockup.' },
  { numero: 8, nome: 'Produção', resumo: 'produzir o total e entregar para qualidade e logística.' },
] as const;

/** "5. Tirar parâmetro" */
export function rotuloEtapa(numero: number): string {
  const etapa = ETAPAS.find((e) => e.numero === numero);
  return etapa ? `${etapa.numero}. ${etapa.nome}` : `Etapa ${numero}`;
}

/** Próximo passo padrão quando o pedido não tem um anotado. */
export function proximoPassoPadrao(numero: number): string {
  const etapa = ETAPAS.find((e) => e.numero === numero);
  if (!etapa) return '';
  const resumo = etapa.resumo.charAt(0).toUpperCase() + etapa.resumo.slice(1);
  return resumo.replace(/\.$/, '');
}
