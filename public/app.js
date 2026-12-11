'use strict';

const estado = { etapas: [], maquinas: [], pedidos: [], busca: '', proprietarios: [], painel: null };
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtData = (iso) => iso.split('-').reverse().join('/');
const hoje = () => new Date().toLocaleDateString('en-CA');
const doisDigitos = (n) => String(n).padStart(2, '0');
const servico = (t) => (t === 'gravacao' ? 'Gravação' : 'Adesivagem');
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function api(url, opcoes = {}) {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opcoes });
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(corpo.erro || 'Erro ao falar com o servidor.');
  return corpo;
}

/* ---------- Aviso e efeitos ---------- */
let timerAviso;
function avisar(texto, erro = false) {
  const el = $('#aviso');
  el.textContent = texto;
  el.classList.toggle('erro-aviso', erro);
  el.classList.add('visivel');
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => el.classList.remove('visivel'), erro ? 5200 : 2800);
}

function faiscas(x, y) {
  if (semMovimento) return;
  for (let i = 0; i < 22; i++) {
    const f = document.createElement('span');
    const ang = Math.random() * Math.PI * 2;
    const dist = 40 + Math.random() * 90;
    f.className = 'faisca';
    f.style.left = `${x}px`;
    f.style.top = `${y}px`;
    f.style.setProperty('--fx', `${Math.cos(ang) * dist}px`);
    f.style.setProperty('--fy', `${Math.sin(ang) * dist}px`);
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 900);
  }
}

function tremer(el) {
  if (!el) return;
  el.classList.remove('tremer');
  void el.offsetWidth;
  el.classList.add('tremer');
}

/* ---------- Dados ---------- */
async function carregar() {
  [estado.pedidos, estado.painel] = await Promise.all([api('/api/pedidos'), api('/api/travas')]);
  desenharContadores();
  desenharPainelTravas();
  desenharQuadro();
}

function situacaoPrazo(p) {
  if (p.concluido) return '';
  if (p.prazo < hoje()) return 'vencido';
  if (p.prazo === hoje()) return 'hoje';
  return '';
}

function desenharContadores() {
  const abertos = estado.pedidos.filter((p) => !p.concluido);
  const atrasados = abertos.filter((p) => p.prazo < hoje()).length;
  const urgentes = abertos.filter((p) => p.prioridadeExtrema).length;
  const prontos = abertos.filter((p) => p.podeAvancar).length;
  const travados = abertos.filter((p) => p.travas.length).length;
  const c = (n, rotulo, sub, alerta) =>
    `<div class="contador ${alerta && n ? 'alerta' : ''}"><span class="circulo">${n}</span><span><span class="rotulo">${rotulo}</span><span class="sub">${sub}</span></span></div>`;
  $('#contadores').innerHTML = [
    c(abertos.length, 'Em produção', 'pedidos abertos'),
    c(atrasados, 'Atrasados', 'prazo vencido', true),
    c(urgentes, 'Prioridade extrema', 'passam na frente', true),
    c(travados, 'Travados', 'esperando liberação', true),
    c(prontos, 'Prontos', 'para avançar'),
  ].join('');
}

