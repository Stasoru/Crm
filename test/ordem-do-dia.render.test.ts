import { describe, expect, it } from 'vitest';
import { montarOrdemDoDia, renderizarOrdemDoDia } from '../src/lib/ordem-do-dia/index.ts';
import { PEDIDOS_EXEMPLO } from '../src/server/exemplo-pedidos.ts';

const html = (pedidos = PEDIDOS_EXEMPLO, gerente?: string) =>
  renderizarOrdemDoDia(montarOrdemDoDia(pedidos, { data: '2026-11-25', gerenteDoDia: gerente }));

describe('renderizarOrdemDoDia', () => {
  it('é uma página A4 em português com cabeçalho e contadores', () => {
    const h = html();
    expect(h).toContain('<html lang="pt-BR">');
    expect(h).toContain('size: A4');
    expect(h).toContain('Ordem do Dia · quarta, 25/11/2026');
    expect(h).toContain('Gerente do dia:');
    expect(h).toContain('Chegada:');
    expect(h).toMatch(/Pendentes de ontem<\/span><span class="valor">1</);
    expect(h).toMatch(/Fila do dia<\/span><span class="valor">4</);
  });

  it('tem as 5 seções na ordem do modelo e o verso em outra página', () => {
    const h = html();
    const titulos = ['<span class="n">1</span>Pendentes de ontem', '<span class="n">2</span>Prioridade extrema', '<span class="n">3</span>Fila do dia', '<span class="n">4</span>Travados', '<span class="n">5</span>Fechamento do dia', 'Verso: as 8 etapas em uma linha'];
    const posicoes = titulos.map((t) => h.indexOf(t));
    posicoes.forEach((p) => expect(p).toBeGreaterThan(-1));
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
    expect(h).toContain('break-before: page');
    for (let n = 1; n <= 8; n++) expect(h).toContain(`<strong>${n}. `);
  });

  it('traz os campos para preencher à mão', () => {
    const h = html();
    expect(h).toContain('Quem liberou:');
    expect(h).toContain('Evandro, Wandersson ou Cassirlane');
    expect(h).toContain('<th>Máquina</th>');
    expect(h).toContain('<th>Avisado às</th><th>Liberado</th>');
    expect(h).toContain('Assinatura do gerente do dia');
    expect(h).toContain('Assinatura do proprietário');
  });

  it('mostra a regra de bloqueio só quando há pendência de ontem', () => {
    expect(html()).toContain('nenhum pedido novo pode começar');
    const semPendencia = PEDIDOS_EXEMPLO.filter((p) => p.numero !== 1041);
    expect(html(semPendencia)).not.toContain('nenhum pedido novo pode começar');
  });

  it('mostra mensagens quando as seções estão vazias', () => {
    const h = html([]);
    expect(h).toContain('Nenhuma pendência de ontem.');
    expect(h).toContain('Nenhum pedido com prioridade extrema.');
    expect(h).toContain('Fila vazia.');
    expect(h).toContain('Nenhum pedido travado.');
  });

  it('escapa o texto vindo dos pedidos', () => {
    const h = html([{ numero: 1, cliente: '<script>x</script>', quantidade: 1, prazo: '2026-12-01', etapaAtual: 1, concluido: false }], 'A & B');
    expect(h).not.toContain('<script>x</script>');
    expect(h).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(h).toContain('A &amp; B');
  });
});
