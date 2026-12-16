// Urnapad: bloco de anotações para votar. Textos em textos.js e países em paises.js, os dois gerados por ferramentas/gerar.py.
const $ = (id) => document.getElementById(id);
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}

const Storage = {
  get: (k) => {
    try { return localStorage.getItem(k); } catch(e) { return window['__mem_' + k] || null; }
  },
  set: (k, v) => {
    try { localStorage.setItem(k, v); } catch(e) { window['__mem_' + k] = v; }
    salvarNoIndexedDB(k, v);
  }
};

function salvarNoIndexedDB(key, val) {
  try {
    const req = indexedDB.open('UrnapadDB', 1);
    req.onupgradeneeded = (e) => {
      e.target.result.createObjectStore('dados');
    };
    req.onsuccess = (e) => {
      const db = e.target.result;
      const tx = db.transaction('dados', 'readwrite');
      tx.objectStore('dados').put(val, key);
    };
  } catch(e) {}
}

/* ---------- idioma e país ---------- */
const DIREITA = ['ar', 'fa', 'he', 'ur'];
// O idioma mais próximo dos que o app tem. Entende os códigos antigos e as duas escritas do chinês.
function resolverIdioma(preferidos) {
  for (const tag of preferidos) {
    const p = String(tag).split(/[-_]/), l = ({ iw: 'he', in: 'id', tl: 'fil', no: 'nb', nn: 'nb' })[p[0].toLowerCase()] || p[0].toLowerCase();
    const c = l !== 'zh' ? l : (p.some(x => /^hant$/i.test(x)) || (!p.some(x => /^hans$/i.test(x)) && p.some(x => /^(tw|hk|mo)$/i.test(x)))) ? 'zh-Hant' : 'zh-Hans';
    if (TEXTOS[c]) return c;
  }
  return 'en';
}
const idiomaDoAparelho = () => resolverIdioma(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']);
let lg = TEXTOS[Storage.get('urnapad_idioma')] ? Storage.get('urnapad_idioma') : idiomaDoAparelho();
// Data e número seguem a região do aparelho quando é o mesmo idioma (pt-PT, en-GB)
const local = () => (navigator.languages || []).find(x => resolverIdioma([x]) === lg) || lg;
const t = (k, ...v) => { const s = (TEXTOS[lg] && TEXTOS[lg][k]) || TEXTOS.en[k] || k; return v.length ? s.replace(/\{(\d)\}/g, (_, i) => v[i]) : s; };
const maiusculas = (s) => s.toLocaleUpperCase(local());

const TODOS_PAISES = 'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(' ');
function nomePais(c) { try { return new Intl.DisplayNames([local()], { type: 'region' }).of(c) || c; } catch (e) { return c; } }
function nomeIdioma(c) { try { const n = new Intl.DisplayNames([c], { type: 'language' }).of(c); return n.charAt(0).toLocaleUpperCase(c) + n.slice(1); } catch (e) { return c; } }
const bandeira = (c) => String.fromCodePoint(...[...c].map(x => 0x1F1A5 + x.charCodeAt(0)));
let pais = Storage.get('urnapad_pais') || '';
// Onde o aparelho está: rede do celular, depois o chip, depois a região do sistema. Nunca a localização.
async function detectarPais() {
  if (TODOS_PAISES.includes(pais)) return;
  const P = nativo(); let r = {};
  if (P && P.regiao) { try { r = await P.regiao(); } catch (e) { /* segue pela região do idioma */ } }
  const daLingua = (navigator.languages || []).map(x => { try { return new Intl.Locale(x).region; } catch (e) { return ''; } });
  pais = [r.rede, r.chip, r.sistema, ...daLingua].map(x => String(x || '').toUpperCase()).find(x => TODOS_PAISES.includes(x)) || 'BR';
}
// O nome na língua do app; se não houver, o termo oficial do país, que é o que está na cédula
const nomeLocal = (m, idiomas) => m[lg] || m[lg.split('-')[0]] || (idiomas || []).map(i => m[i]).find(Boolean) || m.en || Object.values(m)[0] || '';

/* ---------- votações e formas de votar ---------- */
// num: número · nome: escolhe um · varios: escolhe até N · ordem: 1, 2, 3 · lista: partido e preferências · sim: sim ou não
const FORMAS = ['num', 'nome', 'varios', 'ordem', 'lista', 'sim'];
const MAX_VOTOS = 20, MAX_DIGITOS = 8, MAX_NOMES = 25, MAX_TEXTO = 80;
const ficha = (p) => PAISES[p] || null;
const tipoDe = (p, id) => { const f = ficha(p); return f ? f.tipos.find(x => x.id === id) || null : null; };
const temQuantidade = (f) => f === 'varios' || f === 'ordem' || f === 'lista';
function ajustarVoto(x) {
  const voto = FORMAS.includes(x.voto) ? x.voto : 'num', n = Math.round(Number(x.max)) || 0;
  const r = { id: x.id, nome: x.nome, voto };
  if (voto === 'num') r.digitos = Math.min(MAX_DIGITOS, Math.max(1, Math.round(Number(x.digitos)) || 2));
  if (temQuantidade(voto)) r.max = Math.min(MAX_NOMES, Math.max(1, n || 3));
  return r;
}
function cargosDoTipo(p, tipo, turno) {
  const f = ficha(p), x = tipoDe(p, tipo);
  if (!x) return [ajustarVoto(p === 'BR' ? { id: 'cargo_1', nome: '', voto: 'num', digitos: 2 } : { id: 'cargo_1', nome: '', voto: 'nome' })];
  return x.cargos.filter(c => turno !== 2 || c.segundo).map(c => ajustarVoto({ id: c.id, nome: nomeLocal(c.nome, f.idiomas).slice(0, 60), voto: c.voto, digitos: c.digitos, max: c.max }));
}
const nomeTipo = (c) => { const x = tipoDe(c.pais, c.tipo); return x ? nomeLocal(x.nome, ficha(c.pais).idiomas) : t('propria'); };
const rotuloLista = (c) => nomeTipo(c) + (c.turno ? ` · ${t('turno_n', c.turno)}` : '');
const curto = (n) => n.length > 18 ? n.slice(0, 17) + '…' : n;

// Posição vazia no meio fica como "_": sem isso, 1_34 viraria 134
const limparNumero = (v, qtd) => String(v == null ? '' : v).replace(/[^\d_]/g, '').slice(0, qtd || MAX_DIGITOS).replace(/_+$/, '');
const linhasDe = (v) => String(v == null ? '' : v).split('\n').map(x => x.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_TEXTO));
// Cada resposta é guardada como texto: número, "s"/"n" ou uma linha por nome (em "lista", a 1ª linha é o partido)
function limparValor(v, x) {
  if (x.voto === 'num') return limparNumero(v, x.digitos);
  if (x.voto === 'sim') return v === 's' || v === 'n' ? v : '';
  const l = linhasDe(v);
  if (x.voto === 'nome') return l.find(Boolean) || '';
  if (x.voto === 'lista') { const r = [l[0], ...l.slice(1).filter(Boolean).slice(0, x.max)]; return r.some(Boolean) ? r.join('\n') : ''; }
  return l.filter(Boolean).slice(0, x.max).join('\n');
}
// Como a resposta aparece no texto, no PDF e no papel. Em branco, deixa lugar para escrever à caneta.
function linhasDoVoto(x, v) {
  const vazio = '________________', l = v ? String(v).split('\n') : [];
  if (x.voto === 'num') return [Array.from({ length: x.digitos }, (_, k) => /\d/.test((v || '')[k] || '') ? v[k] : '_').join(' ')];
  if (x.voto === 'sim') return [`${v === 's' ? '☒' : '☐'} ${t('sim')}     ${v === 'n' ? '☒' : '☐'} ${t('nao')}`];
  if (x.voto === 'nome') return [l[0] || vazio];
  if (x.voto === 'lista') return [l[0] || vazio, ...(l.length > 1 ? l.slice(1).map(n => '   • ' + n) : [])];
  const n = l.length ? l : Array(Math.min(x.max, 3)).fill(vazio);
  return n.map((s, i) => (x.voto === 'ordem' ? `${i + 1}. ` : '• ') + s);
}
const quantoPode = (x) => x.voto === 'num' ? t('q_digitos', x.digitos) : temQuantidade(x.voto) ? t('f_' + x.voto) + ' · ' + t('q_max', x.max) : t('f_' + x.voto);

