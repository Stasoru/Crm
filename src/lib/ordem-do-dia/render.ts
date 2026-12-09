import { ETAPAS } from './etapas.ts';
import type { LinhaFila, OrdemDoDia } from './tipos.ts';

const PROPRIETARIOS = 'Evandro, Wandersson ou Cassirlane';

export function escapar(texto: unknown): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const e = escapar;
const CAIXA = '<span class="caixa" aria-label="feito"></span>';
const HORA = '...... h ......';
const linha = (largura = 'longa') => `<span class="pontilhado ${largura}"></span>`;

function vazio(colunas: number, texto = 'Nenhum pedido.'): string {
  return `<tr class="vazio"><td colspan="${colunas}">${texto}</td></tr>`;
}

function contador(rotulo: string, valor: number, destaque = false): string {
  return `<div class="contador${destaque && valor > 0 ? ' alerta' : ''}">
    <span class="rotulo">${rotulo}</span><span class="valor">${valor}</span></div>`;
}

function secaoPendentes(o: OrdemDoDia): string {
  const linhas = o.pendentes.length
    ? o.pendentes
        .map(
          (l) => `<tr>
        <td class="num">${e(l.pedido.numero)}</td><td>${e(l.pedido.cliente)}</td><td>${e(l.oQueE)}</td>
        <td>${e(l.etapa)}</td><td>${e(l.oQueFalta)}</td><td class="check">${CAIXA}</td></tr>`,
        )
        .join('')
    : vazio(6, 'Nenhuma pendência de ontem.');
  return `<section class="secao" id="pendentes">
    <h2>1. Pendentes de ontem <small>(fazer primeiro)</small></h2>
    <table>
      <thead><tr><th>Pedido</th><th>Cliente</th><th>O que é</th><th>Parou na etapa</th><th>O que falta</th><th>Feito</th></tr></thead>
      <tbody>${linhas}</tbody>
    </table>
    <div class="liberacao">
      <p>Liberação para começar pedido novo antes de terminar o pendente (só ${PROPRIETARIOS}):</p>
      <p>Quem liberou: ${linha('media')} Horário: ${HORA}</p>
      <p>Motivo: ${linha()}</p>
    </div>
  </section>`;
}

function secaoPrioridade(o: OrdemDoDia): string {
  const linhas = o.prioridade.length
    ? o.prioridade
        .map(
          (l) => `<tr>
        <td class="num">${e(l.pedido.numero)}</td><td>${e(l.pedido.cliente)}</td><td>${e(l.oQueE)}</td>
        <td>${e(l.etapa)}</td><td>${e(l.proximoPasso)}</td><td class="data">${e(l.entrega)}</td>
        <td class="check">${CAIXA}</td></tr>`,
        )
        .join('')
    : vazio(7, 'Nenhum pedido com prioridade extrema.');
  return `<section class="secao" id="prioridade">
    <h2>2. Prioridade extrema</h2>
    <p class="nota">Pedidos-surpresa e vendas de última hora de valor alto. Entram logo depois dos pendentes de ontem.</p>
    <table>
      <thead><tr><th>Pedido</th><th>Cliente</th><th>O que é</th><th>Etapa atual</th><th>Próximo passo</th><th>Entrega</th><th>Feito</th></tr></thead>
      <tbody>${linhas}</tbody>
    </table>
  </section>`;
}

function linhaDaFila(l: LinhaFila): string {
  const maquina = l.pedido.maquina ? e(l.pedido.maquina) : linha('curta');
  return `<tr>
    <td class="num">${l.ordem}</td><td class="num">${e(l.pedido.numero)}</td><td>${e(l.pedido.cliente)}</td>
    <td>${e(l.oQueE)}</td><td>${e(l.etapa)}</td><td>${e(l.proximoPasso)}</td>
    <td class="data">${e(l.entrega)}</td><td class="maquina">${maquina}</td><td class="check">${CAIXA}</td></tr>`;
}

