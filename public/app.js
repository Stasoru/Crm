'use strict';

const estado = { etapas: [], maquinas: [], pedidos: [] };
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtData = (iso) => iso.split('-').reverse().join('/');
const hoje = () => new Date().toLocaleDateString('en-CA');

async function api(url, opcoes = {}) {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opcoes });
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(corpo.erro || 'Erro ao falar com o servidor.');
  return corpo;
}

async function carregar() {
  estado.pedidos = await api('/api/pedidos');
  desenharQuadro();
}

function cartao(p) {
  const atrasado = !p.concluido && p.prazo < hoje();
  const etiquetas = [
    p.prioridadeExtrema ? '<span class="etiqueta alerta">Prioridade extrema</span>' : '',
    !p.logoComVetor && p.etapaAtual === 1 ? '<span class="etiqueta alerta">Sem vetor</span>' : '',
    p.podeAvancar ? '<span class="etiqueta ok">Pronto para avançar</span>' : '',
  ].join('');
  return `<button class="cartao ${p.prioridadeExtrema ? 'urgente' : ''} ${atrasado ? 'atrasado' : ''}" data-id="${p.id}">
    <div class="topo"><span>#${esc(p.numero)}</span><span>${fmtData(p.prazo)}</span></div>
    <div>${esc(p.cliente)}</div>
    <div class="meta">${p.quantidade} un · ${p.tipoServico === 'gravacao' ? 'Gravação' : 'Adesivagem'}${p.maquina ? ' · ' + esc(p.maquina) : ''}</div>
    <div class="meta">${etiquetas}${p.concluido ? '' : `${p.checklist.length - p.pendentes}/${p.checklist.length} itens`}</div>
  </button>`;
}

function desenharQuadro() {
  const colunas = estado.etapas.map((e) => {
    const lista = estado.pedidos.filter((p) => !p.concluido && p.etapaAtual === e.numero);
    return `<section class="coluna"><h2>${e.numero}. ${esc(e.nome)} <small>${lista.length}</small></h2>${lista.map(cartao).join('')}</section>`;
  });
  const concluidos = estado.pedidos.filter((p) => p.concluido);
  colunas.push(`<section class="coluna"><h2>Concluídos <small>${concluidos.length}</small></h2>${concluidos.map(cartao).join('')}</section>`);
  $('#quadro').innerHTML = colunas.join('');
}