const NOME_PARA_ID = { 'Deputado Federal': 'dep_fed', 'Deputado Estadual': 'dep_est', 'Deputado Estadual / Distrital': 'dep_est', 'Senador (1ª Vaga)': 'sen_1', 'Senador (2ª Vaga)': 'sen_2', 'Governador': 'gov', 'Presidente da República': 'pres' };
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Aceita os formatos antigos: sem tipo nem cargos (eleição geral do Brasil) e sem país (Brasil). Null se não for uma lista.
function normalizarItem(c, seq) {
  if (!c || typeof c !== 'object') return null;
  const p = TODOS_PAISES.includes(c.pais) ? c.pais : 'BR';
  const tipo = c.tipo === 'outra' ? 'outra' : tipoDe(p, c.tipo) ? c.tipo : (c.tipo ? 'outra' : 'geral');
  const ids = new Set();
  let cargos = (Array.isArray(c.cargos) ? c.cargos : []).slice(0, MAX_VOTOS).map((x, i) => {
    let id = String((x && x.id) || '').replace(/[^\w-]/g, '').slice(0, 30) || 'cargo_' + (i + 1);
    while (ids.has(id)) id += 'x';
    ids.add(id);
    return ajustarVoto({ id, nome: String((x && x.nome) || '').trim().slice(0, 60) || t('voto_n', i + 1), voto: x && x.voto, digitos: x && x.digitos, max: x && x.max });
  });
  const turno = tipo === 'outra' || !(tipoDe(p, tipo) || {}).turnos || tipoDe(p, tipo).turnos < 2 ? 0 : (c.turno === 2 ? 2 : 1);
  if (!cargos.length) cargos = cargosDoTipo(p, tipo, turno);
  const dados = {}, origem = (c.dados && typeof c.dados === 'object') ? c.dados : {};
  for (const [k, v] of Object.entries(origem)) { const x = cargos.find(y => y.id === k || y.id === NOME_PARA_ID[k]); if (x) dados[x.id] = limparValor(v, x); }
  const idNum = Number(c.id);
  return { id: Number.isFinite(idNum) && idNum > 0 ? idNum : Date.now() + (seq || 0), titulo: String(c.titulo || '').trim().slice(0, 60) || t('lista_n', (seq || 0) + 1),
    pais: p, tipo, turno, cargos, em: Number(c.em) > 0 ? Number(c.em) : 0, data: typeof c.data === 'string' ? c.data : '', dados };
}
function normalizarLista(lista) {
  const vistos = new Set(), out = [];
  (Array.isArray(lista) ? lista : []).forEach((c, i) => { const n = normalizarItem(c, i); if (!n) return; while (vistos.has(n.id)) n.id++; vistos.add(n.id); out.push(n); });
  return out;
}
const dataHora = (ms) => new Date(ms).toLocaleString(local(), { dateStyle: 'short', timeStyle: 'short' });
const dataDe = (c) => c.em ? dataHora(c.em) : c.data;
const carimbar = (c) => { c.em = Date.now(); c.data = dataHora(c.em); };

let listas = [];
try { listas = normalizarLista(JSON.parse(Storage.get('listas_db') || '[]')); } catch (e) { listas = []; }
let listaAtivaId = null;
let criacao = { pais: 'BR', tipo: 'outra', turno: 0, cargos: [] };
const idsUsados = new Set();   // voto tirado não devolve o id: a resposta antiga não pode reaparecer em outro
let editandoId = null;
let selecionados = new Set();
let draggingItemIndex = null;

function mostrarCustomAlert(titulo, mensagem, tipo = 'green') {
  document.getElementById('customAlertTitle').textContent = titulo;
  document.getElementById('customAlertMsg').textContent = mensagem;
  const iconBox = document.getElementById('customAlertIconBox');
  iconBox.className = 'modal-icon-circle ' + (tipo === 'red' ? 'modal-icon-red' : (tipo === 'blue' ? 'modal-icon-blue' : 'modal-icon-green'));
  document.getElementById('customAlertModal').classList.add('active');
}

function fecharCustomAlert() {
  document.getElementById('customAlertModal').classList.remove('active');
}

let callbackPrompt = null;
function mostrarCustomPrompt(titulo, valorInicial, callback) {
  const inp = document.getElementById('customPromptInput');
  inp.value = valorInicial;
  callbackPrompt = callback;
  document.getElementById('btnCustomPromptConfirm').onclick = () => {
    const val = inp.value.trim();
    if (val && callbackPrompt) callbackPrompt(val);
    fecharCustomPrompt();
  };
  document.getElementById('customPromptModal').classList.add('active');
  setTimeout(() => inp.focus(), 80);
}

function fecharCustomPrompt() {
  document.getElementById('customPromptModal').classList.remove('active');
  callbackPrompt = null;
}