function secaoFila(o: OrdemDoDia): string {
  const linhas = o.fila.length ? o.fila.map(linhaDaFila).join('') : vazio(9, 'Fila vazia.');
  return `<section class="secao" id="fila">
    <h2>3. Fila do dia <small>(por prazo de entrega)</small></h2>
    <p class="nota">Comece pelo primeiro da lista. A máquina fica a critério do operador; anote qual foi usada.</p>
    <table>
      <thead><tr><th>Ordem</th><th>Pedido</th><th>Cliente</th><th>O que é</th><th>Etapa atual</th><th>Próximo passo</th><th>Entrega</th><th>Máquina</th><th>Feito</th></tr></thead>
      <tbody>${linhas}</tbody>
    </table>
    <p class="nota">Se uma etapa terminar e o pedido puder seguir, continue no mesmo pedido antes de pegar o próximo. O passo a passo de cada etapa está no verso.</p>
  </section>`;
}

function secaoTravados(o: OrdemDoDia): string {
  const linhas = o.travados.length
    ? o.travados
        .map(
          (l) => `<tr>
        <td class="num">${e(l.pedido.numero)}</td><td>${e(l.pedido.cliente)}</td><td>${e(l.motivo)}</td>
        <td class="data">${e(l.desde)}</td><td>${e(l.quemLibera)}</td><td class="hora">${HORA}</td>
        <td class="check">${CAIXA}</td></tr>`,
        )
        .join('')
    : vazio(7, 'Nenhum pedido travado.');
  return `<section class="secao" id="travados">
    <h2>4. Travados <small>(chamar quem libera)</small></h2>
    <p class="nota">Não mexa nesses pedidos sem a liberação. Avise a pessoa indicada logo cedo.</p>
    <table>
      <thead><tr><th>Pedido</th><th>Cliente</th><th>Por que travou</th><th>Desde</th><th>Quem libera</th><th>Avisado às</th><th>Liberado</th></tr></thead>
      <tbody>${linhas}</tbody>
    </table>
    <p class="nota">Cliente sem resposta na aprovação: se a prova piloto ficou igual ao mockup, o proprietário que validou pode liberar e a produção segue.</p>
  </section>`;
}

function secaoFechamento(): string {
  return `<section class="secao" id="fechamento">
    <h2>5. Fechamento do dia</h2>
    <p class="nota">Preencha antes de ir embora e entregue esta folha ao proprietário, junto com o relatório digital.</p>
    <p>Pedidos que terminaram a etapa 8 hoje:</p>${linha()}${linha()}
    <p>Pedidos que ficaram para amanhã e por quê:</p>${linha()}${linha()}
    <p>Ocorrências (defeito, máquina parada, falta de material):</p>${linha()}${linha()}
    <div class="assinaturas">
      <div><span class="assinatura"></span>Assinatura do gerente do dia</div>
      <div><span class="assinatura"></span>Assinatura do proprietário</div>
    </div>
  </section>`;
}

function verso(): string {
  const itens = ETAPAS.map((x) => `<li><strong>${x.numero}. ${e(x.nome)}:</strong> ${e(x.resumo)}</li>`).join('');
  return `<section class="verso" id="verso">
    <h2>Verso: as 8 etapas em uma linha</h2>
    <ol>${itens}</ol>
  </section>`;
}

