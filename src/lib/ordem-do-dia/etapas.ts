/** As 8 etapas da produção, com o resumo de uma linha do verso da folha. */
export const ETAPAS = [
  { numero: 1, nome: 'Receber o card', resumo: 'conferir PV e logo; vetorizar se precisar.' },
  { numero: 2, nome: 'Pegar o material', resumo: 'trazer o material para a produção.' },
  { numero: 3, nome: 'Conferir e contar', resumo: 'quantidade e defeitos; defeito sem reposição trava.' },
  { numero: 4, nome: 'Gabarito', resumo: 'usar o da biblioteca ou montar um.' },
  { numero: 5, nome: 'Parâmetro', resumo: 'ajustar na máquina e salvar.' },
  { numero: 6, nome: 'Prova piloto', resumo: '1 peça, dono aprova, foto ao vendedor.' },
  { numero: 7, nome: 'Aprovação', resumo: 'cliente aprova, ou dono libera se ficou igual ao mockup.' },
  { numero: 8, nome: 'Produção', resumo: 'produzir tudo e entregar à qualidade.' },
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