/* ---------- cartões da lista aberta ---------- */
const X_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
function campoTexto(x, i, valor) {
  const ph = x.voto === 'nome' ? t('ph_nome') : x.voto === 'lista' ? (i ? t('ph_pref', i) : t('ph_lista')) : x.voto === 'ordem' ? t('ph_pref', i + 1) : t('ph_escolha', i + 1);
  const marca = x.voto === 'ordem' ? i + 1 : x.voto === 'lista' ? (i || '') : '•', sobe = x.voto === 'ordem' && i > 0 || x.voto === 'lista' && i > 1;
  return `<div class="voto-linha">${x.voto === 'nome' ? '' : `<b>${marca}</b>`}<input type="text" class="form-input campo-nome" maxlength="${MAX_TEXTO}" autocomplete="off" autocapitalize="words" enterkeyhint="next" placeholder="${esc(ph)}" aria-label="${esc(x.nome)}, ${esc(ph)}" value="${esc(valor || '')}" />${sobe ? `<button type="button" class="voto-sobe" aria-label="${esc(t('subir'))}">▲</button>` : ''}</div>`;
}
function corpoDoCartao(x, v) {
  if (x.voto === 'num') return `<div class="boxes${x.digitos > 5 ? ' muitos' : ''}" dir="ltr">${Array.from({ length: x.digitos }, (_, k) => `<input type="tel" inputmode="numeric" maxlength="1" class="digit-box" aria-label="${esc(x.nome)}, ${k + 1}/${x.digitos}" value="${/\d/.test((v || '')[k] || '') ? v[k] : ''}" />`).join('')}</div>`;
  if (x.voto === 'sim') return `<div class="voto-sim" role="group" aria-label="${esc(x.nome)}">${[['s', 'sim'], ['n', 'nao']].map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${v === k}">${t(n)}</button>`).join('')}</div>`;
  const l = v ? v.split('\n') : [], total = x.voto === 'nome' ? 1 : x.voto === 'lista' ? x.max + 1 : x.max;
  const mostra = Math.min(total, Math.max(x.voto === 'lista' ? 2 : Math.min(3, total), l.length + 1)); // sempre sobra um campo, até o máximo
  return `<div class="voto-nomes">${Array.from({ length: x.voto === 'nome' ? 1 : mostra }, (_, i) => campoTexto(x, i, l[i])).join('')}</div>`;
}
function montarCartoes(c) {
  $('cartoes').innerHTML = c.cargos.map((x, i) => `
    <div class="card forma-${x.voto}" data-cargo="${esc(x.id)}">
      <div class="card-header"><span class="cargo-nome">${esc(x.nome)}</span><span class="cargo-tag">${esc(t('a_votar', i + 1))}</span></div>
      ${temQuantidade(x.voto) ? `<p class="voto-dica">${esc(quantoPode(x))}</p>` : ''}
      <div class="voto-corpo">${corpoDoCartao(x, (c.dados || {})[x.id])}</div>
      <button type="button" class="btn-limpar-card" title="${esc(t('limpar'))}" aria-label="${esc(t('limpar'))}: ${esc(x.nome)}">${X_SVG}</button>
    </div>`).join('');
}
const listaAtiva = () => listas.find(x => x.id === listaAtivaId);
const votoDoCartao = (card) => listaAtiva().cargos.find(x => x.id === card.dataset.cargo);
function valorDoCartao(card, x) {
  if (x.voto === 'num') return limparNumero(Array.from(card.querySelectorAll('.digit-box')).map(i => i.value || '_').join(''), x.digitos);
  if (x.voto === 'sim') { const b = card.querySelector('[aria-pressed=true]'); return b ? b.dataset.v : ''; }
  return limparValor(Array.from(card.querySelectorAll('.campo-nome')).map(i => i.value).join('\n'), x);
}
const redesenharCorpo = (card, x, v) => { card.querySelector('.voto-corpo').innerHTML = corpoDoCartao(x, v); };

$('cartoes').addEventListener('input', (e) => {
  const alvo = e.target, card = alvo.closest('.card'), x = votoDoCartao(card);
  if (alvo.classList.contains('digit-box')) {
    alvo.value = alvo.value.replace(/\D/g, '');
    const campos = Array.from(document.querySelectorAll('.digit-box, .campo-nome')), i = campos.indexOf(alvo);
    if (alvo.value && campos[i + 1]) campos[i + 1].focus();
  } else if (temQuantidade(x.voto)) { // preencheu o último campo à vista: aparece mais um, até o máximo
    const caixa = card.querySelector('.voto-nomes'), campos = caixa.querySelectorAll('.campo-nome'), total = x.voto === 'lista' ? x.max + 1 : x.max;
    if (alvo.value && alvo === campos[campos.length - 1] && campos.length < total) caixa.insertAdjacentHTML('beforeend', campoTexto(x, campos.length, ''));
  }
  guardarAtual();
});
$('cartoes').addEventListener('keydown', (e) => {
  const alvo = e.target, campos = Array.from(document.querySelectorAll('.digit-box, .campo-nome')), i = campos.indexOf(alvo);
  if (i < 0) return;
  if (e.key === 'Backspace' && alvo.classList.contains('digit-box') && !alvo.value && i > 0) campos[i - 1].focus();
  if (e.key === 'Enter') { e.preventDefault(); if (campos[i + 1]) campos[i + 1].focus(); else alvo.blur(); }
});
// Ao tocar num número, ele fica selecionado: o próximo dígito digitado substitui o atual
$('cartoes').addEventListener('focusin', (e) => { if (e.target.classList.contains('digit-box')) setTimeout(() => { try { e.target.select(); } catch (err) { /* campo saiu da tela */ } }, 0); });
$('cartoes').addEventListener('click', (e) => {
  const card = e.target.closest('.card'); if (!card) return;
  const x = votoDoCartao(card), b = e.target.closest('button');
  if (!b) { if (!e.target.closest('input')) { const campos = Array.from(card.querySelectorAll('input')), vazio = campos.find(i => !i.value) || campos[0]; if (vazio) vazio.focus(); } return; }
  if (b.classList.contains('btn-limpar-card')) { redesenharCorpo(card, x, ''); guardarAtual(); const p = card.querySelector('input'); if (p) p.focus(); return; }
  if (b.dataset.v) { const liga = b.getAttribute('aria-pressed') !== 'true'; card.querySelectorAll('[data-v]').forEach(o => o.setAttribute('aria-pressed', o === b && liga)); guardarAtual(); return; }
  if (b.classList.contains('voto-sobe')) { // troca de lugar com o de cima
    const campos = Array.from(card.querySelectorAll('.campo-nome')), i = campos.indexOf(b.parentElement.querySelector('.campo-nome'));
    [campos[i - 1].value, campos[i].value] = [campos[i].value, campos[i - 1].value]; guardarAtual();
  }
});

/* ---------- criar lista e ajustar votos ---------- */
function novaCriacao(p) {
  const f = ficha(p), tipo = f ? f.tipos[0].id : 'outra', turno = f && f.tipos[0].turnos > 1 ? 1 : 0;
  criacao = { pais: p, tipo, turno, cargos: cargosDoTipo(p, tipo, turno), abrir: false };
}
function escolherTipo(tipo) {
  const x = tipoDe(criacao.pais, tipo);
  Object.assign(criacao, { tipo, abrir: false, turno: x && x.turnos > 1 ? 1 : 0 });
  criacao.cargos = cargosDoTipo(criacao.pais, tipo, criacao.turno);
  desenharCriacao();
}
function escolherTurno(n) { criacao.turno = n; criacao.abrir = false; criacao.cargos = cargosDoTipo(criacao.pais, criacao.tipo, n); desenharCriacao(); }

// Regra da cabine e fonte oficial do país: só o que foi conferido
function regraDoPais(p) {
  const f = ficha(p); if (!f) return { texto: t('r_confira'), fonte: '' };
  const r = [];
  if (f.celular === 'proibido') r.push(t('r_cel_nao')); else if (f.celular === 'permitido') r.push(t('r_cel_sim'));
  if (f.anotacao === 'permitida') r.push(t('r_nota_sim')); else if (f.anotacao === 'proibida') r.push(t('r_nota_nao'));
  if (f.anotacao === 'nao_definido') r.push(t('r_confira'));
  return { texto: r.join(' '), fonte: f.fonte || '' };
}
const htmlFonte = (u) => u ? ` <a href="${esc(u)}" target="_blank" rel="noopener">${esc(t('r_fonte'))}</a>` : '';

function desenharCriacao() {
  const f = ficha(criacao.pais), atual = tipoDe(criacao.pais, criacao.tipo);
  $('btnPais').innerHTML = `<span class="pais-band" aria-hidden="true">${bandeira(criacao.pais)}</span><span>${esc(nomePais(criacao.pais))}</span><i aria-hidden="true">›</i>`;
  $('paisNota').innerHTML = f ? (f.varia ? esc(t('r_varia')) : '') : esc(t('r_sem_ficha')); $('paisNota').hidden = !$('paisNota').innerHTML;
  const botao = (id, nome, sub) => `<button type="button" class="turno-pill${criacao.tipo === id ? ' active' : ''}" aria-pressed="${criacao.tipo === id}" data-tipo="${esc(id)}"><span class="turno-title">${esc(nome)}</span><span class="turno-sub">${esc(sub)}</span></button>`;
  $('tipos').innerHTML = (f ? f.tipos : []).map(x => botao(x.id, nomeLocal(x.nome, f.idiomas), t('votos_n', x.cargos.length))).join('') + botao('outra', t('propria'), t('propria_sub'));
  $('grupoTurno').style.display = atual && atual.turnos > 1 ? '' : 'none';
  $('turnos').innerHTML = [1, 2].map(n => `<button type="button" class="turno-pill${criacao.turno === n ? ' active' : ''}" aria-pressed="${criacao.turno === n}" data-turno="${n}"><span class="turno-title">${esc(t('turno_n', n))}</span><span class="turno-sub">${esc(t('votos_n', atual ? cargosDoTipo(criacao.pais, criacao.tipo, n).length : 0))}</span></button>`).join('');
  const ed = $('cargosEditor'), add = $('btnAddCargo');
  // Votação pronta: mostra o resumo e só abre o editor se a pessoa quiser mudar
  if (!criacao.abrir && criacao.tipo !== 'outra') {
    ed.innerHTML = `<ol class="cargos-resumo">${criacao.cargos.map(x => `<li><b>${esc(x.nome)}</b><small>${esc(quantoPode(x))}</small></li>`).join('')}</ol>`;
    add.style.display = ''; add.textContent = t('mudar_votos'); return;
  }
  add.textContent = t('add_voto');
  ed.innerHTML = criacao.cargos.map((x, i) => `
    <div class="cargo-linha" data-i="${i}">
      <b>${i + 1}</b>
      <input type="text" class="form-input" data-campo="nome" maxlength="60" value="${esc(x.nome)}" placeholder="${esc(t('voto_ph'))}" aria-label="${esc(t('voto_nome', i + 1))}" />
      <button type="button" class="cargo-tirar" data-acao="tirar" aria-label="${esc(t('tirar'))}: ${esc(x.nome || t('voto_n', i + 1))}">✕</button>
      <div class="cargo-forma"><select class="form-input" data-campo="voto" aria-label="${esc(t('como_marca'))}">${FORMAS.map(k => `<option value="${k}"${x.voto === k ? ' selected' : ''}>${esc(t('f_' + k))}</option>`).join('')}</select>
      ${x.voto === 'num' || temQuantidade(x.voto) ? `<div class="cargo-digitos"><button type="button" data-acao="menos" aria-label="${esc(t('menos'))}">−</button><span>${esc(x.voto === 'num' ? t('q_digitos', x.digitos) : t('q_max', x.max))}</span><button type="button" data-acao="mais" aria-label="${esc(t('mais'))}">+</button></div>` : ''}</div>
    </div>`).join('');
  add.style.display = criacao.cargos.length >= MAX_VOTOS ? 'none' : '';
}
$('tipos').addEventListener('click', (e) => { const b = e.target.closest('[data-tipo]'); if (b) escolherTipo(b.dataset.tipo); });
$('turnos').addEventListener('click', (e) => { const b = e.target.closest('[data-turno]'); if (b) escolherTurno(Number(b.dataset.turno)); });
$('cargosEditor').addEventListener('input', (e) => { const l = e.target.closest('.cargo-linha'); if (l && e.target.dataset.campo === 'nome') criacao.cargos[l.dataset.i].nome = e.target.value; });
$('cargosEditor').addEventListener('change', (e) => { const l = e.target.closest('.cargo-linha'); if (l && e.target.dataset.campo === 'voto') { const i = l.dataset.i; criacao.cargos[i] = ajustarVoto(Object.assign({}, criacao.cargos[i], { voto: e.target.value })); desenharCriacao(); } });
$('cargosEditor').addEventListener('click', (e) => {
  const b = e.target.closest('[data-acao]'); if (!b) return;
  const i = Number(b.closest('.cargo-linha').dataset.i), x = criacao.cargos[i], d = b.dataset.acao === 'mais' ? 1 : -1;
  if (b.dataset.acao === 'tirar') criacao.cargos.splice(i, 1);
  else criacao.cargos[i] = ajustarVoto(Object.assign({}, x, x.voto === 'num' ? { digitos: Math.max(1, x.digitos + d) } : { max: Math.max(1, x.max + d) }));
  desenharCriacao();
});
// Nunca repete: dois votos com o mesmo id misturariam as respostas
function idNovo() {
  let n = criacao.cargos.length + 1;
  while (criacao.cargos.some(x => x.id === 'cargo_' + n) || idsUsados.has('cargo_' + n)) n++;
  idsUsados.add('cargo_' + n); return 'cargo_' + n;
}
function adicionarCargo() {
  if (!criacao.abrir && criacao.tipo !== 'outra') { criacao.abrir = true; desenharCriacao(); return; }
  if (criacao.cargos.length >= MAX_VOTOS) return;
  const u = criacao.cargos[criacao.cargos.length - 1]; // o novo nasce com a mesma forma de votar do anterior
  criacao.cargos.push(ajustarVoto(u ? Object.assign({}, u, { id: idNovo(), nome: '' }) : { id: idNovo(), nome: '', voto: criacao.pais === 'BR' ? 'num' : 'nome' }));
  desenharCriacao();
  const nomes = document.querySelectorAll('#cargosEditor [data-campo=nome]'); nomes[nomes.length - 1].focus();
}
function telaCriacao(ajuste) {
  $('screenVoting').style.display = 'none'; $('screenWelcome').style.display = 'flex';
  $('welcomeTitle').textContent = t(ajuste ? 'ajustar_t' : 'pronto'); $('welcomeSub').textContent = t(ajuste ? 'ajustar_sub' : 'pronto_sub');
  $('criarTitulo').textContent = t(ajuste ? 'ajustar_t' : 'criar'); $('btnCriar').textContent = t(ajuste ? 'salvar_ajustes' : 'criar_abrir'); $('btnCancelarAjuste').hidden = !ajuste;
  desenharCriacao(); window.scrollTo(0, 0);
}
function mostrarTelaCriacao() {
  guardarAtual(); fecharDrawer(); listaAtivaId = null; editandoId = null;
  $('newListaName').value = t('lista_n', listas.length + 1); novaCriacao(pais || 'BR');
  $('appTitle').textContent = t('minhas'); $('appSubTitle').textContent = t('na_ordem'); telaCriacao(false);
}
function ajustarCargos() {
  const c = listaAtiva(); if (!c) return;
  guardarAtual(); listaAtivaId = null; editandoId = c.id; $('newListaName').value = c.titulo;
  criacao = { pais: c.pais, tipo: c.tipo, turno: c.turno, cargos: c.cargos.map(x => Object.assign({}, x)), abrir: true }; telaCriacao(true);
}
function confirmarCriacao() {
  const cargos = criacao.cargos.map(x => ajustarVoto(Object.assign({}, x, { nome: x.nome.trim() })));
  if (!cargos.length || cargos.some(x => !x.nome)) { mostrarCustomAlert(t('falta_nome'), t(cargos.length ? 'falta_nome_m' : 'nenhum_voto'), 'blue'); return; }
  const titulo = $('newListaName').value.trim() || t('lista_n', listas.length + 1), base = { titulo, pais: criacao.pais, tipo: criacao.tipo, turno: criacao.turno, cargos };
  let c = listas.find(x => x.id === editandoId);
  if (c) { // a resposta só continua se a forma de votar for a mesma
    const dados = {}; cargos.forEach(x => { const a = c.cargos.find(y => y.id === x.id); if (a && a.voto === x.voto && c.dados[x.id]) dados[x.id] = limparValor(c.dados[x.id], x); });
    Object.assign(c, base, { dados });
  } else { c = Object.assign({ id: Date.now(), dados: {} }, base); listas.unshift(c); }
  carimbar(c); salvarMemoria(); abrirLista(c.id);
}

function abrirLista(id) {
  const c = listas.find(x => x.id === id); if (!c) return;
  if (listaAtivaId !== c.id) guardarAtual();
  editandoId = null; listaAtivaId = c.id; fecharDrawer();
  $('screenWelcome').style.display = 'none'; $('screenVoting').style.display = 'flex';
  $('appTitle').textContent = c.titulo; $('appSubTitle').textContent = `${rotuloLista(c)} • ${t('toque_renomear')}`;
  montarCartoes(c);
  const r = regraDoPais(c.pais); $('avisoCabine').innerHTML = esc(r.texto) + htmlFonte(r.fonte);
  setTimeout(() => { const p = document.querySelector('#cartoes .digit-box'); if (p) p.focus(); }, 50);
}
function coletarDadosForm(c) { const dados = Object.assign({}, c.dados); document.querySelectorAll('#cartoes .card').forEach(k => { const x = c.cargos.find(y => y.id === k.dataset.cargo); if (x) dados[x.id] = valorDoCartao(k, x); }); return dados; }
// Guarda sem perguntar o que está na tela (a cada toque, ao trocar de lista ou sair do app)
function guardarAtual() {
  const c = listaAtiva(); if (!c) return;
  const dados = coletarDadosForm(c); if (c.cargos.every(x => (dados[x.id] || '') === (c.dados[x.id] || ''))) return;
  c.dados = dados; carimbar(c); salvarMemoria();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) guardarAtual(); });

function limparCampos() {
  const c = listaAtiva(); if (!c) return; guardarAtual(); if (!Object.values(c.dados).some(Boolean)) return;
  $('deleteModalTitle').textContent = t('limpar_t'); $('deleteModalMsg').textContent = t('limpar_m'); $('btnConfirmDeleteAction').textContent = t('limpar');
  acaoExclusaoConfirmada = () => { c.dados = {}; carimbar(c); salvarMemoria(); fecharModalDelete(); abrirLista(c.id); }; abrirModalDelete();
}
function salvarListaAtual() { const c = listaAtiva(); if (!c) return; c.dados = coletarDadosForm(c); carimbar(c); salvarMemoria(); mostrarCustomAlert(t('salva'), t('salva_m', c.titulo)); }
function renomearListaAtual() { const c = listaAtiva(); if (!c) return; mostrarCustomPrompt(t('renomear'), c.titulo, (n) => { c.titulo = n; salvarMemoria(); $('appTitle').textContent = n; }); }

const nativo = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AppInfo) || null;
function salvarMemoria() {
  const em = Date.now(), texto = JSON.stringify(listas);
  Storage.set('listas_db', texto); Storage.set('listas_salvo_em', String(em));
  // O navegador interno demora segundos para gravar em disco; o lado nativo confirma na hora
  const P = nativo(); if (P && P.guardar) P.guardar({ texto: JSON.stringify({ em, listas: texto }) }).catch(() => {});
}

function abrirDrawer() {
  renderizarListaSalvas();
  document.getElementById('overlay').classList.add('active');
  document.getElementById('drawer').classList.add('active');
}

function fecharDrawer() {
  document.getElementById('overlay').classList.remove('active');
  document.getElementById('drawer').classList.remove('active');
}

const IC = {
  comp: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
  imp: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  alca: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/></svg>'
};
const resumoVoto = (x, v) => !v ? '—' : x.voto === 'sim' ? t(v === 's' ? 'sim' : 'nao') : v.split('\n').filter(Boolean).join(', ');
function renderizarListaSalvas() {
  const container = $('savedList');
  if (!listas.length) { container.innerHTML = `<div class="saved-vazio">${esc(t('nenhuma'))}</div>`; atualizarBarraSelecao(); return; }
  container.innerHTML = listas.map((c, index) => {
    const on = c.id === listaAtivaId, d = c.dados || {}, cheia = Object.values(d).some(Boolean);
    const grade = cheia ? c.cargos.map(x => `<div><div class="grid-cell-label">${esc(curto(x.nome))}</div><div class="grid-cell-val${x.voto === 'num' ? '' : ' de-texto'}">${esc(resumoVoto(x, d[x.id]))}</div></div>`).join('') : `<div class="grid-vazia">${esc(t('vazia'))}</div>`;
    const bt = (cls, f, nome, dentro) => `<button class="${cls}" onclick="${f}" title="${esc(t(nome))}" aria-label="${esc(t(nome))}: ${esc(c.titulo)}">${dentro}</button>`;
    return `
      <div class="saved-card ${on ? 'is-active-card' : ''}" data-id="${c.id}" data-index="${index}" draggable="true" ondragstart="iniciarArrasto(event, ${index})" ondragover="sobrevoarArrasto(event)" ondrop="soltarArrasto(event, ${index})" ondragend="finalizarArrasto(event)">
        ${on ? `<span class="badge-in-use">${esc(t('em_uso'))}</span>` : ''}
        <div class="saved-card-top">
          <input type="checkbox" ${selecionados.has(c.id) ? 'checked' : ''} onchange="toggleSelecao(${c.id}, this.checked)" aria-label="${esc(c.titulo)}" style="width:16px; height:16px; cursor:pointer;" />
          <span class="drag-handle" aria-hidden="true">${IC.alca}</span>
          <span class="saved-title" onclick="abrirLista(${c.id})">${esc(c.titulo)}</span>
          <span class="cargo-tag">${bandeira(c.pais)} ${esc(c.turno ? t('turno_n', c.turno) : curto(nomeTipo(c)))}</span>
        </div>
        <div class="saved-date">${esc(dataDe(c))}</div>
        <div class="saved-grid">${grade}</div>
        <div class="saved-card-actions">
          <button class="btn-saved-open" onclick="abrirLista(${c.id})">${esc(t(on ? 'editando' : 'abrir'))}</button>
          ${bt('btn-saved-icon', `moverItem(${index}, -1)`, 'subir', '▲')}${bt('btn-saved-icon', `moverItem(${index}, 1)`, 'descer', '▼')}
          ${bt('btn-saved-icon', `compartilharListaUnica(${c.id})`, 'compartilhar', IC.comp)}${bt('btn-saved-icon', `imprimirListaUnica(${c.id})`, 'imprimir', IC.imp)}${bt('btn-saved-del', `solicitarExclusaoUnica(${c.id})`, 'excluir', X_SVG)}
        </div>
      </div>`;
  }).join('');
  atualizarBarraSelecao();
}

function iniciarArrasto(e, index) {
  draggingItemIndex = index;
  e.target.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function sobrevoarArrasto(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function soltarArrasto(e, targetIndex) {
  e.preventDefault();
  if (draggingItemIndex === null || draggingItemIndex === targetIndex) return;

  const item = listas.splice(draggingItemIndex, 1)[0];
  listas.splice(targetIndex, 0, item);
  salvarMemoria();
  renderizarListaSalvas();
}

function finalizarArrasto(e) {
  e.target.classList.remove('dragging');
  draggingItemIndex = null;
}

function moverItem(index, direcao) {
  const novoIndex = index + direcao;
  if (novoIndex < 0 || novoIndex >= listas.length) return;

  const item = listas.splice(index, 1)[0];
  listas.splice(novoIndex, 0, item);
  salvarMemoria();
  renderizarListaSalvas();
}

function toggleSelecao(id, check) {
  if (check) selecionados.add(id);
  else selecionados.delete(id);
  atualizarBarraSelecao();
}

function alternarSelecionarTodas(marcar) {
  if (marcar) {
    listas.forEach(c => selecionados.add(c.id));
  } else {
    selecionados.clear();
  }
  renderizarListaSalvas();
}

function atualizarBarraSelecao() {
  const bar = document.getElementById('batchBar');
  const chkAll = document.getElementById('chkSelectAll');
  const count = document.getElementById('batchCount');

  if (selecionados.size > 0) {
    bar.classList.remove('hidden');
    count.textContent = `${selecionados.size}`;
    chkAll.checked = (selecionados.size === listas.length && listas.length > 0);
  } else {
    bar.classList.add('hidden');
    chkAll.checked = false;
  }
}

let acaoExclusaoConfirmada = null;

function pedirExclusao(msg, ids) {
  $('deleteModalTitle').textContent = t('excluir'); $('deleteModalMsg').textContent = msg; $('btnConfirmDeleteAction').textContent = t('excluir');
  acaoExclusaoConfirmada = () => {
    const ativa = ids.includes(listaAtivaId); if (ativa) listaAtivaId = null;
    listas = listas.filter(x => !ids.includes(x.id)); ids.forEach(i => selecionados.delete(i)); salvarMemoria(); fecharModalDelete();
    if (ativa || !listas.length) mostrarTelaCriacao(); else renderizarListaSalvas();
  };
  abrirModalDelete();
}
function solicitarExclusaoUnica(id) { const c = listas.find(x => x.id === id); if (c) pedirExclusao(t('excluir_m', c.titulo), [id]); }
function confirmarExclusaoSelecionadas() { if (selecionados.size) pedirExclusao(t('excluir_n', selecionados.size), Array.from(selecionados)); }
function abrirModalDelete() {
  document.getElementById('confirmDeleteModal').classList.add('active');
  document.getElementById('btnConfirmDeleteAction').onclick = acaoExclusaoConfirmada;
}

function fecharModalDelete() {
  document.getElementById('confirmDeleteModal').classList.remove('active');
}


/* ---------- compartilhar ---------- */
const LINHA = '━━━━━━━━━━━━━━━━━━';
const tituloGeral = () => '🗳️ *' + maiusculas(t('minhas')) + '*';
// Negrito com *...* (WhatsApp e Telegram); nos demais apps o texto continua legível
function formatarTextoLista(c) {
  let s = `*${c.titulo}* · ${rotuloLista(c)}\n`; if (dataDe(c)) s += `📅 ${dataDe(c)}\n`; s += LINHA + '\n';
  c.cargos.forEach((x, i) => { s += `*${i + 1}. ${x.nome}*\n` + linhasDoVoto(x, (c.dados || {})[x.id]).map(l => `      ${l}\n`).join('') + '\n'; });
  return s + LINHA;
}
const textoCompartilhamento = (l) => `${tituloGeral()}${l.length > 1 ? ` (${l.length})` : ''}\n\n${l.map(formatarTextoLista).join('\n\n')}\nℹ️ ${t('confira')}`;
function abrirCompartilharAtual() { const c = listaAtiva(); if (!c) return; guardarAtual(); pedirFormatoCompartilhar([c]); }
function compartilharListaUnica(id) { guardarAtual(); const c = listas.find(x => x.id === id); if (c) pedirFormatoCompartilhar([c]); }
function compartilharSelecionadas() { guardarAtual(); if (selecionados.size) pedirFormatoCompartilhar(listas.filter(c => selecionados.has(c.id))); }
let listaParaCompartilhar = null;
function pedirFormatoCompartilhar(l) { listaParaCompartilhar = l; $('formatoModalMsg').textContent = l.length === 1 ? l[0].titulo : t('listas_n', l.length); $('formatoModal').classList.add('active'); }
function fecharModalFormato() { $('formatoModal').classList.remove('active'); listaParaCompartilhar = null; }
function escolherFormato(tipo) { const l = listaParaCompartilhar; fecharModalFormato(); if (!l) return; if (tipo === 'pdf') compartilharPdf(l); else dispararCompartilhar(textoCompartilhamento(l)); }
const cancelou = (e) => /cancel|abort/i.test(String((e && (e.name + ' ' + e.message)) || e));
function dispararCompartilhar(texto) {
  const S = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
  const copiar = (e) => { if (e && cancelou(e)) return; if (navigator.clipboard) navigator.clipboard.writeText(texto).then(() => mostrarCustomAlert(t('copiado'), t('confira')), () => mostrarCustomAlert(t('erro'), '', 'red')); };
  if (S) S.share({ title: 'Urnapad', text: texto, dialogTitle: t('compartilhar') }).catch(copiar);
  else if (navigator.share) navigator.share({ title: 'Urnapad', text: texto }).catch(copiar); else copiar();
}

/* ---------- PDF em A4, sem bibliotecas ---------- */
const PDF = {
  mm: (v) => (v * 72 / 25.4).toFixed(2),
  cor: (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255).toFixed(3)).join(' ');
  },
  str: (t) => {
    let o = '';
    for (const ch of String(t == null ? '' : t)) {
      const c = ch.codePointAt(0);
      if (c === 0xFE0F || c === 0x200D) continue;
      const troca = { 0x2013: '-', 0x2014: '-', 0x2018: "'", 0x2019: "'", 0x201C: '"', 0x201D: '"', 0x2026: '...', 0x2022: '-' }[c];
      if (troca) { o += troca; continue; }
      const b = (c > 255 || (c >= 0x80 && c <= 0x9F) || c < 32) ? '?' : ch;
      o += (b === '\\' || b === '(' || b === ')') ? '\\' + b : b;
    }
    return o;
  }
};

function pdfPagina() {
  const ops = [];
  const P = (x, y) => PDF.mm(x) + ' ' + PDF.mm(297 - y);
  return {
    ops,
    rect(x, y, w, h, r, o) {
      const k = 0.5523 * r;
      const pts = [];
      pts.push(P(x + r, y) + ' m');
      pts.push(P(x + w - r, y) + ' l');
      pts.push(P(x + w - r + k, y) + ' ' + P(x + w, y + r - k) + ' ' + P(x + w, y + r) + ' c');
      pts.push(P(x + w, y + h - r) + ' l');
      pts.push(P(x + w, y + h - r + k) + ' ' + P(x + w - r + k, y + h) + ' ' + P(x + w - r, y + h) + ' c');
      pts.push(P(x + r, y + h) + ' l');
      pts.push(P(x + r - k, y + h) + ' ' + P(x, y + h - r + k) + ' ' + P(x, y + h - r) + ' c');
      pts.push(P(x, y + r) + ' l');
      pts.push(P(x, y + r - k) + ' ' + P(x + r - k, y) + ' ' + P(x + r, y) + ' c');
      let pre = '';
      if (o.fill) pre += PDF.cor(o.fill) + ' rg ';
      if (o.stroke) pre += PDF.cor(o.stroke) + ' RG ' + PDF.mm(o.lw || 0.3) + ' w ';
      ops.push(pre + pts.join(' ') + ' h ' + (o.fill && o.stroke ? 'B' : (o.fill ? 'f' : 'S')));
    },
    linha(x1, y1, x2, y2, lw, cor, tracejada) {
      ops.push(PDF.cor(cor) + ' RG ' + PDF.mm(lw) + ' w ' + (tracejada ? '[' + PDF.mm(1.2) + ' ' + PDF.mm(1) + '] 0 d ' : '[] 0 d ') +
        P(x1, y1) + ' m ' + P(x2, y2) + ' l S [] 0 d');
    },
    texto(x, y, t, tam, negrito, cor, espaco) {
      ops.push('BT /' + (negrito ? 'F2' : 'F1') + ' ' + tam + ' Tf ' + PDF.cor(cor) + ' rg ' +
        (espaco || 0) + ' Tc ' + P(x, y) + ' Td (' + PDF.str(t) + ') Tj ET');
    },
    meio(x, y, s, tam, neg, cor) { this.texto(x - larguraHelv(s, tam) / 2, y, s, tam, neg, cor); },
    largura: larguraHelv
  };
}
// Largura real na Helvetica-Bold, em mm
const HB = { ' ': 278, I: 278, J: 556, B: 722, C: 722, A: 722, D: 722, H: 722, K: 722, N: 722, R: 722, U: 722, E: 667, P: 667, S: 667, V: 667, X: 667, Y: 667, F: 611, L: 611, T: 611, Z: 611, G: 778, O: 778, Q: 778, M: 833, W: 944, f: 333, t: 333, i: 278, j: 278, l: 278, r: 389, m: 889, w: 778, z: 500, a: 556, c: 556, e: 556, k: 556, s: 556, v: 556, x: 556, y: 556, '.': 278, ',': 278, '/': 278, '-': 333, '(': 333, ')': 333, ':': 333, "'": 238, 'º': 365, 'ª': 370, '·': 278 };
function larguraHelv(s, tam) { let n = 0; for (const ch of String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')) n += HB[ch] || (/[0-9_]/.test(ch) ? 556 : 611); return n * tam / 1000 * 25.4 / 72; }

// Alfabetos que a Helvetica do PDF não tem (grego, cirílico, árabe, chinês...): a mesma página é desenhada com as letras do
// aparelho e entra no PDF como imagem. Da direita para a esquerda, a página inteira é espelhada, menos os números.
function pdfPaginaImagem() {
  const E = 1240 / 210, tela = document.createElement('canvas'); tela.width = 1240; tela.height = 1754; const g = tela.getContext('2d'), dir = DIREITA.includes(lg);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1240, 1754); g.scale(E, E); g.direction = dir ? 'rtl' : 'ltr'; const X = (x) => dir ? 210 - x : x;
  return { tela,
    rect(x, y, w, h, r, o) { g.beginPath(); g.roundRect(dir ? 210 - x - w : x, y, w, h, r); if (o.fill) { g.fillStyle = o.fill; g.fill(); } if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.lw || .3; g.stroke(); } },
    linha(a, b, c, d, lw, cor, trac) { g.beginPath(); g.setLineDash(trac ? [1.2, 1] : []); g.moveTo(X(a), b); g.lineTo(X(c), d); g.strokeStyle = cor; g.lineWidth = lw; g.stroke(); g.setLineDash([]); },
    texto(x, y, s, tam, neg, cor) { g.font = `${neg ? 700 : 400} ${tam * 25.4 / 72}px sans-serif`; g.textAlign = dir ? 'right' : 'left'; g.fillStyle = cor; g.fillText(String(s == null ? '' : s), X(x), y); },
    meio(x, y, s, tam, neg, cor) { g.font = `${neg ? 700 : 400} ${tam * 25.4 / 72}px sans-serif`; g.textAlign = 'center'; g.fillStyle = cor; g.fillText(s, X(x), y); },
    largura(s, tam) { g.font = `700 ${tam * 25.4 / 72}px sans-serif`; return g.measureText(String(s)).width; } };
}
let paginaPdf = pdfPagina;
const PASSA = /[^ -~ -ÿ–—‘’“”…•️‍\n☐☒]/;
const cabe = (pg, s, tam, max) => { const l = pg.largura(s, tam); return l > max ? Math.max(6, tam * max / l) : tam; };
function pdfDigitos(pg, direitaX, topoY, valor, qtd, w, h, gap, tam, lw) {
  const v = String(valor || ''), esp = pg.tela && DIREITA.includes(lg);
  for (let k = 0; k < qtd; k++) { // os números se leem sempre da esquerda para a direita
    const p = esp ? k + 1 : qtd - k, x = direitaX - p * w - (p - 1) * gap;
    pg.rect(x, topoY, w, h, w * 0.14, { fill: '#f1f5f9', stroke: '#0f172a', lw });
    if (/\d/.test(v[k] || '')) pg.meio(x + w / 2, topoY + h / 2 + 0.36 * tam * 25.4 / 72, v[k], tam, true, '#0f172a');
  }
}
function pdfCabecalho(pg, titulo, sub, turno) {
  pg.texto(10, 16, 'URNAPAD', 8.5, true, '#475569', 1.6); pg.texto(10, 26, titulo, cabe(pg, titulo, 22, 140), true, '#0f172a');
  if (sub) pg.texto(10, 32, sub, 9, false, '#475569');
  if (turno) { const s = maiusculas(t('turno_n', turno)), w = pg.largura(s, 9) + 7; pg.rect(200 - w, 11, w, 6.5, 3.25, { stroke: '#0f172a', lw: 0.4 }); pg.meio(200 - w / 2, 15.3, s, 9, true, '#0f172a'); }
  pg.linha(10, 36, 200, 36, 0.6, '#0f172a');
}
function pdfRodape(pg, y, texto) { pg.linha(10, y, 200, y, 0.3, '#94a3b8', true); pg.texto(10, y + 5, texto + '  ·  ' + t('impresso', dataHora(Date.now())), 8, false, '#64748b'); }
// ☐ e ☒ não existem na Helvetica: no PDF os quadrinhos são desenhados
function pdfSimNao(pg, x, y, v, tam) {
  for (const [k, n] of [['s', 'sim'], ['n', 'nao']]) { pg.rect(x, y - 4.2, 5, 5, 0.8, { stroke: '#0f172a', lw: 0.5 }); if (v === k) pg.meio(x + 2.5, y - 0.2, 'X', 12, true, '#0f172a'); pg.texto(x + 7, y, t(n), tam, true, '#0f172a'); x += 14 + pg.largura(t(n), tam) + 8; }
}
const alturaVoto = (x, v) => x.voto === 'num' ? 29 : 16 + Math.max(1, x.voto === 'sim' ? 1 : linhasDoVoto(x, v).length) * 7.4;
function pdfFolhaIndividual(c) {
  let pg = paginaPdf(); const paginas = [pg], sub = nomePais(c.pais) + '  ·  ' + nomeTipo(c) + (dataDe(c) ? '  ·  ' + dataDe(c) : '');
  pdfCabecalho(pg, c.titulo, sub, c.turno); let y = 44;
  c.cargos.forEach((x, i) => {
    const v = (c.dados || {})[x.id], h = Math.min(205, alturaVoto(x, v));
    if (y + h > 258) { pg = paginaPdf(); paginas.push(pg); pdfCabecalho(pg, c.titulo, sub, c.turno); y = 44; }
    pg.rect(10, y, 190, h, 3, { stroke: '#0f172a', lw: 0.4 }); const cy = x.voto === 'num' ? y + 9.75 : y + 3.4;
    pg.rect(16, cy, 9.5, 9.5, 4.75, { fill: '#0f172a' }); pg.meio(20.75, cy + 6.2, String(i + 1), 11, true, '#ffffff');
    const muitos = x.digitos > 5, sobra = x.voto === 'num' ? 194 - 33 - x.digitos * (muitos ? 11 : 16.5) : 166;
    pg.texto(30.5, x.voto === 'num' ? y + 13 : y + 8.4, x.nome, cabe(pg, x.nome, x.voto === 'num' ? 15 : 13, sobra), true, '#0f172a');
    if (x.voto === 'num') { pg.texto(30.5, y + 19.5, quantoPode(x), 8.5, false, '#64748b'); if (muitos) pdfDigitos(pg, 194, y + 8, v, x.digitos, 9.5, 13, 1.5, 18, 0.5); else pdfDigitos(pg, 194, y + 5.5, v, x.digitos, 14, 18, 2.5, 25, 0.5); }
    else if (x.voto === 'sim') pdfSimNao(pg, 30.5, y + 17.5, v, 13);
    else linhasDoVoto(x, v).forEach((s, k) => { if (/_{8}/.test(s)) { pg.texto(30.5, y + 16.6 + k * 7.4, s.replace(/_+/, ''), 13, true, '#0f172a'); pg.linha(37, y + 17.4 + k * 7.4, 150, y + 17.4 + k * 7.4, 0.3, '#94a3b8'); } else pg.texto(30.5, y + 16.6 + k * 7.4, s, cabe(pg, s, 13, 164), true, '#0f172a'); });
    y += h + 6;
  });
  paginas.forEach(p => pdfRodape(p, 264, t('pessoal'))); return paginas;
}
const alturaMini = (c) => 18 + c.cargos.reduce((s, x) => s + (x.voto === 'num' ? 9.6 : 5 + linhasDoVoto(x, (c.dados || {})[x.id]).length * 4.8), 0);
function pdfMini(pg, x, y, c, h) {
  pg.rect(x, y, 92, h, 3, { stroke: '#0f172a', lw: 0.4 }); pg.texto(x + 4, y + 7, c.titulo, cabe(pg, c.titulo, 11, c.turno ? 58 : 84), true, '#0f172a');
  if (c.turno) { const s = t('turno_n', c.turno); pg.texto(x + 88 - pg.largura(s, 8), y + 6.8, s, 8, true, '#475569'); }
  pg.linha(x + 4, y + 10, x + 88, y + 10, 0.25, '#cbd5e1'); let ry = y + 12;
  c.cargos.forEach((k) => { const v = (c.dados || {})[k.id];
    if (k.voto === 'num') { const m = k.digitos > 5; pg.texto(x + 4, ry + 5.6, k.nome, cabe(pg, k.nome, 8.5, 80 - k.digitos * (m ? 5.4 : 7.7)), true, '#0f172a'); if (m) pdfDigitos(pg, x + 88, ry + 0.5, v, k.digitos, 4.6, 7, 0.8, 10, 0.3); else pdfDigitos(pg, x + 88, ry, v, k.digitos, 6.5, 8, 1.2, 12, 0.3); ry += 9.6; return; }
    pg.texto(x + 4, ry + 3.6, k.nome, cabe(pg, k.nome, 8.5, 84), true, '#0f172a'); const l = k.voto === 'sim' ? [resumoVoto(k, v)] : linhasDoVoto(k, v);
    l.forEach((s, i) => pg.texto(x + 7, ry + 8 + i * 4.8, s, cabe(pg, s, 9, 80), false, '#0f172a')); ry += 5 + l.length * 4.8; });
  if (dataDe(c)) pg.texto(x + 4, y + h - 2.6, dataDe(c), 7, false, '#64748b');
}
function pdfFolhaLote(lista) {
  let pg = paginaPdf(); const paginas = [pg], col = [44, 44]; pdfCabecalho(pg, t('listas_n', lista.length), '', 0);
  for (const c of lista) { const h = Math.min(230, alturaMini(c)); let k = col[0] <= col[1] ? 0 : 1;
    if (col[k] + h > 278) { pg = paginaPdf(); paginas.push(pg); pdfCabecalho(pg, t('listas_n', lista.length), '', 0); col[0] = col[1] = 44; k = 0; }
    pdfMini(pg, 10 + k * 98, col[k], c, h); col[k] += h + 6; }
  paginas.forEach(p => pdfRodape(p, 285, t('confira'))); return paginas;
}
// Monta o arquivo (texto binário, 1 caractere = 1 byte)
function montarPdf(paginas) {
  const objs = [], add = (o) => { objs.push(o); return objs.length; }, fluxo = (d, s) => `<< ${d} /Length ${s.length} >>\nstream\n${s}\nendstream`;
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = paginas.map((pg) => { let rec = '/Font << /F1 3 0 R /F2 4 0 R >>', ops;
    if (pg.tela) { const im = add(fluxo(`/Type /XObject /Subtype /Image /Width ${pg.tela.width} /Height ${pg.tela.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, atob(pg.tela.toDataURL('image/jpeg', .92).split(',')[1]))); rec = `/XObject << /I ${im} 0 R >>`; ops = 'q 595.28 0 0 841.89 0 0 cm /I Do Q'; } else ops = pg.ops.join('\n');
    const idC = add(fluxo('', ops)); return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << ${rec} >> /Contents ${idC} 0 R >>`) + ' 0 R'; });
  objs[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`;
  let out = '%PDF-1.4\n'; const pos = []; objs.forEach((o, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; }); const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + pos.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`; return out;
}
function gerarPdf(lista) {
  const tudo = lista.map(c => formatarTextoLista(c).replace(/[📅🗳️━]/gu, '') + nomePais(c.pais)).join('') + t('confira') + t('pessoal') + t('impresso', dataHora(Date.now())) + lista.map(rotuloLista).join('') + lista.map(c => c.cargos.map(quantoPode).join('')).join('');
  paginaPdf = PASSA.test(tudo) ? pdfPaginaImagem : pdfPagina; return montarPdf(lista.length === 1 ? pdfFolhaIndividual(lista[0]) : pdfFolhaLote(lista));
}
async function compartilharPdf(lista) {
  try {
    const bin = gerarPdf(lista), slug = lista.length === 1 ? lista[0].titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase() || 'urnapad' : 'urnapad';
    const nome = `${slug}_${new Date().toISOString().slice(0, 10)}.pdf`, cap = window.Capacitor && window.Capacitor.Plugins;
    if (cap && cap.Filesystem && cap.Share) { const arq = await cap.Filesystem.writeFile({ path: nome, data: btoa(bin), directory: 'CACHE' }); await cap.Share.share({ title: 'Urnapad', files: [arq.uri], dialogTitle: t('compartilhar') }); return; }
    window.open(URL.createObjectURL(new Blob([Uint8Array.from(bin, ch => ch.charCodeAt(0))], { type: 'application/pdf' })), '_blank'); // fora do app
  } catch (e) { if (!cancelou(e)) mostrarCustomAlert(t('erro'), t('erro_pdf'), 'red'); }
}

/* ---------- imprimir ---------- */
function imprimirPagina() { const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Print; if (P) P.print({ name: 'Urnapad' }).catch(() => window.print()); else window.print(); }
function fimImpressao() { document.body.classList.remove('printing'); }
window.addEventListener('afterprint', fimImpressao); window.addEventListener('focus', fimImpressao);
const digitosHtml = (v, qtd) => Array.from({ length: qtd }, (_, k) => `<span class="ps-d">${/\d/.test((v || '')[k] || '') ? v[k] : ''}</span>`).join('');
const respostaHtml = (x, v) => x.voto === 'num' ? `<div class="ps-digits${x.digitos > 5 ? ' ps-muitos' : ''}" dir="ltr">${digitosHtml(v, x.digitos)}</div>` : `<div class="ps-texto">${linhasDoVoto(x, v).map(s => `<div>${/_{8}/.test(s) ? esc(s.replace(/_+/, '')) + '<i></i>' : esc(s)}</div>`).join('')}</div>`;
const rodapeFolha = (s) => `<div class="ps-foot"><span>${esc(s)}</span><span>${esc(t('impresso', dataHora(Date.now())))}</span></div>`;
function folhaLista(c) {
  return `<section class="ps-page"><div class="ps-head"><div><div class="ps-brand">Urnapad</div><div class="ps-title">${esc(c.titulo)}</div></div>
    <div class="ps-meta">${c.turno ? `<div class="ps-turno">${esc(maiusculas(t('turno_n', c.turno)))}</div>` : ''}<div>${esc(nomePais(c.pais))} · ${esc(nomeTipo(c))}</div><div>${esc(dataDe(c))}</div></div></div>
    ${c.cargos.map((x, i) => `<div class="ps-row${x.voto === 'num' ? '' : ' ps-alto'}"><div class="ps-order">${i + 1}</div><div class="ps-cargo">${esc(x.nome)}<span class="ps-sub">${esc(quantoPode(x))}</span></div>${respostaHtml(x, (c.dados || {})[x.id])}</div>`).join('')}
    ${rodapeFolha(t('pessoal'))}</section>`;
}
const miniLista = (c) => `<div class="ps-mini"><div class="ps-mini-head"><span class="ps-mini-title">${esc(c.titulo)}</span><span class="ps-mini-turno">${c.turno ? esc(maiusculas(t('turno_n', c.turno))) : ''}</span></div>
  ${c.cargos.map(x => `<div class="ps-mini-row${x.voto === 'num' ? '' : ' ps-alto'}"><span class="ps-mini-cargo">${esc(x.nome)}</span>${respostaHtml(x, (c.dados || {})[x.id])}</div>`).join('')}<div class="ps-mini-date">${esc(dataDe(c))}</div></div>`;
function imprimirFolha(html) { fecharDrawer(); $('printArea').innerHTML = html; document.body.classList.add('printing'); setTimeout(imprimirPagina, 150); }
function imprimirListaAtual() { const c = listaAtiva(); if (c) { guardarAtual(); imprimirFolha(folhaLista(c)); } }
function imprimirListaUnica(id) { guardarAtual(); const c = listas.find(x => x.id === id); if (c) imprimirFolha(folhaLista(c)); }
function imprimirSelecionadas() {
  guardarAtual(); const l = listas.filter(c => selecionados.has(c.id)); if (!l.length) return; if (l.length === 1) { imprimirFolha(folhaLista(l[0])); return; }
  imprimirFolha(`<section class="ps-page"><div class="ps-head"><div><div class="ps-brand">Urnapad</div><div class="ps-title">${esc(t('listas_n', l.length))}</div></div></div><div class="ps-grid">${l.map(miniLista).join('')}</div>${rodapeFolha(t('confira'))}</section>`);
}

/* ---------- cópia em arquivo ---------- */
async function exportarBackup() {
  guardarAtual(); if (!listas.length) { mostrarCustomAlert(t('exportar'), t('nada_exportar'), 'blue'); return; }
  const json = JSON.stringify(listas, null, 2), nome = `urnapad_${new Date().toISOString().slice(0, 10)}.json`, cap = window.Capacitor && window.Capacitor.Plugins;
  try {
    if (cap && cap.Filesystem && cap.Share) { const a = await cap.Filesystem.writeFile({ path: nome, data: json, directory: 'CACHE', encoding: 'utf8' }); await cap.Share.share({ title: 'Urnapad', url: a.uri, dialogTitle: t('exportar') }); return; }
    const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); l.download = nome; l.click();
  } catch (e) { if (!cancelou(e)) mostrarCustomAlert(t('erro'), '', 'red'); }
}
function acionarImportarArquivo() { const i = $('importFileInput'); i.value = ''; i.click(); }
let importPendente = null;
function processarArquivoImportado(e) {
  const f = e.target.files[0]; if (!f) return; const r = new FileReader();
  r.onload = (ev) => { let l = []; try { l = normalizarLista(JSON.parse(ev.target.result)); } catch (err) { l = []; }
    if (!l.length) { mostrarCustomAlert(t('erro'), t('erro_ler'), 'red'); return; } importPendente = l;
    if (!listas.length) { confirmarImportacao('substituir'); return; } $('importModalMsg').textContent = t('importar_m', l.length, listas.length); $('importModal').classList.add('active'); };
  r.readAsText(f);
}
function fecharModalImport() { $('importModal').classList.remove('active'); importPendente = null; }
function confirmarImportacao(modo) {
  const l = importPendente; fecharModalImport(); if (!l) return; guardarAtual();
  if (modo === 'mesclar') { const ids = new Set(listas.map(c => c.id)); listas = listas.concat(l.filter(c => !ids.has(c.id))); }
  else { if (listas.length) Storage.set('listas_db_antes_import', JSON.stringify(listas)); listas = l; } // guarda as atuais antes de substituir
  listaAtivaId = null; selecionados.clear(); salvarMemoria(); abrirLista(listas[0].id); mostrarCustomAlert(t('importado'), t('listas_n', listas.length));
}

/* ---------- escolher país e idioma ---------- */
const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
let opcoes = [], aoEscolher = null;
function abrirEscolha(titulo, lista, atual, acao) {
  opcoes = lista; aoEscolher = acao; $('escTitulo').textContent = titulo; $('escBusca').value = ''; $('escBusca').placeholder = titulo; $('escBusca').setAttribute('aria-label', titulo); desenharEscolha(atual); $('escolhaModal').classList.add('active');
  const on = $('escLista').querySelector('[aria-selected=true]'); if (on) on.scrollIntoView({ block: 'center' });
}
function desenharEscolha(atual) {
  const q = semAcento($('escBusca').value.trim());
  $('escLista').innerHTML = opcoes.filter(o => !q || semAcento(o.nome + ' ' + (o.busca || '')).includes(q)).map(o => `<button type="button" role="option" aria-selected="${o.v === atual}" data-v="${esc(o.v)}">${o.ic ? `<span class="pais-band" aria-hidden="true">${o.ic}</span>` : ''}<span${o.lang ? ` lang="${esc(o.lang)}"` : ''}>${esc(o.nome)}</span>${o.nota ? `<small>${esc(o.nota)}</small>` : ''}</button>`).join('');
}
const fecharEscolha = () => { $('escolhaModal').classList.remove('active'); };
$('escBusca').addEventListener('input', () => desenharEscolha());
$('escLista').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { fecharEscolha(); aoEscolher(b.dataset.v); } });
function escolherPais() {
  const l = TODOS_PAISES.map(c => ({ v: c, nome: nomePais(c), busca: c, ic: bandeira(c), nota: ficha(c) ? t('conferido') : '' })).sort((a, b) => a.nome.localeCompare(b.nome, local()));
  abrirEscolha(t('pais_buscar'), l, criacao.pais, (c) => { pais = c; Storage.set('urnapad_pais', c); const ajuste = editandoId; if (ajuste) { const x = criacao.cargos; novaCriacao(c); if (criacao.tipo === 'outra') criacao.cargos = x; } else novaCriacao(c); desenharCriacao(); });
}
function escolherIdioma() {
  const l = Object.keys(TEXTOS).map(c => ({ v: c, nome: nomeIdioma(c), lang: c, busca: c })).sort((a, b) => a.nome.localeCompare(b.nome));
  abrirEscolha(t('idioma'), [{ v: '', nome: t('idioma_aparelho'), nota: nomeIdioma(idiomaDoAparelho()) }, ...l], Storage.get('urnapad_idioma') || '', (c) => {
    Storage.set('urnapad_idioma', c); lg = c || idiomaDoAparelho(); aplicarTextos(); fecharDrawer();
    if (listaAtivaId) abrirLista(listaAtivaId); else if (!editandoId) mostrarTelaCriacao(); else telaCriacao(true);
  });
}
function aplicarTextos() {
  document.documentElement.lang = lg; document.documentElement.dir = DIREITA.includes(lg) ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-t-nome]').forEach(e => { e.title = t(e.dataset.tNome); e.setAttribute('aria-label', t(e.dataset.tNome)); });
  $('feito').textContent = t('feito', 'Leandro Ramos') + ' · © 2026'; $('drawerIdioma').textContent = nomeIdioma(lg);
}

function alternarTema() {
  const b = document.body;
  const novo = b.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  b.setAttribute('data-theme', novo);
  Storage.set('urnapad_theme', novo);
  pintarBarras(novo);
}

const tSalvo = Storage.get('urnapad_theme') || 'dark';
document.body.setAttribute('data-theme', tSalvo);
// Barras do Android na cor do tema
function pintarBarras(tema) { const P = nativo(); if (P && P.barras) P.barras({ escuro: tema !== 'light', cor: tema === 'light' ? '#f8fafc' : '#090d16' }).catch(() => {}); }
pintarBarras(tSalvo);

/* ---------- sobre e atualização ---------- */
const FASE_APP = 'beta', BUILD_DATE = '__BUILD_DATE__'; // preenchido pelo build.sh
let infoApp = null;
const linhaSobre = (r, v) => `<div class="about-row"><span>${esc(r)}</span><span>${esc(v)}</span></div>`;
async function carregarInfoApp() {
  const P = nativo(); if (P) { try { infoApp = await P.getInfo(); } catch (e) { infoApp = null; } }
  const v = infoApp ? infoApp.versionName : NOVIDADES[0].v, antes = Storage.get('urnapad_versao'); $('drawerVer').textContent = 'v' + v;
  if (infoApp) { if (antes && antes !== v) faixa(t('atu_feita', v), t('ver_mudou'), () => { faixa(''); abrirSobre(); }); Storage.set('urnapad_versao', v); } // conta uma vez só
  return infoApp;
}
async function abrirSobre() {
  fecharDrawer(); const info = infoApp || await carregarInfoApp(), v = info ? info.versionName : NOVIDADES[0].v;
  $('sobreVersao').textContent = `${t('versao', v)} ${FASE_APP}`;
  $('aboutChangelog').innerHTML = NOVIDADES.map((c, i) => `<details${i ? '' : ' open'}><summary><b>${c.v}</b>${c.v === v ? `<span class="sobre-atual">${esc(t('atual'))}</span>` : ''}<time>${new Date(c.d + 'T12:00').toLocaleDateString(local())}</time></summary><ul>${(c[lg] || c.en || c.pt).map(s => `<li>${esc(s)}</li>`).join('')}</ul></details>`).join('');
  $('sobreTec').innerHTML = linhaSobre('Build', (info ? info.versionCode + ' · ' : '') + (BUILD_DATE.startsWith('__') ? '—' : BUILD_DATE)) + linhaSobre('APK', info ? (info.updateEnabled ? 'GitHub' : 'Google Play') : 'web') + (info ? linhaSobre('Android', `${info.androidVersion} (API ${info.sdk}) · ${info.device}`) : '') + linhaSobre(t('pais'), nomePais(pais || 'BR')) + linhaSobre(t('listas'), String(listas.length));
  const tela = $('aboutModal'); tela.classList.add('active'); tela.scrollTop = 0; acompanharAtualizacao();
}
function fecharSobre() { $('aboutModal').classList.remove('active'); }
function faixa(texto, botao, acao) { const f = $('faixaAtu'), b = f.querySelector('button'); f.hidden = !texto; if (!texto) return; f.querySelector('span').textContent = texto; b.textContent = botao; b.onclick = acao; }
function ligarAtualizacao(v) { const P = nativo(); if (P) P.ligarAtualizacao({ ligada: v }).then(acompanharAtualizacao).catch(() => {}); }
function procurarAtualizacao() { const P = nativo(); if (P) { guardarAtual(); P.procurarAtualizacao().then(acompanharAtualizacao).catch(() => {}); } }
let acompanhando = 0;
async function acompanharAtualizacao() { // o trabalho é feito no lado nativo; aqui só se mostra
  const P = nativo(); clearTimeout(acompanhando); if (!P || !P.atualizacao) return;
  let a; try { a = await P.atualizacao(); } catch (e) { return; } if (!a.tem) return;
  const FALA = { procurando: 'atu_procurando', baixando: 'atu_baixando', instalando: 'atu_instalando', pronta: 'atu_pronta', permitir: 'atu_permitir', atualizado: 'atu_em_dia', sem_conexao: 'atu_sem_rede', falhou: 'atu_falhou' };
  $('sobreAtualizar').hidden = false; $('sobreRede').hidden = false; $('atuLigada').checked = a.ligada; $('atuTexto').textContent = t(FALA[a.fase] || (a.ligada ? 'atu_ligada' : 'atu_desligada'), a.versao, a.progresso);
  const bt = $('atuBotao'); $('atuBarra').hidden = a.fase !== 'baixando'; $('atuBarra').firstElementChild.style.width = a.progresso + '%';
  bt.disabled = ['procurando', 'baixando', 'instalando'].includes(a.fase); bt.textContent = t(a.fase === 'pronta' ? 'instalar' : a.fase === 'permitir' ? 'permitir' : 'atu_procurar');
  if (a.fase === 'permitir') faixa(t('atu_permitir', a.versao), t('permitir'), procurarAtualizacao); // na tela principal, só quando depende da pessoa
  else if (a.fase === 'pronta' && infoApp && infoApp.sdk < 31) faixa(t('atu_pronta', a.versao), t('instalar'), procurarAtualizacao);
  if (bt.disabled || $('aboutModal').classList.contains('active')) acompanhando = setTimeout(acompanharAtualizacao, bt.disabled ? 500 : 2500);
}
setTimeout(acompanharAtualizacao, 6000); // dá tempo de conferir e baixar
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(acompanharAtualizacao, 5000); });

/* ---------- início ---------- */
// Se o armazenamento vier vazio (dados limpos pelo sistema), tenta a cópia do IndexedDB
function restaurarDoIndexedDB() {
  try { const req = indexedDB.open('UrnapadDB', 1); req.onupgradeneeded = (e) => e.target.result.createObjectStore('dados');
    req.onsuccess = (e) => { const db = e.target.result; if (!db.objectStoreNames.contains('dados')) return; const g = db.transaction('dados', 'readonly').objectStore('dados').get('listas_db');
      g.onsuccess = () => { if (listas.length || !g.result) return; let l = []; try { l = normalizarLista(JSON.parse(g.result)); } catch (err) { return; } if (!l.length) return; listas = l; salvarMemoria(); abrirLista(listas[0].id); mostrarCustomAlert(t('listas'), t('recuperadas'), 'blue'); }; };
  } catch (e) { /* sem IndexedDB */ }
}
// Botão voltar do Android: devolve true se havia algo para fechar
window.voltarApp = function () {
  const abertas = document.querySelectorAll('.modal.active');
  if (abertas.length) { abertas.forEach(m => m.classList.remove('active')); return true; }
  if ($('aboutModal').classList.contains('active')) { fecharSobre(); return true; }
  if ($('drawer').classList.contains('active')) { fecharDrawer(); return true; }
  if (editandoId) { abrirLista(editandoId); return true; }
  if (!listaAtivaId && listas.length) { abrirLista(listas[0].id); return true; }
  return false;
};
// Abre a cópia mais nova: a do navegador interno ou a do lado nativo
async function iniciar() {
  aplicarTextos(); const P = nativo();
  if (P && P.ler) { try { const c = JSON.parse((await P.ler()).texto || 'null'); if (c && c.em > (Number(Storage.get('listas_salvo_em')) || 0)) listas = normalizarLista(JSON.parse(c.listas)); } catch (e) { /* sem cópia nativa */ } }
  await detectarPais(); carregarInfoApp();
  if (listas.length) abrirLista(listas[0].id); else { mostrarTelaCriacao(); restaurarDoIndexedDB(); }
}
iniciar();