const CSS = `
@page { size: A4; margin: 12mm 12mm 14mm; }
* { box-sizing: border-box; }
body { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; color: #111; margin: 0; background: #e9e9e9; }
.folha { background: #fff; width: 210mm; min-height: 297mm; margin: 12px auto; padding: 12mm; }
header h1 { font-size: 16pt; margin: 0 0 6px; }
.campos { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.contadores { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 8px 0; }
.contador { border: 1.5px solid #111; padding: 4px 8px; display: flex; flex-direction: column; }
.contador .rotulo { font-size: 8.5pt; }
.contador .valor { font-size: 18pt; font-weight: bold; }
.contador.alerta { background: #111; color: #fff; }
.regra { border: 2px solid #111; padding: 6px 8px; font-weight: bold; margin: 8px 0; }
.regra.livre { border-style: dashed; font-weight: normal; }
.secao { margin-top: 8px; }
h2 { font-size: 11.5pt; margin: 0 0 3px; border-bottom: 1.5px solid #111; padding-bottom: 2px; }
h2 small { font-weight: normal; font-size: 9pt; }
.nota { font-size: 8.5pt; color: #333; margin: 2px 0 4px; }
table { width: 100%; border-collapse: collapse; font-size: 9pt; }
th, td { border: 1px solid #666; padding: 3px 4px; text-align: left; vertical-align: top; }
th { background: #eee; font-size: 8.5pt; }
tr { break-inside: avoid; }
td.num, td.data, td.check { white-space: nowrap; }
td.check { text-align: center; width: 1%; }
td.maquina { min-width: 18mm; }
tr.vazio td { color: #555; font-style: italic; text-align: center; }
.caixa { display: inline-block; width: 11px; height: 11px; border: 1.3px solid #111; }
.pontilhado { display: inline-block; border-bottom: 1px dotted #111; height: 1em; vertical-align: bottom; }
.pontilhado.longa { display: block; width: 100%; height: 1.35em; }
.pontilhado.media { width: 60mm; }
.pontilhado.curta { width: 16mm; }
.liberacao p, #fechamento p { margin: 6px 0 0; }
.assinaturas { display: flex; gap: 16mm; margin-top: 10mm; }
#fechamento { break-inside: avoid; page-break-inside: avoid; }
.assinaturas div { flex: 1; font-size: 9pt; text-align: center; }
.assinatura { display: block; border-top: 1px solid #111; margin-bottom: 2px; }
.verso { break-before: page; page-break-before: always; padding-top: 4mm; }
.verso ol { list-style: none; padding: 0; font-size: 10.5pt; line-height: 1.8; }
.acoes { text-align: center; margin: 10px; }
.acoes button { font-size: 12pt; padding: 8px 18px; cursor: pointer; }
@media print {
  body { background: #fff; }
  .folha { width: auto; min-height: 0; margin: 0; padding: 0; }
  .acoes { display: none; }
  .contador.alerta { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

/** Gera a página HTML imprimível (A4) da Ordem do Dia. */
export function renderizarOrdemDoDia(o: OrdemDoDia): string {
  const gerente = o.gerenteDoDia ? `<strong>${e(o.gerenteDoDia)}</strong>` : linha('media');
  const regra = o.bloqueiaPedidosNovos
    ? `<p class="regra">Regra de hoje: existe pendência de ontem, então nenhum pedido novo pode começar até o pedido pendente terminar ou um proprietário liberar.</p>`
    : `<p class="regra livre">Regra de hoje: não há pendência de ontem. Siga a prioridade extrema e depois a fila do dia.</p>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ordem do Dia · ${e(o.dataPorExtenso)}</title>
<style>${CSS}</style>
</head>
<body>
<div class="acoes"><button type="button" onclick="window.print()">Imprimir</button></div>
<main class="folha">
  <header>
    <h1>Ordem do Dia · ${e(o.dataPorExtenso)}</h1>
    <div class="campos">
      <span>Gerente do dia: ${gerente}</span>
      <span>Chegada: ${HORA}</span>
    </div>
  </header>
  <div class="contadores">
    ${contador('Pendentes de ontem', o.contadores.pendentes, true)}
    ${contador('Prioridade extrema', o.contadores.prioridade)}
    ${contador('Fila do dia', o.contadores.fila)}
    ${contador('Travados', o.contadores.travados, true)}
  </div>
  ${regra}
  ${secaoPendentes(o)}
  ${secaoPrioridade(o)}
  ${secaoFila(o)}
  ${secaoTravados(o)}
  ${secaoFechamento()}
  ${verso()}
</main>
</body>
</html>`;
}
