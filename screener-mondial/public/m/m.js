/* Screener Mondial — application mobile (iPhone / Android).
   Utilise la même configuration (../config.js) et les mêmes données (/api) que la version ordinateur. */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const LS = 'screener.m.v1';
const LS_FAVS = 'screener.favs.v1';
const LS_CODE = 'screener.accessCode.v1';   // partagé avec la version ordinateur

/* ------------------------------------------------------------ réglages simples --- */
const REGION = (name) => MARKETS[name].map((m) => m[0]);
const ALL = Object.values(MARKETS).flat().map((m) => m[0]);
const MARKET_SETS = [
  { id: 'monde', label: '🌍 Monde', list: ALL },
  { id: 'usa', label: '🇺🇸 États-Unis', list: ['america'] },
  { id: 'canada', label: '🇨🇦 Canada', list: ['canada'] },
  { id: 'europe', label: '🇪🇺 Europe', list: REGION('Europe') },
  { id: 'france', label: '🇫🇷 France', list: ['france'] },
  { id: 'asie', label: '🌏 Asie-Pacifique', list: REGION('Asie-Pacifique') },
  { id: 'emergents', label: '🌎 Émergents', list: ['india', 'china', 'brazil', 'mexico', 'indonesia', 'ksa', 'rsa', 'turkey', 'vietnam', 'thailand', 'malaysia', 'philippines', 'chile', 'colombia', 'peru', 'egypt', 'uae', 'qatar'] },
];
const CAP_SETS = [
  { id: 'toutes', label: 'Toutes', min: null, max: null },
  { id: 'grandes', label: 'Grandes > 10 Md$', min: 10e9, max: null },
  { id: 'moyennes', label: 'Moyennes 2–10 Md$', min: 2e9, max: 10e9 },
  { id: 'petites', label: 'Petites < 2 Md$', min: 50e6, max: 2e9 },
];
/* Stratégies : préréglages de la version ordinateur + description + 3 indicateurs clés */
const STRATS = [
  { id: 'qualite', emoji: '⭐', name: 'Qualité', desc: 'Très rentables, peu endettées, en croissance', keys: ['roic', 'om', 'de'] },
  { id: 'compounders', emoji: '🏆', name: 'Champions', desc: 'L\'élite : rentabilité et marges exceptionnelles', keys: ['roic', 'gm', 'fcfm'] },
  { id: 'garp', emoji: '💰', name: 'Prix raisonnable', desc: 'Qualité sans payer trop cher', keys: ['pe', 'peg', 'revg'] },
  { id: 'dividende', emoji: '🌱', name: 'Dividendes', desc: 'Dividendes solides et soutenables', keys: ['dy', 'payout', 'roe'] },
  { id: 'croissance', emoji: '🚀', name: 'Croissance', desc: 'Forte croissance, mais rentable', keys: ['revg', 'epsg', 'gm'] },
  { id: 'petites', emoji: '💎', name: 'Pépites', desc: 'Petites entreprises de grande qualité', keys: ['roic', 'pe', 'revg'] },
  { id: 'valeur', emoji: '🧱', name: 'Valeur', desc: 'Bon marché et financièrement solides', keys: ['pe', 'pb', 'evebitda'] },
  { id: 'accumulation', emoji: '📦', name: 'Accumulation', desc: 'Le volume grimpe, le prix reste calme', keys: ['volsust10', 'perf1M', 'rs'] },
];
const SORTS = [
  { id: 'score', label: 'Meilleur score' },
  { id: 'upside', label: 'Potentiel' },
  { id: 'rs', label: 'Force relative' },
  { id: 'dy', label: 'Dividende' },
  { id: 'mcap', label: 'Taille' },
  { id: 'change', label: 'Var. du jour' },
];
const SHORT = {
  roic: 'ROIC', roe: 'ROE', gm: 'Marge brute', om: 'Marge op.', fcfm: 'Marge FCF', de: 'Dette/CP', pio: 'Piotroski',
  revg: 'Croiss. CA', epsg: 'Croiss. BPA', pe: 'PER', peg: 'PEG', pb: 'P/VC', evebitda: 'VE/EBITDA', pfcf: 'P/FCF',
  dy: 'Rendement', payout: 'Distrib.', volsust10: 'Vol. soutenu', perf1M: 'Perf 1 m', rs: 'Force rel.', liq: 'Volume $/j',
  cr: 'Liquidité', altz: 'Altman Z', perfY: 'Perf 1 an', upside: 'Potentiel', relvol: 'Vol. relatif',
};

