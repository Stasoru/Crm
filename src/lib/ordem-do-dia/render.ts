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
    <h2><span class="n">1</span>Pendentes de ontem <small>(fazer primeiro)</small></h2>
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
    <h2><span class="n">2</span>Prioridade extrema</h2>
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
    <h2><span class="n">3</span>Fila do dia <small>(por prazo de entrega)</small></h2>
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
    <h2><span class="n">4</span>Travados <small>(chamar quem libera)</small></h2>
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
    <h2><span class="n">5</span>Fechamento do dia</h2>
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
    <h2><span class="n">↺</span>Verso: as 8 etapas em uma linha</h2>
    <ol>${itens}</ol>
  </section>`;
}

const CSS = `
/* Identidade Beco Diagonal (becodiagonal.net): preto, dourado, Sora + Manrope.
   No papel o fundo é branco para poupar tinta; o dourado entra nos detalhes. */
:root {
  --ouro: hsl(39 88% 57%);
  --ouro-escuro: hsl(36 80% 38%);
  --ouro-fundo: hsl(42 90% 95%);
  --preto: hsl(0 0% 6%);
  --cinza: hsl(0 0% 40%);
  --linha: hsl(0 0% 78%);
  --titulo: 'Sora', 'Manrope', Arial, sans-serif;
  --corpo: 'Manrope', Arial, Helvetica, sans-serif;
}
@page { size: A4; margin: 12mm 12mm 14mm; }
* { box-sizing: border-box; }
body { font-family: var(--corpo); font-size: 10pt; color: var(--preto); margin: 0; background: hsl(0 0% 6%); }
.folha { background: #fff; width: 210mm; min-height: 297mm; margin: 0 auto 28px; padding: 12mm; box-shadow: 0 20px 60px -10px hsl(0 0% 0% / .8), 0 0 0 1px hsl(39 88% 57% / .15); }
.cabecalho { display: flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 3px solid var(--ouro); margin-bottom: 8px; }
.cabecalho img { height: 46px; width: auto; }
.cabecalho .marca { font-family: var(--titulo); font-weight: 800; font-size: 13pt; letter-spacing: -.3px; line-height: 1; }
.cabecalho .marca b { color: var(--ouro-escuro); }
.cabecalho .marca small { display: block; font-family: var(--corpo); font-size: 6.5pt; letter-spacing: .32em; color: var(--cinza); margin-top: 3px; font-weight: 700; }
.cabecalho .titulo { margin-left: auto; text-align: right; }
.cabecalho .sobretitulo { font-size: 6.5pt; letter-spacing: .4em; text-transform: uppercase; color: var(--ouro-escuro); font-weight: 800; }
header h1 { font-family: var(--titulo); font-size: 15pt; font-weight: 800; letter-spacing: -.4px; margin: 2px 0 0; }
.campos { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.contadores { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 8px 0; }
.contador { border: 1px solid var(--linha); border-top: 3px solid var(--ouro); border-radius: 4px; padding: 4px 8px; display: flex; flex-direction: column; }
.contador .rotulo { font-size: 7.5pt; text-transform: uppercase; letter-spacing: .08em; font-weight: 700; color: var(--cinza); }
.contador .valor { font-family: var(--titulo); font-size: 18pt; font-weight: 800; line-height: 1.1; }
.contador.alerta { background: var(--preto); border-color: var(--preto); border-top-color: var(--ouro); color: #fff; }
.contador.alerta .rotulo { color: hsl(0 0% 75%); }
.contador.alerta .valor { color: var(--ouro); }
.regra { border: 1.5px solid var(--preto); border-left: 6px solid var(--ouro); border-radius: 4px; padding: 6px 10px; font-weight: 700; margin: 8px 0; }
.regra.livre { border-style: dashed; border-left: 6px solid var(--ouro); font-weight: 500; }
.secao { margin-top: 9px; }
h2 { font-family: var(--titulo); font-size: 11pt; font-weight: 700; margin: 0 0 4px; border-bottom: 1.5px solid var(--preto); padding-bottom: 3px; display: flex; align-items: baseline; gap: 6px; }
h2 .n { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 4px; background: var(--ouro); color: var(--preto); font-size: 9pt; font-weight: 800; align-self: center; }
h2 small { font-family: var(--corpo); font-weight: 500; font-size: 8.5pt; color: var(--cinza); }
.nota { font-size: 8.5pt; color: hsl(0 0% 25%); margin: 2px 0 4px; }
table { width: 100%; border-collapse: collapse; font-size: 9pt; }
th, td { border: 1px solid var(--linha); padding: 3px 5px; text-align: left; vertical-align: top; }
th { background: var(--preto); color: #fff; font-size: 7.5pt; text-transform: uppercase; letter-spacing: .06em; font-weight: 700; border-color: var(--preto); }
tbody tr:nth-child(even) td { background: hsl(40 30% 97%); }
tr { break-inside: avoid; }
td.num { font-family: var(--titulo); font-weight: 700; }
td.num, td.data, td.check { white-space: nowrap; }
td.check { text-align: center; width: 1%; }
td.maquina { min-width: 18mm; }
tr.vazio td { color: var(--cinza); font-style: italic; text-align: center; }
.caixa { display: inline-block; width: 11px; height: 11px; border: 1.3px solid var(--preto); border-radius: 2px; }
.pontilhado { display: inline-block; border-bottom: 1px dotted var(--preto); height: 1em; vertical-align: bottom; }
.pontilhado.longa { display: block; width: 100%; height: 1.35em; }
.pontilhado.media { width: 60mm; }
.pontilhado.curta { width: 16mm; }
.liberacao { background: var(--ouro-fundo); border: 1px solid hsl(39 70% 80%); border-radius: 4px; padding: 2px 8px 6px; margin-top: 5px; }
.liberacao p, #fechamento p { margin: 6px 0 0; }
.assinaturas { display: flex; gap: 16mm; margin-top: 10mm; }
#fechamento { break-inside: avoid; page-break-inside: avoid; }
.assinaturas div { flex: 1; font-size: 9pt; text-align: center; }
.assinatura { display: block; border-top: 1.5px solid var(--preto); margin-bottom: 2px; }
.verso { break-before: page; page-break-before: always; padding-top: 4mm; }
.verso ol { list-style: none; padding: 0; font-size: 10.5pt; line-height: 1.8; }
.verso li { border-left: 3px solid var(--ouro); padding-left: 8px; margin-bottom: 4px; }
.barra { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 14px; padding: 12px 24px; margin-bottom: 22px;
  background: hsl(0 0% 6% / .85); backdrop-filter: blur(12px); border-bottom: 1px solid hsl(0 0% 16%); color: hsl(40 30% 97%); }
.barra img { height: 34px; }
.barra .marca-barra { font-family: var(--titulo); font-weight: 800; font-size: 1rem; letter-spacing: -.4px; line-height: 1; }
.barra .marca-barra b { color: var(--ouro); }
.barra a.voltar { color: hsl(0 0% 70%); text-decoration: none; font-weight: 600; margin-left: 10px; }
.barra a.voltar:hover { color: var(--ouro); }
.barra button { margin-left: auto; background: var(--ouro); color: var(--preto); border: 0; padding: 11px 22px; font: 700 .8rem var(--corpo); letter-spacing: .1em; text-transform: uppercase; cursor: pointer; transition: transform .15s, box-shadow .2s; }
.barra button:hover { background: hsl(45 90% 65%); box-shadow: 0 12px 40px -8px hsl(39 88% 57% / .45); transform: translateY(-1px); }
@media print {
  body { background: #fff; }
  .folha { width: auto; min-height: 0; margin: 0; padding: 0; box-shadow: none; }
  .barra { display: none; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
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
<link rel="icon" href="/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Sora:wght@600;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style>
</head>
<body>
<div class="barra">
  <img src="/logo.png" alt="">
  <span class="marca-barra">BECO<b>DIAGONAL</b></span>
  <a class="voltar" href="/">← Quadro da produção</a>
  <button type="button" onclick="window.print()">Imprimir</button>
</div>
<main class="folha">
  <header>
    <div class="cabecalho">
      <img src="/logo.png" alt="">
      <span class="marca">BECO<b>DIAGONAL</b><small>PRODUÇÃO</small></span>
      <div class="titulo">
        <span class="sobretitulo">Gerente do dia</span>
        <h1>Ordem do Dia · ${e(o.dataPorExtenso)}</h1>
      </div>
    </div>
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