/* ---------- Travas e trava do dia anterior ---------- */
const hora = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function duracao(desdeIso) {
  const min = Math.max(0, Math.floor((Date.now() - Date.parse(desdeIso)) / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`;
}
const opcoes = (lista, vazio) => (vazio ? [`<option value="">${vazio}</option>`] : []).concat(lista.map((n) => `<option>${esc(n)}</option>`)).join('');

function desenharPainelTravas() {
  const { travas, diaAnterior } = estado.painel;
  let html = '';
  if (diaAnterior.bloqueado) {
    const lista = diaAnterior.pendentes.map((p) => `<b>#${esc(p.numero)}</b> ${esc(p.cliente)}`).join(', ');
    html += `<div class="faixa-trava">
      <div class="faixa-txt"><span class="etq trava">Trava do dia anterior</span>
        <p>Sobrou produção de ontem: ${lista}. Pedidos novos não saem da etapa 01 até terminar ou um proprietário liberar.</p></div>
      <form id="form-dia-anterior" class="form-linha">
        <select name="por" required aria-label="Quem libera">${opcoes(estado.proprietarios, 'Proprietário...')}</select>
        <input name="motivo" required placeholder="Motivo da liberação" aria-label="Motivo">
        <button class="btn-ouro" type="submit">Liberar</button>
      </form></div>`;
  } else if (diaAnterior.liberacao) {
    const l = diaAnterior.liberacao;
    html += `<div class="faixa-ok">Trava do dia anterior liberada por <b>${esc(l.por)}</b> às ${hora(l.em)}: ${esc(l.motivo)}</div>`;
  }
  if (travas.length) {
    html += `<div class="travas-lista">${travas.map((t) => `
      <button class="trava-item" data-pedido="${t.pedidoId}" type="button">
        <span class="l1"><b>#${esc(t.numero)}</b> ${esc(t.cliente)}<span class="parado">parado há ${duracao(new Date(Date.now() - t.paradoHaMs).toISOString())}</span></span>
        <span class="tipo">${esc(t.trava)}</span>
        <span class="quem">Quem libera: <b>${t.quemLibera.map(esc).join(', ')}</b> · último aviso há ${esc(t.ultimoAvisoHa)}</span>
      </button>`).join('')}</div>`;
  }
  $('#painel-travas').innerHTML = html;
  $('#painel-travas').hidden = !html;
  const f = $('#form-dia-anterior');
  if (f) f.onsubmit = async (ev) => {
    ev.preventDefault();
    const dados = Object.fromEntries(new FormData(f));
    try {
      await api('/api/dia-anterior/liberar', { method: 'POST', body: JSON.stringify(dados) });
      avisar(`Trava do dia anterior liberada por ${dados.por}.`);
      await carregar();
    } catch (e) { avisar(e.message, true); tremer(f); }
  };
  $$('.trava-item').forEach((b) => (b.onclick = () => abrirPedido(Number(b.dataset.pedido))));
}

function blocoTravas(p) {
  if (p.concluido) return '';
  const abertas = p.travas.map((t) => {
    const avisados = t.avisados.map((a) => `${esc(a.pessoa)} às ${hora(a.em)}`).join(' · ');
    const extra = t.tipo === 'defeito_sem_reposicao'
      ? `<fieldset class="mini"><legend>Decisão</legend>
           <label class="opcao"><input type="radio" name="decisaoDefeito" value="seguir_com_menos_pecas" required><span>Seguir com menos peças</span></label>
           <label class="opcao"><input type="radio" name="decisaoDefeito" value="aguardar_reposicao"><span>Seguir aguardando reposição</span></label></fieldset>`
      : t.tipo === 'cliente_sem_resposta'
        ? `<label class="opcao"><input type="checkbox" name="pecaIgualAoMockup" required><span>A peça ficou igual ao mockup</span></label>`
        : '';
    return `<div class="caixa-trava" data-trava="${esc(t.id)}">
      <div class="l1"><span class="etq trava">Travado</span><b>${esc(t.nome)}</b><span class="parado">parado há ${duracao(t.abertaEm)}</span></div>
      <p>${esc(t.descricao)}${t.validouProvaPiloto ? ` · prova piloto validada por ${esc(t.validouProvaPiloto)}` : ''}</p>
      <p class="quem">Quem libera: <b>${t.quemLibera.map(esc).join(', ')}</b><br>Avisados: ${avisados}</p>
      <form class="form-avisar form-linha">
        <select name="pessoa" aria-label="Quem avisar">${opcoes(t.quemLibera)}</select>
        <button class="btn-sec" type="submit">Avisei de novo</button>
      </form>
      <form class="form-liberar">
        <div class="form-linha">
          <select name="por" required aria-label="Quem está liberando">${opcoes(t.quemLibera, 'Quem libera...')}</select>
          <input name="motivo" required placeholder="Motivo da liberação" aria-label="Motivo">
        </div>
        ${extra}
        <button class="btn-ouro" type="submit">Liberar pedido</button>
      </form>
    </div>`;
  }).join('');
  const bloqueio = p.bloqueioDiaAnterior ? `<div class="caixa-trava suave"><span class="etq trava">Dia anterior</span> ${esc(p.bloqueioDiaAnterior)}</div>` : '';
  const podeTravar = !p.travas.length && p.travasPossiveis.length
    ? `<details class="travar"><summary>Travar este pedido</summary>
        <form id="form-travar">
          <label>Por que travou <select name="tipo" required>${p.travasPossiveis.map((t) => `<option value="${t.tipo}">${esc(t.nome)}</option>`).join('')}</select></label>
          <label>O que aconteceu <input name="descricao" required placeholder="Ex.: 3 canecas amassadas"></label>
          ${p.travasPossiveis.some((t) => t.tipo === 'cliente_sem_resposta') ? `<label>Quem validou a prova piloto <select name="validouProvaPiloto">${opcoes(estado.proprietarios, 'Escolha...')}</select></label>` : ''}
          <button class="btn-sec" type="submit">Travar e avisar quem libera</button>
        </form></details>`
    : '';
  return bloqueio + abertas + podeTravar;
}

function abrirPedido(id) {
  const p = estado.pedidos.find((x) => x.id === id);
  if (!p) return;
  desenharDetalhe(p);
  if (!$('#dlg-pedido').open) $('#dlg-pedido').showModal();
}

/* ---------- Quadro ---------- */
function cartao(p, i) {
  const prazo = situacaoPrazo(p);
  const feitos = p.checklist.length - p.pendentes;
  const pct = p.concluido ? 100 : Math.round((feitos / Math.max(p.checklist.length, 1)) * 100);
  const etiquetas = [
    p.travas.length ? '<span class="etq trava">Travado</span>' : '',
    p.pendenteDeOntem ? '<span class="etq ouro">De ontem</span>' : '',
    p.prioridadeExtrema ? '<span class="etq alerta">⚡ Prioridade</span>' : '',
    prazo === 'vencido' ? '<span class="etq alerta">Atrasado</span>' : '',
    !p.logoComVetor && p.etapaAtual === 1 && !p.concluido ? '<span class="etq ouro">Sem vetor</span>' : '',
    p.podeAvancar ? '<span class="etq ok">Pronto</span>' : '',
  ].join('');
  const progresso = p.concluido
    ? ''
    : `<div class="progresso ${p.podeAvancar ? 'pronto' : ''}"><div class="barra"><span style="width:${pct}%"></span></div><span class="txt">${feitos}/${p.checklist.length}</span></div>`;
  return `<button class="pedido ${p.prioridadeExtrema ? 'urgente' : ''} ${p.travas.length ? 'travado' : ''}" data-id="${p.id}" draggable="${!p.concluido}" style="--i:${i}"
      aria-label="Pedido ${esc(p.numero)}, ${esc(p.cliente)}, prazo ${fmtData(p.prazo)}">
    <div class="l1"><span class="num">#${esc(p.numero)}</span><span class="prazo ${prazo}">${prazo === 'hoje' ? 'Hoje' : fmtData(p.prazo)}</span></div>
    <div class="cliente">${esc(p.cliente)}</div>
    <div class="meta">${p.quantidade} un · ${servico(p.tipoServico)}${p.maquina ? ' · ' + esc(p.maquina) : ''}</div>
    ${etiquetas ? `<div class="etiquetas">${etiquetas}</div>` : ''}
    ${progresso}
  </button>`;
}

function coluna({ chave, rotulo, titulo, quem, lista, final }) {
  return `<section class="coluna ${final ? 'final' : ''}" data-etapa="${chave}">
    <div class="cabeca">
      <span class="numero-etapa">${rotulo}</span>
      <div class="titulos"><h2>${esc(titulo)}</h2><span class="quem">${esc(quem)}</span></div>
      <span class="qtd ${lista.length ? 'tem' : ''}">${lista.length}</span>
    </div>
    <div class="lista">${lista.length ? lista.map(cartao).join('') : '<p class="vazio">Nenhum pedido aqui</p>'}</div>
  </section>`;
}

function desenharQuadro() {
  const colunas = estado.etapas.map((e) =>
    coluna({
      chave: e.numero,
      rotulo: doisDigitos(e.numero),
      titulo: e.nome,
      quem: e.quemFaz,
      lista: estado.pedidos.filter((p) => !p.concluido && p.etapaAtual === e.numero),
    }),
  );
  colunas.push(
    coluna({ chave: 9, rotulo: '✓', titulo: 'Concluídos', quem: 'Qualidade e logística', lista: estado.pedidos.filter((p) => p.concluido), final: true }),
  );
  $('#quadro').innerHTML = colunas.join('');
  aplicarBusca();
  // a animação de entrada só roda na primeira vez
  requestAnimationFrame(() => setTimeout(() => $('#quadro').classList.add('ja-entrou'), 800));
}

function aplicarBusca() {
  const termo = estado.busca.trim().toLowerCase();
  for (const el of $$('.pedido')) {
    const p = estado.pedidos.find((x) => x.id === Number(el.dataset.id));
    const casa = !termo || `${p.numero} ${p.cliente} ${p.pvNumero}`.toLowerCase().includes(termo);
    el.classList.toggle('oculto', !casa);
  }
}

/* ---------- Inclinação 3D do cartão e das colunas ---------- */
const quadro = $('#quadro');
quadro.addEventListener('pointermove', (ev) => {
  if (semMovimento || ev.pointerType !== 'mouse') return;
  const c = ev.target.closest('.pedido');
  if (c) {
    const r = c.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width;
    const y = (ev.clientY - r.top) / r.height;
    c.style.setProperty('--ry', `${(x - 0.5) * 14}deg`);
    c.style.setProperty('--rx', `${(0.5 - y) * 12}deg`);
    c.style.setProperty('--mx', `${x * 100}%`);
    c.style.setProperty('--my', `${y * 100}%`);
  }
  for (const col of $$('.coluna', quadro)) {
    const r = col.getBoundingClientRect();
    const dx = (r.left + r.width / 2 - ev.clientX) / window.innerWidth;
    col.style.setProperty('--giro', `${Math.max(-1, Math.min(1, dx)) * -5}deg`);
  }
});
quadro.addEventListener('pointerout', (ev) => {
  const c = ev.target.closest('.pedido');
  if (c && !c.contains(ev.relatedTarget)) {
    c.style.setProperty('--rx', '0deg');
    c.style.setProperty('--ry', '0deg');
  }
});
quadro.addEventListener('pointerleave', () => $$('.coluna', quadro).forEach((c) => c.style.setProperty('--giro', '0deg')));

/* ---------- Arrastar para a próxima etapa ---------- */
let arrastado = null;
quadro.addEventListener('dragstart', (ev) => {
  const c = ev.target.closest('.pedido');
  if (!c) return;
  arrastado = estado.pedidos.find((p) => p.id === Number(c.dataset.id));
  c.classList.add('arrastando');
  ev.dataTransfer.effectAllowed = 'move';
  ev.dataTransfer.setData('text/plain', c.dataset.id);
  const destino = $(`.coluna[data-etapa="${arrastado.etapaAtual + 1}"]`);
  destino?.classList.add('destino');
});
quadro.addEventListener('dragend', () => {
  $$('.arrastando').forEach((e) => e.classList.remove('arrastando'));
  $$('.coluna.destino').forEach((e) => e.classList.remove('destino'));
  arrastado = null;
});
quadro.addEventListener('dragover', (ev) => {
  if (arrastado && ev.target.closest('.coluna')) ev.preventDefault();
});
quadro.addEventListener('drop', async (ev) => {
  const col = ev.target.closest('.coluna');
  if (!col || !arrastado) return;
  ev.preventDefault();
  const p = arrastado;
  const alvo = Number(col.dataset.etapa);
  if (alvo === p.etapaAtual) return;
  if (alvo !== p.etapaAtual + 1) {
    avisar('O pedido anda uma etapa por vez. Solte na coluna destacada.', true);
    return;
  }
  try {
    await api(`/api/pedidos/${p.id}/avancar`, { method: 'POST' });
    faiscas(ev.clientX, ev.clientY);
    avisar(alvo === 9 ? `Pedido #${p.numero} concluído!` : `Pedido #${p.numero} foi para ${doisDigitos(alvo)} · ${estado.etapas[alvo - 1].nome}`);
    await carregar();
  } catch (e) {
    avisar(e.message, true);
    tremer($(`.pedido[data-id="${p.id}"]`));
  }
});

/* ---------- Detalhe do pedido ---------- */
function trilha(p) {
  const partes = [];
  estado.etapas.forEach((e, i) => {
    const feito = p.concluido || e.numero < p.etapaAtual;
    const atual = !p.concluido && e.numero === p.etapaAtual;
    if (i) partes.push(`<span class="traco ${feito || atual ? 'feito' : ''}"></span>`);
    partes.push(`<span class="no ${feito ? 'feito' : atual ? 'atual' : ''}" title="${e.numero}. ${esc(e.nome)}">${feito ? '✓' : e.numero}</span>`);
  });
  return `<div class="trilha" aria-label="Etapa ${p.etapaAtual} de 8">${partes.join('')}</div>`;
}

function desenharDetalhe(p) {
  const etapa = estado.etapas.find((e) => e.numero === p.etapaAtual);
  const opcoesMaquina = ['<option value="">Não definida</option>']
    .concat(estado.maquinas.map((m) => `<option ${m === p.maquina ? 'selected' : ''}>${esc(m)}</option>`))
    .join('');
  const corpo = p.concluido
    ? '<div class="concluido-msg">✓ Pedido concluído e entregue para qualidade e logística.</div>'
    : `<h3>${doisDigitos(etapa.numero)} · ${esc(etapa.nome)}</h3>
       <p class="quem-faz">Quem faz: ${esc(etapa.quemFaz)}${etapa.regra === 'qualquer' ? ' · basta marcar uma das opções' : ''}</p>
       <ul class="checklist">${p.checklist
         .map((i) => `<li><label><input type="checkbox" data-item="${esc(i.id)}" ${i.marcado ? 'checked' : ''}><span>${esc(i.texto)}</span></label></li>`)
         .join('')}</ul>
       ${p.podeAvancar || p.travas.length || p.bloqueioDiaAnterior ? '' : '<p class="dica">Marque os itens acima para liberar o avanço. No quadro, você também pode arrastar o cartão para a próxima coluna.</p>'}`;

  $('#detalhe').className = 'detalhe';
  $('#detalhe').innerHTML = `
    <div class="cab">
      <div><p class="sobretitulo">Pedido</p><h2>#${esc(p.numero)} <span class="ouro">${esc(p.cliente)}</span></h2></div>
      <button type="button" class="fechar" id="fechar-detalhe" aria-label="Fechar">✕</button>
    </div>
    ${trilha(p)}
    <dl>
      <div><dt>PV</dt><dd>${esc(p.pvNumero)}</dd></div>
      <div><dt>Quantidade</dt><dd>${p.quantidade} un</dd></div>
      <div><dt>Prazo</dt><dd class="${situacaoPrazo(p) === 'vencido' ? 'ouro' : ''}">${fmtData(p.prazo)}</dd></div>
      <div><dt>Serviço</dt><dd>${servico(p.tipoServico)}</dd></div>
      <div><dt>Logo</dt><dd>${p.logoComVetor ? 'Com vetor' : 'Sem vetor'}</dd></div>
      <div><dt>Máquina</dt><dd><select id="sel-maquina" aria-label="Máquina">${opcoesMaquina}</select></dd></div>
      ${p.descricao ? `<div style="grid-column:1/-1"><dt>O que fazer</dt><dd>${esc(p.descricao)}</dd></div>` : ''}
    </dl>
    ${blocoTravas(p)}
    ${corpo}
    <p class="erro" id="erro-detalhe" role="alert"></p>
    ${p.concluido ? '' : `<div class="acoes"><button type="button" class="btn-ouro" id="btn-avancar" ${p.podeAvancar ? '' : 'disabled'}>${p.etapaAtual === 8 ? 'Concluir pedido ✓' : `Avançar para ${doisDigitos(p.etapaAtual + 1)} · ${esc(estado.etapas[p.etapaAtual].nome)} →`}</button></div>`}`;

  const atualizar = async (promessa) => {
    try {
      const novo = await promessa;
      await carregar();
      desenharDetalhe(novo);
      return novo;
    } catch (e) {
      $('#erro-detalhe').textContent = e.message;
    }
  };
  $('#fechar-detalhe').onclick = () => $('#dlg-pedido').close();
  $('#sel-maquina').onchange = (ev) =>
    atualizar(api(`/api/pedidos/${p.id}/maquina`, { method: 'PATCH', body: JSON.stringify({ maquina: ev.target.value || null }) }));
  $$('#detalhe [data-item]').forEach((cb) => {
    cb.onchange = () =>
      atualizar(api(`/api/pedidos/${p.id}/itens`, { method: 'POST', body: JSON.stringify({ etapa: p.etapaAtual, itemId: cb.dataset.item, marcado: cb.checked }) }));
  });
  const ft = $('#form-travar');
  if (ft) ft.onsubmit = (ev) => {
    ev.preventDefault();
    const dados = Object.fromEntries(new FormData(ft));
    atualizar(api(`/api/pedidos/${p.id}/travas`, { method: 'POST', body: JSON.stringify(dados) })).then((n) => n && avisar(`Pedido #${p.numero} travado. Quem libera já foi avisado.`));
  };
  $$('#detalhe .caixa-trava[data-trava]').forEach((cx) => {
    const tid = cx.dataset.trava;
    $('.form-avisar', cx).onsubmit = async (ev) => {
      ev.preventDefault();
      const pessoa = new FormData(ev.target).get('pessoa');
      await atualizar(api(`/api/travas/${tid}/avisos`, { method: 'POST', body: JSON.stringify({ pessoa }) }).then(() => api(`/api/pedidos/${p.id}`)));
      avisar(`Aviso para ${pessoa} registrado.`);
    };
    $('.form-liberar', cx).onsubmit = async (ev) => {
      ev.preventDefault();
      const f = new FormData(ev.target);
      const dados = { por: f.get('por'), motivo: f.get('motivo'), decisaoDefeito: f.get('decisaoDefeito') || undefined, pecaIgualAoMockup: f.get('pecaIgualAoMockup') === 'on' };
      const novo = await atualizar(api(`/api/travas/${tid}/liberar`, { method: 'POST', body: JSON.stringify(dados) }).then(() => api(`/api/pedidos/${p.id}`)));
      if (novo) avisar(`Pedido #${p.numero} liberado por ${dados.por}.`);
    };
  });
  const btn = $('#btn-avancar');
  if (btn) {
    btn.onclick = async (ev) => {
      const r = ev.currentTarget.getBoundingClientRect();
      const novo = await atualizar(api(`/api/pedidos/${p.id}/avancar`, { method: 'POST' }));
      if (novo) {
        faiscas(r.left + r.width / 2, r.top + r.height / 2);
        avisar(novo.concluido ? `Pedido #${novo.numero} concluído!` : `Pedido #${novo.numero} avançou para ${doisDigitos(novo.etapaAtual)} · ${estado.etapas[novo.etapaAtual - 1].nome}`);
      }
    };
  }
}

quadro.addEventListener('click', (ev) => {
  const el = ev.target.closest('.pedido');
  if (el) abrirPedido(Number(el.dataset.id));
});

/* ---------- Novo pedido ---------- */
function abrirNovo() {
  $('#erro-novo').textContent = '';
  $('#dlg-novo').showModal();
  $('#form-novo [name=numero]').focus();
}
$('#btn-novo').onclick = abrirNovo;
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
    const novo = await api('/api/pedidos', { method: 'POST', body: JSON.stringify(dados) });
    ev.target.reset();
    $('#dlg-novo').close();
    await carregar();
    avisar(`Pedido #${novo.numero} cadastrado em 01 · Receber o card`);
  } catch (e) {
    $('#erro-novo').textContent = e.message;
    tremer($('#dlg-novo'));
  }
});

/* ---------- Busca e atalhos ---------- */
$('#busca').addEventListener('input', (ev) => {
  estado.busca = ev.target.value;
  aplicarBusca();
});
document.addEventListener('keydown', (ev) => {
  const digitando = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || $('dialog[open]');
  if (digitando) return;
  if (ev.key === 'n' || ev.key === 'N') { ev.preventDefault(); abrirNovo(); }
  if (ev.key === '/') { ev.preventDefault(); $('#busca').focus(); }
});

(async function iniciar() {
  const cfg = await api('/api/etapas');
  estado.etapas = cfg.etapas;
  estado.maquinas = cfg.maquinas;
  estado.proprietarios = cfg.proprietarios;
  $('#form-novo select[name=maquina]').insertAdjacentHTML('beforeend', cfg.maquinas.map((m) => `<option>${esc(m)}</option>`).join(''));
  await carregar();
  setInterval(() => { if (!$('dialog[open]') && !arrastado) carregar(); }, 30000);
})();