const st = Object.assign({ market: 'monde', cap: 'toutes', strat: 'qualite', sort: 'score', crit: null }, JSON.parse(localStorage.getItem(LS) || '{}'));
let favs = JSON.parse(localStorage.getItem(LS_FAVS) || '[]');
let rows = [];
let total = 0;
let seq = 0;
let currentDetail = null;
const save = () => localStorage.setItem(LS, JSON.stringify(st));
const saveFavs = () => localStorage.setItem(LS_FAVS, JSON.stringify(favs));

function stratCrit() {
  if (!st.crit) st.crit = JSON.parse(JSON.stringify(PRESETS[st.strat].c));
  return st.crit;
}

/* ------------------------------------------------------------ format --- */
const nf = (d) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const N0 = nf(0), N1 = nf(1), N2 = nf(2);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
function money(v) {
  if (num(v) == null) return '—';
  const a = Math.abs(v);
  if (a >= 1e12) return N2.format(v / 1e12) + ' T$';
  if (a >= 1e9) return N1.format(v / 1e9) + ' Md$';
  if (a >= 1e6) return N0.format(v / 1e6) + ' M$';
  return N0.format(v) + ' $';
}
function count(v) {
  if (num(v) == null) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return N1.format(v / 1e9) + ' Md';
  if (a >= 1e6) return N1.format(v / 1e6) + ' M';
  if (a >= 1e3) return N0.format(v / 1e3) + ' k';
  return N0.format(v);
}
function price(v, r) {
  if (num(v) == null) return '—';
  return (v >= 1000 ? N0.format(v) : N2.format(v)) + ' ' + (r?.currency || '');
}
function val(id, v) {
  if (num(v) == null) return '—';
  const c = CRIT_BY_ID[id];
  const u = c ? c.unit : '';
  if (id === 'rs') return N0.format(v);
  if (u === '%') return N1.format(v) + ' %';
  if (u === '$') return money(v);
  if (u === 'n') return count(v);
  if (u === 'an') return analyst(v)[0];
  if (u === 'x') return N2.format(v);
  return Math.abs(v) < 10 && v % 1 ? N2.format(v) : N1.format(v);
}
function analyst(v) {
  if (num(v) == null) return ['—', 0];
  if (v < 1.5) return ['Achat fort', 140];
  if (v < 1.9) return ['Achat', 100];
  if (v <= 2.1) return ['Neutre', 50];
  if (v <= 2.5) return ['Vente', 20];
  return ['Vente forte', 0];
}
function ago(t) {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return `il y a ${Math.max(1, m)} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d < 30 ? `il y a ${d} j` : new Date(t).toLocaleDateString('fr-FR');
}
const hue = (score) => Math.round(Math.max(0, Math.min(100, score)) * 1.2);

/* ------------------------------------------------------------ données --- */
class AuthError extends Error { constructor() { super('code'); this.auth = true; } }
const authHeaders = () => ({ 'x-access-code': localStorage.getItem(LS_CODE) || '' });
const BASE = ['name', 'description', 'logoid', 'country', 'sector', 'market_cap_basic', 'close', 'change', 'currency', 'subtype'];
let unavailable = new Set();

function columns() {
  return [...new Set([...BASE, ...CRITERIA.filter((c) => c.field).map((c) => c.field), ...EXTRA_FIELDS])].filter((f) => !unavailable.has(f));
}
function range(field, min, max) {
  if (min != null && max != null) return { left: field, operation: 'in_range', right: [min, max] };
  if (min != null) return { left: field, operation: 'egreater', right: min };
  if (max != null) return { left: field, operation: 'eless', right: max };
  return null;
}

async function scan(payload) {
  for (let i = 0; i < 10; i++) {
    const r = await fetch('../api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify(payload) });
    if (r.status === 401) throw new AuthError();
    const j = await r.json().catch(() => ({ error: 'HTTP ' + r.status }));
    if (!j.error) return j;
    const bad = payload.columns.slice().sort((a, b) => b.length - a.length).find((f) => j.error.includes(f));
    if (!bad || bad === 'name') throw new Error(j.error);
    unavailable.add(bad);
    payload.columns = payload.columns.filter((f) => f !== bad);
    payload.filter = (payload.filter || []).filter((f) => f.left !== bad);
  }
  throw new Error('Source indisponible');
}
function toRows(j, cols) {
  return (j.data || []).map((it) => {
    const r = { s: it.s };
    cols.forEach((f, i) => (r[f] = it.d[i]));
    return r;
  });
}

/* Valeurs calculées (potentiel, force relative, volume soutenu…) */
function derive(list) {
  for (const r of list) {
    const c = num(r.close), t = num(r.price_target_average), hi = num(r.price_52_week_high);
    r.upside = c && t ? (t / c - 1) * 100 : null;
    r.hi52 = c && hi ? (c / hi - 1) * 100 : null;
    const v10 = num(r.average_volume_10d_calc), v90 = num(r.average_volume_90d_calc);
    r.volsust10 = v10 && v90 ? v10 / v90 : null;
    const p3 = num(r['Perf.3M']), p6 = num(r['Perf.6M']), p12 = num(r['Perf.Y']);
    r.rsraw = p3 != null && p6 != null && p12 != null ? 0.4 * p3 + 0.3 * p6 + 0.3 * p12 : null;
  }
  const vals = list.map((r) => r.rsraw).filter((v) => v != null).sort((a, b) => a - b);
  for (const r of list) {
    if (r.rsraw == null || !vals.length) { r.rs = null; continue; }
    let lo = 0, hi = vals.length;
    while (lo < hi) { const m = (lo + hi) >> 1; vals[m] < r.rsraw ? (lo = m + 1) : (hi = m); }
    r.rs = Math.max(1, Math.min(99, Math.round(vals.length === 1 ? 50 : (lo / (vals.length - 1)) * 98 + 1)));
  }
}
const get = (r, id) => {
  if (['upside', 'hi52', 'volsust10', 'rs', 'score'].includes(id)) return r[id];
  if (id === 'mcap') return r.market_cap_basic;
  if (id === 'change') return r.change;
  const c = CRIT_BY_ID[id];
  return c && c.field ? r[c.field] : null;
};

/* Score 0–100 : qualité + valorisation (mêmes pondérations que la version ordinateur) */
function score(list) {
  const pct = (field, better, posOnly) => {
    const vals = list.map((r) => r[field]).filter((v) => num(v) != null && (!posOnly || v > 0)).sort((a, b) => a - b);
    const n = vals.length, m = new Map();
    list.forEach((r) => {
      const v = num(r[field]);
      if (v == null || !n) return;
      if (posOnly && v <= 0) { m.set(r, 0); return; }
      let lo = 0, hi = n;
      while (lo < hi) { const k = (lo + hi) >> 1; vals[k] < v ? (lo = k + 1) : (hi = k); }
      const p = n === 1 ? 0.5 : lo / (n - 1);
      m.set(r, better === 'high' ? p : 1 - p);
    });
    return m;
  };
  const part = (weights) => {
    const ps = Object.entries(weights).map(([id, w]) => ({ w, m: pct(CRIT_BY_ID[id].field, CRIT_BY_ID[id].better, CRIT_BY_ID[id].group === 'Valorisation') }));
    const tot = ps.reduce((s, p) => s + p.w, 0);
    return (r) => ps.reduce((s, p) => s + p.w * (p.m.has(r) ? p.m.get(r) : 0.25), 0) / tot;
  };
  const q = part(QUALITY_WEIGHTS), v = part(VALUE_WEIGHTS);
  list.forEach((r) => (r.score = Math.round((0.75 * q(r) + 0.25 * v(r)) * 100)));
}

async function runStrategy() {
  const my = ++seq;
  const crit = stratCrit();
  const mk = MARKET_SETS.find((m) => m.id === st.market) || MARKET_SETS[0];
  const cap = CAP_SETS.find((c) => c.id === st.cap) || CAP_SETS[0];
  const strat = STRATS.find((s) => s.id === st.strat);
  $('#resTitle').textContent = `${strat.emoji} ${strat.name}`;
  $('#resSub').textContent = `${mk.label} · ${cap.id === 'toutes' ? 'toutes tailles' : cap.label}`;
  $('#status').innerHTML = '<span class="spin"></span> Recherche en cours…';
  $('#resList').innerHTML = skeleton();

  const filter = [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }];
  // Taille : la tranche choisie, sinon celle de la stratégie (pépites = petites)
  const presetCaps = CAP_BUCKETS.filter((b) => PRESETS[st.strat].caps.includes(b.id));
  const cmin = cap.id !== 'toutes' ? cap.min : Math.min(...presetCaps.map((b) => b.min)) || null;
  const cmax = cap.id !== 'toutes' ? cap.max : presetCaps.some((b) => b.max == null) ? null : Math.max(...presetCaps.map((b) => b.max));
  const cf = range('market_cap_basic', cmin, cmax);
  if (cf) filter.push(cf);
  const client = [];
  for (const [id, [min, max]] of Object.entries(crit)) {
    const c = CRIT_BY_ID[id];
    if (!c) continue;
    if (c.computed) { client.push([id, min, max]); continue; }
    const f = range(c.field, min, max);
    if (f && !unavailable.has(c.field)) filter.push(f);
  }
  const cols = columns();
  try {
    const j = await scan({
      markets: mk.list, symbols: { query: { types: [] }, tickers: [] }, options: { lang: 'fr' },
      columns: cols, filter, sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, 600],
      price_conversion: { to_currency: 'usd' },
    });
    if (my !== seq) return;
    let list = toRows(j, columns()).filter((r) => r.subtype !== 'preferred');
    derive(list);
    list = list.filter((r) => client.every(([id, min, max]) => {
      const v = r[id];
      return v != null && (min == null || v >= min) && (max == null || v <= max);
    }));
    score(list);
    rows = list;
    total = j.totalCount || 0;
    renderResults();
  } catch (e) {
    if (my !== seq) return;
    if (e.auth) return showLogin();
    $('#status').textContent = '';
    $('#resList').innerHTML = `<p class="hint">❌ ${esc(e.message)}<br>Vérifiez votre connexion Internet.</p>`;
  }
}

function sortRows() {
  const id = st.sort;
  rows.sort((a, b) => {
    const va = num(get(a, id)), vb = num(get(b, id));
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    return vb - va;
  });
}

/* ------------------------------------------------------------ affichage --- */
function skeleton() { return Array.from({ length: 6 }, () => '<div class="row sk"><div></div><div></div></div>').join(''); }

function rowHtml(r, keys, rank) {
  const fr = COUNTRY_FR[r.country];
  const t = String(r.s).split(':')[1] || r.s;
  const ch = num(r.change);
  const logo = r.logoid ? `<img loading="lazy" src="https://s3-symbol-logo.tradingview.com/${esc(r.logoid)}.svg" alt="" onerror="this.replaceWith(Object.assign(document.createElement('i'),{textContent:'${esc((r.description || r.name || '?')[0])}'}))">` : `<i>${esc((r.description || r.name || '?')[0])}</i>`;
  const sc = num(r.score);
  return `<button class="row" data-s="${esc(r.s)}">
    <div class="r-logo">${logo}${rank ? `<b class="rank">${rank}</b>` : ''}</div>
    <div class="r-main">
      <div class="r-name">${esc(r.description || r.name)}</div>
      <div class="r-sub">${fr ? fr[1] : ''} ${esc(t)}${favs.includes(r.s) ? ' · ⭐' : ''}</div>
      ${keys ? `<div class="r-keys">${keys.map((k) => `<span><small>${esc(SHORT[k] || k)}</small> ${esc(val(k, get(r, k)))}</span>`).join('')}</div>` : ''}
    </div>
    <div class="r-right">
      ${sc != null ? `<span class="score" style="--h:${hue(sc)}">${sc}</span>` : ''}
      <span class="r-price">${esc(price(r.close, r))}</span>
      <span class="r-chg ${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}">${ch == null ? '' : (ch > 0 ? '+' : '') + N1.format(ch) + ' %'}</span>
    </div>
  </button>`;
}

let shown = 40;
function renderResults() {
  sortRows();
  const strat = STRATS.find((s) => s.id === st.strat);
  const keys = [...strat.keys];
  if (st.sort !== 'score' && !keys.includes(st.sort) && !['mcap', 'change'].includes(st.sort)) keys[2] = st.sort;
  $('#status').innerHTML = rows.length
    ? `<b>${N0.format(rows.length)}</b> action${rows.length > 1 ? 's' : ''} trouvée${rows.length > 1 ? 's' : ''}${total > 600 ? ` <span class="muted">(les 600 plus grandes sur ${N0.format(total)})</span>` : ''}`
    : '';
  const list = rows.slice(0, shown).map((r, i) => rowHtml(r, keys, i + 1)).join('');
  $('#resList').innerHTML = list
    ? list + (rows.length > shown ? `<button class="more" id="more">Voir ${Math.min(40, rows.length - shown)} de plus</button>` : '')
    : `<div class="empty">😕<p>Aucune action ne remplit tous ces critères.</p><button class="pill-btn" id="loosen">Assouplir avec ⚙️ Ajuster</button></div>`;
  const m = $('#more');
  if (m) m.onclick = () => { shown += 40; renderResults(); };
  const l = $('#loosen');
  if (l) l.onclick = openAdjust;
  renderSortSeg();
}
function renderSortSeg() {
  $('#sortSeg').innerHTML = SORTS.map((s) => `<button data-sort="${s.id}" class="${st.sort === s.id ? 'on' : ''}">${s.label}</button>`).join('');
}

function renderHome() {
  $('#marketChips').innerHTML = MARKET_SETS.map((m) => `<button data-m="${m.id}" class="${st.market === m.id ? 'on' : ''}">${m.label}</button>`).join('');
  $('#capChips').innerHTML = CAP_SETS.map((c) => `<button data-c="${c.id}" class="${st.cap === c.id ? 'on' : ''}">${c.label}</button>`).join('');
  $('#strats').innerHTML = STRATS.map((s) => `<button class="strat ${st.strat === s.id ? 'on' : ''}" data-st="${s.id}">
      <span class="e">${s.emoji}</span><b>${esc(s.name)}</b><small>${esc(s.desc)}</small></button>`).join('');
}

/* ------------------------------------------------------------ navigation --- */
let view = 'home';
function go(v) {
  view = v;
  $$('.view').forEach((s) => (s.hidden = s.id !== 'v-' + v));
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  window.scrollTo(0, 0);
  if (v === 'favs') loadFavs();
  if (v === 'search') setTimeout(() => $('#q').focus(), 50);
  if (v === 'results' && !rows.length) runStrategy();
}

/* ------------------------------------------------------------ fiche --- */
async function fetchOne(sym) {
  const cols = columns();
  const j = await scan({ symbols: { tickers: [sym] }, columns: cols, price_conversion: { to_currency: 'usd' } });
  const list = toRows(j, columns());
  derive(list);
  return list[0];
}

async function openDetail(sym) {
  let r = rows.find((x) => x.s === sym) || searchRows.find((x) => x.s === sym) || favRows.find((x) => x.s === sym);
  $('#detail').hidden = false;
  document.body.classList.add('noscroll');
  $('#detailBody').innerHTML = '<p class="hint"><span class="spin"></span> Chargement…</p>';
  try {
    if (!r) r = await fetchOne(sym);
  } catch (e) { if (e.auth) return showLogin(); }
  if (!r) { $('#detailBody').innerHTML = '<p class="hint">Action introuvable.</p>'; return; }
  currentDetail = r;
  updateFavBtn();
  const fr = COUNTRY_FR[r.country];
  const ch = num(r.change);
  const crit = stratCrit();
  const strat = STRATS.find((s) => s.id === st.strat);

  // Pourquoi elle sort : chaque critère de la stratégie, ✓ ou ✗
  const checks = Object.entries(crit).map(([id, [min, max]]) => {
    const c = CRIT_BY_ID[id];
    if (!c) return '';
    const v = get(r, id);
    const ok = num(v) != null && (min == null || v >= min) && (max == null || v <= max);
    const rule = min != null && max != null ? `${val(id, min)} → ${val(id, max)}` : min != null ? `≥ ${val(id, min)}` : `≤ ${val(id, max)}`;
    return `<li class="${ok ? 'ok' : 'ko'}"><span>${ok ? '✓' : '✗'} ${esc(SHORT[id] || c.label)} <small>${esc(rule)}</small></span><b>${esc(val(id, v))}</b></li>`;
  }).join('');

  const tot = num(r.recommendation_total) || 0;
  const parts = [['Achat fort', r.recommendation_buy, 140], ['Achat', r.recommendation_over, 100], ['Neutre', r.recommendation_hold, 50], ['Vente', r.recommendation_under, 20], ['Vente forte', r.recommendation_sell, 0]];
  const an = analyst(r.recommendation_mark);
  const kv = (label, v) => `<div class="kv"><span>${esc(label)}</span><b>${v}</b></div>`;
  const group = (title, ids, open) => `<details ${open ? 'open' : ''}><summary>${title}</summary><div class="kvs">${ids.map((id) => kv(SHORT[id] || CRIT_BY_ID[id]?.label || id, esc(val(id, get(r, id))))).join('')}</div></details>`;

  $('#detailBody').innerHTML = `
    <div class="d-top">
      <div class="d-logo">${r.logoid ? `<img src="https://s3-symbol-logo.tradingview.com/${esc(r.logoid)}.svg" alt="" onerror="this.remove()">` : ''}</div>
      <h2>${esc(r.description || r.name)}</h2>
      <p class="muted">${fr ? fr[1] + ' ' + esc(fr[0]) + ' · ' : ''}${esc(r.s)}</p>
      <p class="muted">${esc(SECTOR_FR[r.sector] || r.sector || '')}</p>
      <div class="d-price">${esc(price(r.close, r))} <span class="r-chg ${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}">${ch == null ? '' : (ch > 0 ? '+' : '') + N2.format(ch) + ' %'}</span></div>
      <p class="muted">Capitalisation ${money(r.market_cap_basic)}</p>
    </div>

    <div class="tiles">
      <div><small>Score</small><b style="--h:${hue(r.score ?? 0)}" class="score">${r.score ?? '—'}</b></div>
      <div><small>${r.rs != null && rows.includes(r) ? 'Force relative' : 'Perf 1 an'}</small><b>${r.rs != null && rows.includes(r) ? r.rs : esc(val('perfY', r['Perf.Y']))}</b></div>
      <div><small>Potentiel</small><b class="${r.upside > 0 ? 'up' : r.upside < 0 ? 'down' : ''}">${val('upside', r.upside)}</b></div>
    </div>

    <h3>${strat.emoji} Critères « ${esc(strat.name)} »</h3>
    <ul class="checks">${checks}</ul>

    <h3>👔 Analystes ${tot ? `<span class="tag" style="--h:${an[1]}">${an[0]}</span>` : ''}</h3>
    ${tot ? `<div class="anbar">${parts.map(([l, n, h]) => n ? `<span style="flex:${n};--h:${h}">${n}</span>` : '').join('')}</div>
      <p class="muted small">${tot} analystes · ${parts.map(([l, n]) => `${l} ${n || 0}`).join(' · ')}</p>
      ${num(r.price_target_average) ? `<div class="kvs">${kv('Objectif bas', esc(price(r.price_target_low, r)))}${kv('Objectif moyen', esc(price(r.price_target_average, r)))}${kv('Objectif haut', esc(price(r.price_target_high, r)))}</div>` : ''}`
      : '<p class="muted">Pas de couverture d\'analystes.</p>'}

    <h3>📰 Actualités</h3>
    <div id="news"><p class="hint"><span class="spin"></span></p></div>

    <h3>📊 Les chiffres</h3>
    ${group('🏆 Qualité', ['roic', 'roe', 'gm', 'om', 'fcfm', 'pio'], true)}
    ${group('🧱 Solidité', ['de', 'cr', 'altz'])}
    ${group('📈 Croissance', ['revg', 'epsg'])}
    ${group('💰 Valorisation', ['pe', 'peg', 'pb', 'pfcf', 'evebitda'])}
    ${group('🌱 Dividende', ['dy', 'payout'])}
    ${group('📊 Volume', ['vol', 'avgvol10', 'avgvol90', 'relvol', 'volsust10', 'liq'])}
    ${group('🚀 Tendance', ['rsi', 'hi52', 'perf1M', 'perf3M', 'perf6M', 'perfY', 'perf5Y'])}

    <a class="big-btn" target="_blank" rel="noopener" href="https://www.tradingview.com/symbols/${encodeURIComponent(r.s.replace(':', '-'))}/">📊 Voir le graphique</a>
    <p class="muted small center">Pas un conseil en investissement.</p>`;
  $('#detail').scrollTop = 0;
  loadNews(r);
}
function closeDetail() { $('#detail').hidden = true; document.body.classList.remove('noscroll'); currentDetail = null; if (view === 'favs') renderFavs(); }

async function loadNews(r) {
  const box = $('#news');
  try {
    const res = await fetch(`../api/news?symbol=${encodeURIComponent(r.s)}&name=${encodeURIComponent(r.description || r.name || '')}&lang=fr`, { headers: authHeaders() });
    if (res.status === 401) return showLogin();
    const j = await res.json();
    if (!$('#news') || currentDetail !== r) return;
    box.innerHTML = (j.items || []).length
      ? `<ul class="news">${j.items.slice(0, 8).map((n) => `<li><a href="${esc(n.url || '#')}" target="_blank" rel="noopener">${esc(n.title)}</a><small>${esc(n.source || '')}${n.source && n.time ? ' · ' : ''}${esc(ago(n.time))}</small></li>`).join('')}</ul>`
      : '<p class="muted">Aucune actualité récente.</p>';
  } catch { box.innerHTML = '<p class="muted">Actualités indisponibles.</p>'; }
}

/* ------------------------------------------------------------ favoris --- */
let favRows = [];
function updateFavBtn() {
  const on = currentDetail && favs.includes(currentDetail.s);
  $('#favBtn').textContent = on ? '★' : '☆';
  $('#favBtn').classList.toggle('on', !!on);
}
function toggleFav() {
  if (!currentDetail) return;
  const s = currentDetail.s;
  favs = favs.includes(s) ? favs.filter((x) => x !== s) : [s, ...favs];
  saveFavs();
  updateFavBtn();
  toast(favs.includes(s) ? '⭐ Ajouté aux favoris' : 'Retiré des favoris');
}
async function loadFavs() {
  if (!favs.length) { favRows = []; return renderFavs(); }
  $('#favList').innerHTML = skeleton();
  try {
    const cols = columns();
    const j = await scan({ symbols: { tickers: favs }, columns: cols, price_conversion: { to_currency: 'usd' } });
    favRows = toRows(j, columns());
    derive(favRows);
    favRows.sort((a, b) => favs.indexOf(a.s) - favs.indexOf(b.s));
    renderFavs();
  } catch (e) { if (e.auth) showLogin(); else $('#favList').innerHTML = `<p class="hint">❌ ${esc(e.message)}</p>`; }
}
function renderFavs() {
  const list = favRows.filter((r) => favs.includes(r.s));
  $('#favSub').textContent = list.length ? `${list.length} action${list.length > 1 ? 's' : ''} suivie${list.length > 1 ? 's' : ''}` : 'Vos actions suivies';
  $('#favList').innerHTML = list.length ? list.map((r) => rowHtml(r, ['upside', 'perf1M', 'perfY'])).join('')
    : '<div class="empty">⭐<p>Aucun favori pour l\'instant.</p><p class="muted">Ouvrez une action et touchez ☆ en haut à droite.</p></div>';
}

/* ------------------------------------------------------------ recherche --- */
let searchRows = [], searchTimer = null;
function onSearch() {
  clearTimeout(searchTimer);
  const q = $('#q').value.trim();
  if (q.length < 2) { $('#searchList').innerHTML = '<p class="hint">Tapez au moins 2 lettres.</p>'; return; }
  searchTimer = setTimeout(async () => {
    $('#searchList').innerHTML = '<p class="hint"><span class="spin"></span></p>';
    const base = { markets: ALL, symbols: { query: { types: [] }, tickers: [] }, columns: columns(), sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, 25], price_conversion: { to_currency: 'usd' } };
    const types = [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }];
    try {
      const [a, b] = await Promise.all([
        scan({ ...base, filter: [...types, { left: 'description', operation: 'match', right: q }] }),
        scan({ ...base, columns: columns(), filter: [...types, { left: 'name', operation: 'match', right: q }] }),
      ]);
      if ($('#q').value.trim() !== q) return;
      const seen = new Set();
      searchRows = [...toRows(a, columns()), ...toRows(b, columns())].filter((r) => !seen.has(r.s) && seen.add(r.s));
      derive(searchRows);
      searchRows.sort((x, y) => (y.market_cap_basic || 0) - (x.market_cap_basic || 0));
      $('#searchList').innerHTML = searchRows.length ? searchRows.map((r) => rowHtml(r, null)).join('') : '<p class="hint">Aucune action trouvée.</p>';
    } catch (e) { if (e.auth) showLogin(); else $('#searchList').innerHTML = `<p class="hint">❌ ${esc(e.message)}</p>`; }
  }, 350);
}

/* ------------------------------------------------------------ ajuster --- */
function stepFor(c, v) {
  if (c.unit === '$') return null;
  if (c.unit === '%') return Math.abs(v) >= 20 ? 5 : 1;
  if (c.step) return c.step;
  return v != null && Math.abs(v) < 3 ? 0.1 : 1;
}
const LIQ_STEPS = [1e5, 2.5e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2.5e7, 5e7];
function bump(id, side, dir) {
  const c = CRIT_BY_ID[id];
  const crit = stratCrit();
  const arr = crit[id];
  const i = side === 'min' ? 0 : 1;
  let v = arr[i];
  if (c.unit === '$') {
    const k = LIQ_STEPS.findIndex((x) => x >= (v ?? 0));
    v = LIQ_STEPS[Math.max(0, Math.min(LIQ_STEPS.length - 1, (k < 0 ? LIQ_STEPS.length - 1 : k) + dir))];
  } else {
    const s = stepFor(c, v ?? 0);
    v = Math.round(((v ?? 0) + dir * s) * 100) / 100;
  }
  arr[i] = v;
  afterAdjust();
}
let adjTimer = null;
function afterAdjust() {
  save();
  renderAdjust();
  clearTimeout(adjTimer);
  adjTimer = setTimeout(() => { shown = 40; runStrategy(); }, 500);
}
function renderAdjust() {
  const crit = stratCrit();
  const line = (id, side, v) => `<div class="adj-side"><small>${side === 'min' ? 'minimum' : 'maximum'}</small>
      <div class="stepper"><button data-b="${id}|${side}|-1">−</button><b>${esc(val(id, v))}</b><button data-b="${id}|${side}|1">+</button></div></div>`;
  const rowsHtml = Object.entries(crit).map(([id, [min, max]]) => {
    const c = CRIT_BY_ID[id];
    if (!c) return '';
    return `<div class="adj"><div class="adj-h"><b>${esc(c.label)}</b><button class="x" data-del="${id}">Retirer</button></div>
      ${c.tip ? `<p class="muted small">${esc(c.tip)}</p>` : ''}
      <div class="adj-row">${min != null ? line(id, 'min', min) : ''}${max != null ? line(id, 'max', max) : ''}</div></div>`;
  }).join('');
  const preset = PRESETS[st.strat].c;
  const removed = Object.keys(preset).filter((id) => !crit[id]);
  $('#sheetBody').innerHTML = rowsHtml +
    (removed.length ? `<p class="muted small">Critères retirés : ${removed.map((id) => `<button class="link" data-add="${id}">+ ${esc(SHORT[id] || CRIT_BY_ID[id].label)}</button>`).join(' ')}</p>` : '') +
    `<button class="pill-btn full" id="resetAdj">↺ Revenir au réglage recommandé</button>`;
}
function openAdjust() {
  renderAdjust();
  $('#sheet').hidden = false;
  $('#backdrop').hidden = false;
}
function closeAdjust() { $('#sheet').hidden = true; $('#backdrop').hidden = true; }

/* ------------------------------------------------------------ connexion --- */
function showLogin() { $('#login').hidden = false; setTimeout(() => $('#code').focus(), 50); }
async function login(e) {
  e.preventDefault();
  const code = $('#code').value.trim();
  if (!code) return;
  $('#loginBtn').disabled = true;
  try {
    const r = await fetch('../api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      localStorage.setItem(LS_CODE, code);
      $('#login').hidden = true;
      $('#code').value = '';
      if (view === 'results') runStrategy();
      if (view === 'favs') loadFavs();
    } else $('#loginErr').textContent = j.error || 'Code incorrect';
  } catch { $('#loginErr').textContent = 'Pas de connexion Internet.'; }
  $('#loginBtn').disabled = false;
}

function toast(msg) {
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}

/* ------------------------------------------------------------ démarrage --- */
function init() {
  renderHome();
  renderSortSeg();
  $('#marketChips').onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) { st.market = b.dataset.m; save(); renderHome(); rows = []; } };
  $('#capChips').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { st.cap = b.dataset.c; save(); renderHome(); rows = []; } };
  $('#strats').onclick = (e) => {
    const b = e.target.closest('[data-st]');
    if (!b) return;
    if (st.strat !== b.dataset.st) { st.strat = b.dataset.st; st.crit = null; }
    st.sort = 'score';
    save(); renderHome(); shown = 40; rows = [];
    go('results');
  };
  $('#tabs').onclick = (e) => { const b = e.target.closest('[data-view]'); if (b) go(b.dataset.view); };
  $('#sortSeg').onclick = (e) => { const b = e.target.closest('[data-sort]'); if (b) { st.sort = b.dataset.sort; save(); shown = 40; renderResults(); window.scrollTo({ top: 0, behavior: 'smooth' }); } };
  const openRow = (e) => { const b = e.target.closest('.row[data-s]'); if (b) openDetail(b.dataset.s); };
  ['#resList', '#favList', '#searchList'].forEach((s) => $(s).addEventListener('click', openRow));
  $('#backBtn').onclick = closeDetail;
  $('#favBtn').onclick = toggleFav;
  $('#adjustBtn').onclick = openAdjust;
  $('#sheetOk').onclick = closeAdjust;
  $('#backdrop').onclick = closeAdjust;
  $('#sheetBody').onclick = (e) => {
    const b = e.target.closest('[data-b]');
    if (b) { const [id, side, d] = b.dataset.b.split('|'); bump(id, side, +d); return; }
    const del = e.target.closest('[data-del]');
    if (del) { delete stratCrit()[del.dataset.del]; afterAdjust(); return; }
    const add = e.target.closest('[data-add]');
    if (add) { stratCrit()[add.dataset.add] = [...PRESETS[st.strat].c[add.dataset.add]]; afterAdjust(); return; }
    if (e.target.id === 'resetAdj') { st.crit = null; afterAdjust(); }
  };
  $('#q').addEventListener('input', onSearch);
  $('#loginForm').onsubmit = login;
  // Geste « retour » : balayer vers la droite depuis le bord gauche ferme la fiche
  let sx = null;
  $('#detail').addEventListener('touchstart', (e) => { sx = e.touches[0].clientX < 30 ? e.touches[0].clientX : null; }, { passive: true });
  $('#detail').addEventListener('touchend', (e) => { if (sx != null && e.changedTouches[0].clientX - sx > 80) closeDetail(); sx = null; });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
  if (!localStorage.getItem(LS_CODE)) showLogin();
}
init();