function desenharDetalhe(p) {
  const etapa = estado.etapas.find((e) => e.numero === p.etapaAtual);
  const passos = estado.etapas
    .map((e) => `<span class="${p.concluido || e.numero < p.etapaAtual ? 'feito' : e.numero === p.etapaAtual ? 'atual' : ''}" title="${e.numero}. ${esc(e.nome)}"></span>`)
    .join('');
  const opcoesMaquina = ['<option value="">Não definida</option>']
    .concat(estado.maquinas.map((m) => `<option ${m === p.maquina ? 'selected' : ''}>${esc(m)}</option>`))
    .join('');
  const checklist = p.concluido
    ? '<p><strong>Pedido concluído.</strong> Entregue para qualidade e logística.</p>'
    : `<h3>Etapa ${etapa.numero}: ${esc(etapa.nome)}</h3>
       <p class="meta">Quem faz: ${esc(etapa.quemFaz)}${etapa.regra === 'qualquer' ? ' · basta uma das opções' : ''}</p>
       <ul class="checklist">${p.checklist
         .map((i) => `<li><label><input type="checkbox" data-item="${esc(i.id)}" ${i.marcado ? 'checked' : ''}> ${esc(i.texto)}</label></li>`)
         .join('')}</ul>`;
  $('#detalhe').innerHTML = `
    <h2>Pedido #${esc(p.numero)}</h2>
    <div class="passos">${passos}</div>
    <dl>
      <dt>Cliente</dt><dd>${esc(p.cliente)}</dd>
      <dt>PV</dt><dd>${esc(p.pvNumero)} · ${p.quantidade} un</dd>
      <dt>Prazo</dt><dd>${fmtData(p.prazo)}</dd>
      <dt>Serviço</dt><dd>${p.tipoServico === 'gravacao' ? 'Gravação' : 'Adesivagem'}</dd>
      <dt>Logo</dt><dd>${p.logoComVetor ? 'Com vetor' : 'Sem vetor'}</dd>
      ${p.descricao ? `<dt>O que fazer</dt><dd>${esc(p.descricao)}</dd>` : ''}
      <dt>Máquina</dt><dd><select id="sel-maquina">${opcoesMaquina}</select></dd>
    </dl>
    ${checklist}
    <p class="erro" id="erro-detalhe" role="alert"></p>
    <div class="acoes">
      <button type="button" id="fechar-detalhe">Fechar</button>
      ${p.concluido ? '' : `<button type="button" class="primario" id="btn-avancar" ${p.podeAvancar ? '' : 'disabled'}>${p.etapaAtual === 8 ? 'Concluir pedido' : 'Avançar para a etapa ' + (p.etapaAtual + 1)}</button>`}
    </div>`;

  const erro = (e) => ($('#erro-detalhe').textContent = e.message);
  const atualizar = async (promessa) => {
    try {
      const novo = await promessa;
      await carregar();
      desenharDetalhe(novo);
    } catch (e) { erro(e); }
  };
  $('#fechar-detalhe').onclick = () => $('#dlg-pedido').close();
  $('#sel-maquina').onchange = (ev) =>
    atualizar(api(`/api/pedidos/${p.id}/maquina`, { method: 'PATCH', body: JSON.stringify({ maquina: ev.target.value || null }) }));
  document.querySelectorAll('#detalhe [data-item]').forEach((cb) => {
    cb.onchange = () =>
      atualizar(api(`/api/pedidos/${p.id}/itens`, {
        method: 'POST',
        body: JSON.stringify({ etapa: p.etapaAtual, itemId: cb.dataset.item, marcado: cb.checked }),
      }));
  });
  const btn = $('#btn-avancar');
  if (btn) btn.onclick = () => atualizar(api(`/api/pedidos/${p.id}/avancar`, { method: 'POST' }));
}

$('#quadro').addEventListener('click', (ev) => {
  const el = ev.target.closest('.cartao');
  if (!el) return;
  const p = estado.pedidos.find((x) => x.id === Number(el.dataset.id));
  desenharDetalhe(p);
  $('#dlg-pedido').showModal();
});

$('#btn-novo').onclick = () => { $('#erro-novo').textContent = ''; $('#dlg-novo').showModal(); };
$('#cancelar-novo').onclick = () => $('#dlg-novo').close();
$('#form-novo').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const dados = {
    numero: f.get('numero'),
    cliente: f.get('cliente'),
    pvNumero: f.get('pvNumero'),
    quantidade: Number(f.get('quantidade')),
    prazo: f.get('prazo'),
    tipoServico: f.get('tipoServico'),
    logoComVetor: f.get('logoComVetor') === 'sim',
    maquina: f.get('maquina') || null,
    descricao: f.get('descricao'),
    prioridadeExtrema: f.get('prioridadeExtrema') === 'on',
  };
  try {
    await api('/api/pedidos', { method: 'POST', body: JSON.stringify(dados) });
    ev.target.reset();
    $('#dlg-novo').close();
    await carregar();
  } catch (e) {
    $('#erro-novo').textContent = e.message;
  }
});

(async function iniciar() {
  const cfg = await api('/api/etapas');
  estado.etapas = cfg.etapas;
  estado.maquinas = cfg.maquinas;
  $('#form-novo select[name=maquina]').insertAdjacentHTML('beforeend', cfg.maquinas.map((m) => `<option>${esc(m)}</option>`).join(''));
  await carregar();
})();
