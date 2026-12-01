/* Screener Mondial — logique de l'interface */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const LS_STATE = 'screener.state.v1';
const LS_PRESETS = 'screener.customPresets.v1';
const LS_UNAVAILABLE = 'screener.unavailableFields.v1';
const DIRECT_URL = 'https://scanner.tradingview.com/global/scan';
const LS_CODE = 'screener.accessCode.v1';
const authHeaders = () => ({ 'x-access-code': localStorage.getItem(LS_CODE) || '' });
class AuthError extends Error { constructor() { super('Code d\'accès requis'); this.auth = true; } }

const ALL_MARKETS = Object.values(MARKETS).flat();
const MARKET_INFO = Object.fromEntries(ALL_MARKETS.map(([id, label, flag]) => [id, { label, flag }]));

/* Nom de pays (anglais, tel que renvoyé par la source) → [français, drapeau] */
const COUNTRY_FR = {
  'United States': ['États-Unis', '🇺🇸'], 'Canada': ['Canada', '🇨🇦'], 'Mexico': ['Mexique', '🇲🇽'],
  'France': ['France', '🇫🇷'], 'Germany': ['Allemagne', '🇩🇪'], 'United Kingdom': ['Royaume-Uni', '🇬🇧'],
  'Switzerland': ['Suisse', '🇨🇭'], 'Netherlands': ['Pays-Bas', '🇳🇱'], 'Belgium': ['Belgique', '🇧🇪'],
  'Luxembourg': ['Luxembourg', '🇱🇺'], 'Italy': ['Italie', '🇮🇹'], 'Spain': ['Espagne', '🇪🇸'],
  'Portugal': ['Portugal', '🇵🇹'], 'Austria': ['Autriche', '🇦🇹'], 'Sweden': ['Suède', '🇸🇪'],
  'Norway': ['Norvège', '🇳🇴'], 'Denmark': ['Danemark', '🇩🇰'], 'Finland': ['Finlande', '🇫🇮'],
  'Iceland': ['Islande', '🇮🇸'], 'Poland': ['Pologne', '🇵🇱'], 'Czech Republic': ['Tchéquie', '🇨🇿'],
  'Czechia': ['Tchéquie', '🇨🇿'], 'Hungary': ['Hongrie', '🇭🇺'], 'Greece': ['Grèce', '🇬🇷'],
  'Romania': ['Roumanie', '🇷🇴'], 'Slovakia': ['Slovaquie', '🇸🇰'], 'Serbia': ['Serbie', '🇷🇸'],
  'Estonia': ['Estonie', '🇪🇪'], 'Latvia': ['Lettonie', '🇱🇻'], 'Lithuania': ['Lituanie', '🇱🇹'],
  'Cyprus': ['Chypre', '🇨🇾'], 'Turkey': ['Turquie', '🇹🇷'], 'Türkiye': ['Turquie', '🇹🇷'],
  'Russia': ['Russie', '🇷🇺'], 'Ireland': ['Irlande', '🇮🇪'], 'Jersey': ['Jersey', '🇯🇪'],
  'Japan': ['Japon', '🇯🇵'], 'China': ['Chine', '🇨🇳'], 'Hong Kong': ['Hong Kong', '🇭🇰'],
  'Taiwan': ['Taïwan', '🇹🇼'], 'South Korea': ['Corée du Sud', '🇰🇷'], 'Korea': ['Corée du Sud', '🇰🇷'],
  'India': ['Inde', '🇮🇳'], 'Australia': ['Australie', '🇦🇺'], 'New Zealand': ['Nouvelle-Zélande', '🇳🇿'],
  'Singapore': ['Singapour', '🇸🇬'], 'Malaysia': ['Malaisie', '🇲🇾'], 'Indonesia': ['Indonésie', '🇮🇩'],
  'Thailand': ['Thaïlande', '🇹🇭'], 'Philippines': ['Philippines', '🇵🇭'], 'Vietnam': ['Vietnam', '🇻🇳'],
  'Pakistan': ['Pakistan', '🇵🇰'], 'Bangladesh': ['Bangladesh', '🇧🇩'], 'Sri Lanka': ['Sri Lanka', '🇱🇰'],
  'Israel': ['Israël', '🇮🇱'], 'Saudi Arabia': ['Arabie saoudite', '🇸🇦'],
  'United Arab Emirates': ['Émirats arabes unis', '🇦🇪'], 'Qatar': ['Qatar', '🇶🇦'],
  'Kuwait': ['Koweït', '🇰🇼'], 'Bahrain': ['Bahreïn', '🇧🇭'], 'Egypt': ['Égypte', '🇪🇬'],
  'South Africa': ['Afrique du Sud', '🇿🇦'], 'Morocco': ['Maroc', '🇲🇦'], 'Tunisia': ['Tunisie', '🇹🇳'],
  'Nigeria': ['Nigeria', '🇳🇬'], 'Kenya': ['Kenya', '🇰🇪'], 'Brazil': ['Brésil', '🇧🇷'],
  'Argentina': ['Argentine', '🇦🇷'], 'Chile': ['Chili', '🇨🇱'], 'Colombia': ['Colombie', '🇨🇴'],
  'Peru': ['Pérou', '🇵🇪'], 'Venezuela': ['Venezuela', '🇻🇪'], 'Bermuda': ['Bermudes', '🇧🇲'],
  'Cayman Islands': ['Îles Caïmans', '🇰🇾'], 'British Virgin Islands': ['Îles Vierges brit.', '🇻🇬'],
};

const CURRENCY_SYMBOL = { usd: '$', eur: '€', cad: 'C$', chf: 'CHF', gbp: '£', jpy: '¥' };

/* ---------------------------------------------------------------- état --- */
const state = {
  markets: new Set(ALL_MARKETS.map((m) => m[0])),
  caps: new Set(),
  capMin: '',
  capMax: '',
  sectors: new Set(SECTORS.map((s) => s[0])),
  crit: {},
  cols: [...DEFAULT_VISIBLE],   // colonnes affichées, dans l'ordre
  live: true,                   // mise à jour en direct
  wQuality: 75,
  currency: 'usd',
  limit: 1000,
  primaryOnly: true,
  includeDR: false,
  includePref: false,
  preset: 'qualite',
};
let rows = [];
let totalCount = 0;
let truncated = false;
let sort = { key: 'score', dir: 'desc' };
let lastFetchSort = null;
let unavailable = new Set(JSON.parse(localStorage.getItem(LS_UNAVAILABLE) || '[]'));
let useDirect = false;
let busy = false;
let rawRows = [];          // résultats reçus de la source (avant filtres calculés)
let runSeq = 0;            // n° de la dernière requête (ignore les réponses périmées)
let liveTimer = null;

function critDefaults() {
  const o = {};
  for (const c of CRITERIA) o[c.id] = { on: false, min: null, max: null };
  return o;
}
state.crit = critDefaults();

/* Libellés courts (cartes du téléphone, critères actifs) */
const SHORT = {
  score: 'Score', qscore: 'Qualité', vscore: 'Valo.', mcap: 'Cap.', close: 'Cours', change: 'Var. jour',
  roic: 'ROIC', roe: 'ROE', roa: 'ROA', gm: 'Marge brute', om: 'Marge op.', nm: 'Marge nette', fcfm: 'Marge FCF',
  de: 'Dette/CP', cr: 'Liquidité', pio: 'Piotroski', altz: 'Altman Z', revg: 'Croiss. CA', epsg: 'Croiss. BPA',
  pe: 'PER', peg: 'PEG', pb: 'P/VC', ps: 'P/CA', pfcf: 'P/FCF', evebitda: 'VE/EBITDA', dy: 'Rdt div.', payout: 'Distrib.',
  vol: 'Vol. 1 j', avgvol10: 'Vol. 10 j', avgvol: 'Vol. 30 j', avgvol90: 'Vol. 90 j', relvol: 'Vol. relatif',
  volsust10: 'Vol. soutenu', volsust30: 'Vol. 30/90', liq: 'Liquidité $', rs: 'Force rel.', rsi: 'RSI',
  hi52: 'vs plus haut', sma200: 'vs MM200', perfW: 'Perf 1 sem', perf1M: 'Perf 1 m', perf3M: 'Perf 3 m', perf6M: 'Perf 6 m',
  perfYTD: 'Perf YTD', perfY: 'Perf 1 an', perf5Y: 'Perf 5 ans', anr: 'Analystes', anbuy: '% achat', ann: 'Nb analystes',
  upside: 'Potentiel', target: 'Objectif', beta: 'Bêta', rating: 'Technique',
};
const MOBILE_MQ = window.matchMedia('(max-width: 700px)');
const isMobile = () => MOBILE_MQ.matches;
const CARD_PAGE = 60;
let cardLimit = CARD_PAGE;

/* ------------------------------------------------------------ formatage --- */
const nf = (d) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const NF0 = nf(0), NF1 = nf(1), NF2 = nf(2);

function fmtMoney(v) {
  if (v == null || !isFinite(v)) return '—';
  const sym = CURRENCY_SYMBOL[state.currency] || '';
  const a = Math.abs(v);
  if (a >= 1e12) return NF2.format(v / 1e12) + ' T' + sym;
  if (a >= 1e9) return NF1.format(v / 1e9) + ' Md' + sym;
  if (a >= 1e6) return NF0.format(v / 1e6) + ' M' + sym;
  if (a >= 1e3) return NF0.format(v / 1e3) + ' k' + sym;
  return NF0.format(v) + ' ' + sym;
}
function fmtCount(v) {
  const a = Math.abs(v);
  if (a >= 1e9) return NF1.format(v / 1e9) + ' Md';
  if (a >= 1e6) return NF1.format(v / 1e6) + ' M';
  if (a >= 1e3) return NF0.format(v / 1e3) + ' k';
  return NF0.format(v);
}
/* Note des analystes (1 = achat fort … 3 = vente forte) → libellé + teinte */
function analystLabel(v) {
  if (v == null || !isFinite(v)) return null;
  if (v < 1.5) return ['Achat fort', 140];
  if (v < 1.9) return ['Achat', 100];
  if (v <= 2.1) return ['Neutre', 50];
  if (v <= 2.5) return ['Vente', 20];
  return ['Vente forte', 0];
}
function fmt(v, unit, r) {
  if (v == null || (typeof v === 'number' && !isFinite(v))) return '—';
  if (typeof v !== 'number') return esc(String(v));
  switch (unit) {
    case '%': return NF1.format(v) + ' %';
    case 'x': return NF2.format(v);
    case '$': return fmtMoney(v);
    case 'n': return fmtCount(v);
    case 'an': {
      const l = analystLabel(v);
      return `<span class="pill an" style="--h:${l[1]}" title="Note ${NF2.format(v)} / 3">${l[0]}</span>`;
    }
    case 'px': return (v >= 1000 ? NF0.format(v) : NF2.format(v)) + (r && r.currency ? ` <small class="cur">${esc(r.currency)}</small>` : '');
    default: return Math.abs(v) < 10 && v % 1 !== 0 ? NF2.format(v) : NF1.format(v);
  }
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------------------------------------------------- colonnes --- */
function allColumns() {
  const crit = CRITERIA.map((c) => ({
    key: c.id, label: c.label, title: c.tip || c.label, field: c.field, unit: c.unit, better: c.better,
    computed: c.computed, group: c.group,
  }));
  return [...BASE_COLUMNS.map((c) => ({ ...c, group: 'Général' })), ...crit];
}
const COLS = allColumns();
const COL_BY_KEY = Object.fromEntries(COLS.map((c) => [c.key, c]));

/* ------------------------------------------------------------ construction UI --- */
function buildMarkets() {
  const box = $('#markets');
  box.innerHTML = '';
  for (const [region, list] of Object.entries(MARKETS)) {
    const g = document.createElement('div');
    g.className = 'region';
    g.innerHTML = `<label class="region-head"><input type="checkbox" data-region="${esc(region)}"> <b>${esc(region)}</b> <span class="muted" data-rcount></span></label>
      <div class="region-list">${list.map(([id, label, flag]) =>
        `<label class="mk" data-name="${esc(label.toLowerCase())}"><input type="checkbox" value="${id}"> ${flag} ${esc(label)}</label>`).join('')}</div>`;
    box.appendChild(g);
  }
  box.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.region) {
      const ids = MARKETS[t.dataset.region].map((m) => m[0]);
      ids.forEach((id) => (t.checked ? state.markets.add(id) : state.markets.delete(id)));
    } else if (t.value) {
      t.checked ? state.markets.add(t.value) : state.markets.delete(t.value);
    }
    syncMarkets();
    changed();
  });
  $('#mkAll').onclick = () => { ALL_MARKETS.forEach((m) => state.markets.add(m[0])); syncMarkets(); changed(); };
  $('#mkNone').onclick = () => { state.markets.clear(); syncMarkets(); changed(); };
  $('#marketSearch').oninput = (e) => {
    const q = e.target.value.trim().toLowerCase();
    $$('.mk', box).forEach((l) => (l.style.display = !q || l.dataset.name.includes(q) ? '' : 'none'));
  };
}
function syncMarkets() {
  $$('#markets input[value]').forEach((i) => (i.checked = state.markets.has(i.value)));
  $$('#markets .region').forEach((g) => {
    const head = $('input[data-region]', g);
    const ids = MARKETS[head.dataset.region].map((m) => m[0]);
    const n = ids.filter((id) => state.markets.has(id)).length;
    head.checked = n === ids.length;
    head.indeterminate = n > 0 && n < ids.length;
    $('[data-rcount]', g).textContent = `${n}/${ids.length}`;
  });
  const n = state.markets.size;
  $('#marketCount').textContent = n === ALL_MARKETS.length ? 'Monde entier' : `${n} / ${ALL_MARKETS.length}`;
}

function buildCaps() {
  $('#caps').innerHTML = CAP_BUCKETS.map((b) =>
    `<label class="chip"><input type="checkbox" value="${b.id}"><span><b>${b.label}</b><small>${b.desc}</small></span></label>`).join('');
  $('#caps').addEventListener('change', (e) => {
    e.target.checked ? state.caps.add(e.target.value) : state.caps.delete(e.target.value);
    markCustom(); changed();
  });
  $('#capMin').oninput = (e) => { state.capMin = e.target.value; changed(); };
  $('#capMax').oninput = (e) => { state.capMax = e.target.value; changed(); };
}
function syncCaps() {
  $$('#caps input').forEach((i) => (i.checked = state.caps.has(i.value)));
  $('#capMin').value = state.capMin;
  $('#capMax').value = state.capMax;
}

function buildSectors() {
  $('#sectors').innerHTML = SECTORS.map(([en, fr]) =>
    `<label><input type="checkbox" value="${esc(en)}"> ${esc(fr)}</label>`).join('');
  $('#sectors').addEventListener('change', (e) => {
    e.target.checked ? state.sectors.add(e.target.value) : state.sectors.delete(e.target.value);
    markCustom(); syncSectors(); changed();
  });
  $('#secAll').onclick = () => { SECTORS.forEach((s) => state.sectors.add(s[0])); syncSectors(); changed(); };
  $('#secNone').onclick = () => { state.sectors.clear(); syncSectors(); changed(); };
  $('#secNoFin').onclick = () => { SECTORS.forEach((s) => state.sectors.add(s[0])); state.sectors.delete('Finance'); syncSectors(); changed(); };
}
function syncSectors() {
  $$('#sectors input').forEach((i) => (i.checked = state.sectors.has(i.value)));
  const n = state.sectors.size;
  $('#sectorCount').textContent = n === SECTORS.length ? 'Tous' : `${n} / ${SECTORS.length}`;
}

/* Les montants ($) sont saisis en millions. */
const toInput = (c, v) => (v == null ? '' : c.unit === '$' ? v / 1e6 : v);
const fromInput = (c, s) => {
  if (s === '' || s == null) return null;
  const v = parseFloat(String(s).replace(',', '.'));
  if (!isFinite(v)) return null;
  return c.unit === '$' ? v * 1e6 : v;
};

function buildCriteria() {
  const box = $('#criteria');
  const groups = {};
  CRITERIA.forEach((c) => (groups[c.group] ||= []).push(c));
  box.innerHTML = Object.entries(groups).map(([g, list]) => `
    <div class="crit-group" data-group="${esc(g)}">
    <h3 class="cg-head"><span>${esc(g)}</span><span class="cg-count"></span><span class="chev">▸</span></h3>
    <div class="cg-body">
    ${list.map((c) => {
      const u = c.unit === '$' ? 'M' : c.unit === 'x' ? '×' : c.unit === 'n' ? '' : c.unit === 'an' ? '/3' : c.unit === 'px' ? '' : c.unit;
      return `<div class="crit" data-id="${c.id}">
        <label class="crit-name" title="${esc(c.tip || c.label)}"><input type="checkbox" data-k="on"> ${esc(c.label)}${c.tip ? ' <span class="info" data-tip="' + c.id + '">ⓘ</span>' : ''}</label>
        <div class="crit-tip" hidden>${esc(c.tip || '')}</div>
        <div class="crit-inputs">
          <input type="number" inputmode="decimal" step="${c.step || 'any'}" data-k="min" placeholder="min">
          <span class="dash">→</span>
          <input type="number" inputmode="decimal" step="${c.step || 'any'}" data-k="max" placeholder="max">
          <span class="unit">${esc(u)}</span>
        </div>
        <div class="crit-na" hidden>Non disponible dans la source de données</div>
      </div>`;
    }).join('')}</div></div>`).join('');

  box.addEventListener('click', (e) => {
    const head = e.target.closest('.cg-head');
    if (head) { head.parentElement.classList.toggle('open'); return; }
    const tip = e.target.closest('[data-tip]');
    if (tip) { e.preventDefault(); const t = $('.crit-tip', tip.closest('.crit')); t.hidden = !t.hidden; }
  });
  box.addEventListener('input', (e) => {
    const row = e.target.closest('.crit');
    if (!row) return;
    const c = CRIT_BY_ID[row.dataset.id];
    const st = state.crit[c.id];
    const k = e.target.dataset.k;
    if (k === 'on') st.on = e.target.checked;
    else {
      st[k] = fromInput(c, e.target.value);
      if (e.target.value !== '') { st.on = true; $('[data-k=on]', row).checked = true; }
    }
    row.classList.toggle('active', st.on);
    markCustom();
    syncCritSummary();
    if (c.computed) { saveState(); refilter(); } else changed();
  });
  $('#activeCrit').addEventListener('click', (e) => {
    const x = e.target.closest('[data-off]');
    if (!x) return;
    const c = CRIT_BY_ID[x.dataset.off];
    state.crit[c.id].on = false;
    markCustom();
    syncCriteria();
    if (c.computed) { saveState(); refilter(); } else changed();
  });
}

/* Texte court d'un critère actif, ex. « ROIC ≥ 12 % » */
function fv(c, v) {
  if (v == null) return '';
  if (c.unit === '$') return fmtMoney(v);
  if (c.unit === 'n') return fmtCount(v);
  const s = Number.isInteger(v) ? NF0.format(v) : NF2.format(v).replace(/,?0+$/, '');
  return s + (c.unit === '%' ? ' %' : '');
}
function critText(c, st) {
  const n = SHORT[c.id] || c.label;
  if (st.min != null && st.max != null) return `${n} ${fv(c, st.min)} → ${fv(c, st.max)}`;
  if (st.min != null) return `${n} ≥ ${fv(c, st.min)}`;
  if (st.max != null) return `${n} ≤ ${fv(c, st.max)}`;
  return n;
}
function activeCriteria() {
  return CRITERIA.filter((c) => state.crit[c.id].on && (state.crit[c.id].min != null || state.crit[c.id].max != null) && !(c.field && unavailable.has(c.field)));
}
function syncCritSummary() {
  const act = activeCriteria();
  $('#activeCrit').innerHTML = act.length
    ? `<div class="ac-title">Critères actifs (${act.length})</div>` + act.map((c) => `<span class="ac-chip">${esc(critText(c, state.crit[c.id]))}<button data-off="${c.id}" aria-label="Retirer">✕</button></span>`).join('')
    : '<div class="ac-title muted">Aucun critère actif : toutes les actions des marchés choisis.</div>';
  $$('#criteria .crit-group').forEach((g) => {
    const n = $$('.crit', g).filter((r) => state.crit[r.dataset.id].on).length;
    $('.cg-count', g).textContent = n ? n : '';
  });
  const badge = $('#filterBadge');
  if (badge) { badge.textContent = act.length; badge.hidden = !act.length; }
}
function syncCriteria() {
  $$('#criteria .crit').forEach((row) => {
    const c = CRIT_BY_ID[row.dataset.id];
    const st = state.crit[c.id];
    $('[data-k=on]', row).checked = st.on;
    $('[data-k=min]', row).value = toInput(c, st.min);
    $('[data-k=max]', row).value = toInput(c, st.max);
    row.classList.toggle('active', st.on);
    const na = unavailable.has(c.field);
    row.classList.toggle('na', na);
    $('.crit-na', row).hidden = !na;
  });
  // Ouvre les thèmes qui contiennent des critères actifs
  $$('#criteria .crit-group').forEach((g) => {
    if ($$('.crit', g).some((r) => state.crit[r.dataset.id].on)) g.classList.add('open');
  });
  syncCritSummary();
}

function buildOptions() {
  const w = $('#wQuality');
  const upd = () => { $('#wLabel').textContent = `Qualité ${state.wQuality} % · Valorisation ${100 - state.wQuality} %`; };
  w.oninput = () => { state.wQuality = +w.value; upd(); saveState(); if (rawRows.length) refilter(); };
  $('#currency').onchange = (e) => { state.currency = e.target.value; changed(); };
  $('#limit').onchange = (e) => { state.limit = +e.target.value; changed(); };
  $('#primaryOnly').onchange = (e) => { state.primaryOnly = e.target.checked; changed(); };
  $('#includeDR').onchange = (e) => { state.includeDR = e.target.checked; changed(); };
  $('#includePref').onchange = (e) => { state.includePref = e.target.checked; changed(); };
  upd();
}
function syncOptions() {
  $('#wQuality').value = state.wQuality;
  $('#wLabel').textContent = `Qualité ${state.wQuality} % · Valorisation ${100 - state.wQuality} %`;
  $('#currency').value = state.currency;
  $('#limit').value = String(state.limit);
  $('#primaryOnly').checked = state.primaryOnly;
  $('#includeDR').checked = state.includeDR;
  $('#includePref').checked = state.includePref;
}

function syncAll() { syncMarkets(); syncCaps(); syncSectors(); syncCriteria(); syncOptions(); syncPresetSelect(); $('#live').checked = state.live; }

/* ------------------------------------------------------------ préréglages --- */
function customPresets() { return JSON.parse(localStorage.getItem(LS_PRESETS) || '{}'); }

function syncPresetSelect() {
  const sel = $('#preset');
  const custom = customPresets();
  sel.innerHTML =
    `<optgroup label="Préréglages experts">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.name)}</option>`).join('')}</optgroup>` +
    (Object.keys(custom).length ? `<optgroup label="Mes préréglages">${Object.keys(custom).map((k) => `<option value="custom:${esc(k)}">📁 ${esc(k)}</option>`).join('')}</optgroup>` : '') +
    `<option value="__custom" disabled>✏️ Personnalisé</option>`;
  sel.value = state.preset;
  if (sel.value !== state.preset) sel.value = '__custom';
  $('#deletePreset').hidden = !String(state.preset).startsWith('custom:');
}
function markCustom() {
  if (state.preset !== '__custom') { state.preset = '__custom'; syncPresetSelect(); }
}

function applyPreset(key) {
  if (key.startsWith('custom:')) {
    const p = customPresets()[key.slice(7)];
    if (!p) return;
    loadSnapshot(p);
  } else {
    const p = PRESETS[key];
    state.crit = critDefaults();
    for (const [id, [min, max]] of Object.entries(p.c)) state.crit[id] = { on: true, min, max };
    state.caps = new Set(p.caps);
    state.capMin = ''; state.capMax = '';
    state.sectors = new Set(SECTORS.map((s) => s[0]));
  }
  state.preset = key;
  syncAll();
  changed();
}

function snapshot() {
  return {
    markets: [...state.markets], caps: [...state.caps], capMin: state.capMin, capMax: state.capMax,
    sectors: [...state.sectors], crit: state.crit, cols: state.cols, colsVersion: COLS_VERSION, live: state.live, wQuality: state.wQuality,
    currency: state.currency, limit: state.limit, primaryOnly: state.primaryOnly,
    includeDR: state.includeDR, includePref: state.includePref, preset: state.preset,
  };
}
function loadSnapshot(s) {
  if (!s) return;
  if (s.markets) state.markets = new Set(s.markets.filter((m) => MARKET_INFO[m]));
  if (s.caps) state.caps = new Set(s.caps);
  if (s.sectors) state.sectors = new Set(s.sectors);
  if (s.cols) state.cols = s.cols.filter((k) => COL_BY_KEY[k]);
  else if (s.visible) state.cols = DEFAULT_VISIBLE.filter((k) => s.visible.includes(k));
  const v = s.colsVersion || 1;
  const add = (list) => list.forEach((k) => { if (!state.cols.includes(k)) state.cols.push(k); });
  if (v < 2) add(NEW_IN_V2);
  if (v < 3) add(NEW_IN_V3);
  if (s.live !== undefined) state.live = s.live;
  const crit = critDefaults();
  for (const [k, v] of Object.entries(s.crit || {})) if (crit[k]) crit[k] = v;
  state.crit = crit;
  for (const k of ['capMin', 'capMax', 'wQuality', 'currency', 'limit', 'primaryOnly', 'includeDR', 'includePref', 'preset']) {
    if (s[k] !== undefined) state[k] = s[k];
  }
}
function saveState() { localStorage.setItem(LS_STATE, JSON.stringify(snapshot())); }

function bindPresets() {
  $('#preset').onchange = (e) => applyPreset(e.target.value);
  $('#savePreset').onclick = () => {
    const name = prompt('Nom de votre préréglage :', '');
    if (!name || !name.trim()) return;
    const all = customPresets();
    state.preset = 'custom:' + name.trim();
    all[name.trim()] = snapshot();
    localStorage.setItem(LS_PRESETS, JSON.stringify(all));
    syncPresetSelect(); saveState();
  };
  $('#deletePreset').onclick = () => {
    const name = String(state.preset).slice(7);
    if (!confirm(`Supprimer le préréglage « ${name} » ?`)) return;
    const all = customPresets();
    delete all[name];
    localStorage.setItem(LS_PRESETS, JSON.stringify(all));
    state.preset = '__custom';
    syncPresetSelect(); saveState();
  };
}

/* ------------------------------------------------------------ requête --- */
function capRange() {
  const sym = 1e6;
  const cmin = state.capMin !== '' ? parseFloat(state.capMin) * sym : null;
  const cmax = state.capMax !== '' ? parseFloat(state.capMax) * sym : null;
  if (cmin != null || cmax != null) return { min: cmin, max: cmax, buckets: null };
  const sel = CAP_BUCKETS.filter((b) => state.caps.has(b.id));
  if (!sel.length || sel.length === CAP_BUCKETS.length) return { min: null, max: null, buckets: null };
  const min = Math.min(...sel.map((b) => b.min));
  const max = sel.some((b) => b.max == null) ? null : Math.max(...sel.map((b) => b.max));
  return { min: min || null, max, buckets: sel };
}

function rangeFilter(field, min, max) {
  if (min != null && max != null) return { left: field, operation: 'in_range', right: [min, max] };
  if (min != null) return { left: field, operation: 'egreater', right: min };
  if (max != null) return { left: field, operation: 'eless', right: max };
  return null;
}

const BASE_FIELDS = ['name', 'description', 'logoid', 'exchange', 'country', 'sector', 'industry',
  'market_cap_basic', 'close', 'change', 'subtype'];

function buildPayload(sortField, sortDir) {
  const columns = [...new Set([...BASE_FIELDS, ...CRITERIA.filter((c) => c.field).map((c) => c.field), ...EXTRA_FIELDS])]
    .filter((f) => !unavailable.has(f));
  const filter = [];
  filter.push(state.includeDR
    ? { left: 'type', operation: 'in_range', right: ['stock', 'dr'] }
    : { left: 'type', operation: 'equal', right: 'stock' });
  if (state.primaryOnly) filter.push({ left: 'is_primary', operation: 'equal', right: true });
  if (state.sectors.size < SECTORS.length) filter.push({ left: 'sector', operation: 'in_range', right: [...state.sectors] });
  const cr = capRange();
  const cf = rangeFilter('market_cap_basic', cr.min, cr.max);
  if (cf) filter.push(cf);
  for (const c of CRITERIA) {
    const st = state.crit[c.id];
    if (!st.on || c.computed || unavailable.has(c.field)) continue;
    const f = rangeFilter(c.field, st.min, st.max);
    if (f) filter.push(f);
  }
  return {
    markets: [...state.markets],
    symbols: { query: { types: [] }, tickers: [] },
    options: { lang: 'fr' },
    columns,
    filter,
    sort: { sortBy: sortField || 'market_cap_basic', sortOrder: sortDir || 'desc' },
    range: [0, state.limit],
    price_conversion: { to_currency: state.currency },
  };
}

async function postScan(payload) {
  const body = JSON.stringify(payload);
  const opts = { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body };
  if (!useDirect) {
    let r = null;
    try { r = await fetch('api/scan', opts); } catch (e) { /* page ouverte sans le serveur local : on tente en direct */ }
    if (r && r.status === 401) throw new AuthError();
    if (r && r.status !== 404 && r.status !== 405) return await parseResp(r);
    useDirect = true;
  }
  const r = await fetch(DIRECT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body });
  return parseResp(r);
}
async function parseResp(r) {
  const text = await r.text();
  let j;
  try { j = JSON.parse(text); } catch { j = { error: `Réponse inattendue (HTTP ${r.status}) : ${text.slice(0, 200)}` }; }
  if (!r.ok && !j.error) j.error = `HTTP ${r.status}`;
  return j;
}

/* Envoie la requête ; si la source ne connaît pas un champ, on le retire et on recommence. */
async function scan(sortField, sortDir) {
  let payload = buildPayload(sortField, sortDir);
  const dropped = [];
  for (let attempt = 0; attempt < 12; attempt++) {
    const j = await postScan(payload);
    if (!j.error) return { j, payload, dropped };
    const fields = [...new Set([...payload.columns, ...payload.filter.map((f) => f.left)])]
      .sort((a, b) => b.length - a.length);
    const bad = fields.find((f) => j.error.includes(f));
    if (!bad || ['name', 'type', 'market_cap_basic'].includes(bad)) throw new Error(j.error);
    unavailable.add(bad);
    dropped.push(bad);
    localStorage.setItem(LS_UNAVAILABLE, JSON.stringify([...unavailable]));
    payload = buildPayload(sortField, sortDir);
  }
  throw new Error('Trop de champs refusés par la source de données.');
}

/* --------------------------------------------------------- mise à jour en direct --- */
/* Un paramètre qui touche la requête a changé : on mémorise et, en mode direct, on relance (anti-rebond). */
function changed() {
  saveState();
  if (!state.live) { setStatus('Réglages modifiés — cliquez sur « Lancer la recherche ».', 'warn'); return; }
  clearTimeout(liveTimer);
  setStatus('<span class="spin"></span> Mise à jour…', 'busy');
  liveTimer = setTimeout(() => run(), 450);
}

async function run(serverSort) {
  clearTimeout(liveTimer);
  if (!state.markets.size) return setStatus('⚠️ Sélectionnez au moins un marché.', 'warn');
  if (!state.sectors.size) return setStatus('⚠️ Sélectionnez au moins un secteur.', 'warn');
  const seq = ++runSeq;
  busy = true;
  $('#run').classList.add('loading');
  setStatus(`<span class="spin"></span> Interrogation de ${state.markets.size} marché(s)…`, 'busy');
  try {
    const sf = serverSort ? COL_BY_KEY[serverSort.key]?.field : null;
    const { j, dropped } = await scan(sf, serverSort?.dir);
    if (seq !== runSeq) return;                    // une requête plus récente est partie entre-temps
    lastFetchSort = sf ? serverSort : null;
    const cols = buildPayload().columns;
    totalCount = j.totalCount || 0;
    truncated = totalCount > (j.data || []).length;
    rawRows = (j.data || []).map((it) => {
      const r = { s: it.s };
      cols.forEach((f, i) => (r[f] = it.d[i]));
      return r;
    });
    computeDerived(rawRows);
    if (!serverSort && !COL_BY_KEY[sort.key]) sort = { key: 'score', dir: 'desc' };
    refilter();
    syncCriteria();
    showNotes(dropped);
  } catch (e) {
    if (seq !== runSeq) return;
    if (e.auth) { showLogin(); setStatus('🔒 Entrez votre code d\'accès.', 'warn'); return; }
    console.error(e);
    setStatus(`❌ Erreur : ${esc(e.message)}. Vérifiez votre connexion Internet.`, 'err');
  } finally {
    if (seq === runSeq) { busy = false; $('#run').classList.remove('loading'); }
  }
}

function updateStatus() {
  const nm = state.markets.size === ALL_MARKETS.length ? 'tous les marchés mondiaux' : `${state.markets.size} marché(s)`;
  let msg = `<b>${NF0.format(rows.length)}</b> action(s) affichée(s)`;
  msg += rows.length !== totalCount ? ` sur <b>${NF0.format(totalCount)}</b> trouvée(s)` : '';
  msg += ` — ${nm}.`;
  if (truncated) {
    msg += ` <span class="warn">Seules les ${NF0.format(rawRows.length)} premières ont été chargées (${lastFetchSort ? 'selon ' + esc(COL_BY_KEY[lastFetchSort.key].label) : 'plus grosses capitalisations'}) : augmentez « Nombre max. de résultats » ou resserrez les critères.</span>`;
  }
  setStatus(msg);
  $('#exportCsv').disabled = !rows.length;
}

/* -------------------------------------------------- valeurs calculées --- */
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

function computeDerived(list) {
  for (const r of list) {
    const close = num(r.close);
    const tgt = num(r.price_target_average), hi = num(r.price_52_week_high), sma = num(r.SMA200);
    r.__upside = close && tgt ? (tgt / close - 1) * 100 : null;
    r.__hi52 = close && hi ? (close / hi - 1) * 100 : null;
    r.__sma200 = close && sma ? (close / sma - 1) * 100 : null;
    const v10 = num(r.average_volume_10d_calc), v30 = num(r.average_volume_30d_calc), v90 = num(r.average_volume_90d_calc);
    r.__volsust10 = v10 && v90 ? v10 / v90 : null;
    r.__volsust30 = v30 && v90 ? v30 / v90 : null;
    const tot = num(r.recommendation_total);
    r.__anbuy = tot ? (((num(r.recommendation_buy) || 0) + (num(r.recommendation_over) || 0)) / tot) * 100 : null;
    const p3 = num(r['Perf.3M']), p6 = num(r['Perf.6M']), p12 = num(r['Perf.Y']);
    r.__rsraw = p3 != null && p6 != null && p12 != null ? 0.4 * p3 + 0.3 * p6 + 0.3 * p12 : null;
  }
  // Force relative : rang 1–99 parmi toutes les actions chargées
  const vals = list.map((r) => r.__rsraw).filter((v) => v != null).sort((a, b) => a - b);
  const n = vals.length;
  for (const r of list) {
    if (r.__rsraw == null || !n) { r.__rs = null; continue; }
    let lo = 0, hi = n;
    while (lo < hi) { const m = (lo + hi) >> 1; vals[m] < r.__rsraw ? (lo = m + 1) : (hi = m); }
    r.__rs = Math.max(1, Math.min(99, Math.round(n === 1 ? 50 : (lo / (n - 1)) * 98 + 1)));
  }
}

/* Valeur d'une colonne/critère pour une ligne (champ de la source ou valeur calculée). */
function rawValue(r, key) {
  const c = COL_BY_KEY[key];
  if (!c) return null;
  if (c.client || c.computed) return r['__' + key];
  return c.field ? r[c.field] : null;
}

/* Filtres appliqués dans le navigateur : instantanés, sans nouvelle requête. */
function refilter() {
  cardLimit = CARD_PAGE;
  const cr = capRange();
  const comp = CRITERIA.filter((c) => c.computed && state.crit[c.id].on && (state.crit[c.id].min != null || state.crit[c.id].max != null));
  rows = rawRows.filter((r) => {
    if (!state.includePref && r.subtype === 'preferred') return false;
    if (cr.buckets) {
      const v = r.market_cap_basic;
      if (v == null) return false;
      if (!cr.buckets.some((b) => v >= b.min && (b.max == null || v < b.max))) return false;
    }
    for (const c of comp) {
      const v = r['__' + c.id], st = state.crit[c.id];
      if (v == null) return false;
      if (st.min != null && v < st.min) return false;
      if (st.max != null && v > st.max) return false;
    }
    return true;
  });
  computeScores();
  sortRows();
  render();
  updateStatus();
}

/* ------------------------------------------------------------ scores --- */
function percentiles(field, better, positiveOnly) {
  const vals = [];
  rows.forEach((r) => {
    const v = r[field];
    if (typeof v === 'number' && isFinite(v) && (!positiveOnly || v > 0)) vals.push(v);
  });
  vals.sort((a, b) => a - b);
  const n = vals.length;
  const map = new Map();
  if (!n) return map;
  rows.forEach((r) => {
    const v = r[field];
    if (typeof v !== 'number' || !isFinite(v)) return;
    if (positiveOnly && v <= 0) { map.set(r, 0); return; } // bénéfice négatif = pire valorisation
    let lo = 0, hi = n;
    while (lo < hi) { const m = (lo + hi) >> 1; vals[m] < v ? (lo = m + 1) : (hi = m); }
    let eq = lo; while (eq < n && vals[eq] === v) eq++;
    const p = n === 1 ? 0.5 : (lo + (eq - lo - 1) / 2) / (n - 1);
    map.set(r, better === 'high' ? p : 1 - p);
  });
  return map;
}

function weighted(weights, nullScore) {
  const parts = [];
  for (const [id, w] of Object.entries(weights)) {
    const c = CRIT_BY_ID[id];
    if (unavailable.has(c.field)) continue;
    parts.push({ w, map: percentiles(c.field, c.better, c.group === 'Valorisation') });
  }
  const tot = parts.reduce((s, p) => s + p.w, 0) || 1;
  return (r) => Math.round((parts.reduce((s, p) => s + p.w * (p.map.has(r) ? p.map.get(r) : nullScore), 0) / tot) * 100);
}

function computeScores() {
  if (!rows.length) return;
  const q = weighted(QUALITY_WEIGHTS, 0.25);
  const v = weighted(VALUE_WEIGHTS, 0.25);
  const wq = state.wQuality / 100;
  rows.forEach((r) => {
    r.__qscore = q(r);
    r.__vscore = v(r);
    r.__score = Math.round(wq * r.__qscore + (1 - wq) * r.__vscore);
  });
}

/* ------------------------------------------------------------ tri --- */
const TEXT_COLS = ['name', 'country', 'sector', 'industry'];
function valueOf(r, key) {
  if (key === 'name') return (r.description || r.name || '').toLowerCase();
  if (key === 'country') return (COUNTRY_FR[r.country]?.[0] || r.country || '').toLowerCase();
  if (key === 'sector') return (SECTOR_FR[r.sector] || r.sector || '').toLowerCase();
  if (key === 'industry') return (r.industry || '').toLowerCase();
  return rawValue(r, key);
}
function sortRows() {
  const { key, dir } = sort;
  if (!COL_BY_KEY[key] || key === 'news') return;
  const m = dir === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    const va = valueOf(a, key), vb = valueOf(b, key);
    const na = va == null || va === '' || (typeof va === 'number' && !isFinite(va));
    const nb = vb == null || vb === '' || (typeof vb === 'number' && !isFinite(vb));
    if (na && nb) return 0;
    if (na) return 1;          // valeurs manquantes toujours en bas
    if (nb) return -1;
    if (typeof va === 'string') return va.localeCompare(vb, 'fr') * m;
    return (va - vb) * m;
  });
}

function onHeaderClick(key) {
  const c = COL_BY_KEY[key];
  if (key === 'news') return;
  const textCol = TEXT_COLS.includes(key);
  // 1er clic : le « meilleur » d'abord (ex. PER le plus bas, ROIC le plus haut) ; 2e clic : inverse.
  const first = textCol ? 'asc' : c.better === 'low' ? 'asc' : 'desc';
  const dir = sort.key === key ? (sort.dir === 'asc' ? 'desc' : 'asc') : first;
  sort = { key, dir };
  // Liste tronquée : on redemande à la source les meilleurs titres selon ce critère.
  if (truncated && c.field && !textCol && !c.computed) { run({ key, dir }); return; }
  sortRows();
  render();
}

/* ------------------------------------------------------------ rendu --- */
function visibleCols() {
  return state.cols.map((k) => COL_BY_KEY[k]).filter((c) => c && !(c.field && unavailable.has(c.field)));
}

function scoreCell(v) {
  if (v == null) return '<td class="num">—</td>';
  const hue = Math.round((v / 100) * 120);
  return `<td class="num"><span class="pill" style="--h:${hue}">${v}</span></td>`;
}

const SIGNED = ['change', 'revg', 'epsg', 'perfW', 'perf1M', 'perf3M', 'perf6M', 'perfYTD', 'perfY', 'perf5Y', 'rating', 'upside', 'sma200'];
function cellClass(c, v) {
  if (typeof v !== 'number') return '';
  if (SIGNED.includes(c.key)) return v > 0 ? 'pos' : v < 0 ? 'neg' : '';
  if (c.key === 'relvol') return v >= 1.5 ? 'hot' : '';
  if (c.key === 'volsust10') return v >= 1.3 ? 'hot' : '';
  if (c.key === 'volsust30') return v >= 1.2 ? 'hot' : '';
  if (c.key === 'rsi') return v >= 70 ? 'neg' : v <= 30 ? 'pos' : '';
  const st = state.crit[c.key];
  if (st && st.on) {
    const ok = (st.min == null || v >= st.min) && (st.max == null || v <= st.max);
    return ok ? 'ok' : '';
  }
  return '';
}

function cellHtml(c, r) {
  switch (c.key) {
    case 'score': case 'qscore': case 'vscore': return scoreCell(r['__' + c.key]);
    case 'rs': {
      const v = r.__rs;
      return v == null ? '<td class="num">—</td>' : `<td class="num"><span class="pill" style="--h:${Math.round(v * 1.2)}">${v}</span></td>`;
    }
    case 'name': {
      const logo = r.logoid ? `<img loading="lazy" src="https://s3-symbol-logo.tradingview.com/${esc(r.logoid)}.svg" alt="" onerror="this.remove()">` : '';
      return `<td class="name"><div class="nm">${logo}<div><b>${esc(r.description || r.name)}</b><small>${esc(r.s)}</small></div></div></td>`;
    }
    case 'news': return `<td class="newscell"><button class="newsbtn" data-news="${esc(r.s)}" title="Lire les dernières actualités">📰</button></td>`;
    case 'country': {
      const fr = COUNTRY_FR[r.country];
      return `<td>${fr ? fr[1] + ' ' + esc(fr[0]) : esc(r.country || '—')}</td>`;
    }
    case 'sector': return `<td>${esc(SECTOR_FR[r.sector] || r.sector || '—')}</td>`;
    case 'industry': return `<td>${esc(r.industry || '—')}</td>`;
    default: {
      const v = rawValue(r, c.key);
      return `<td class="num ${cellClass(c, v)}">${fmt(v, c.unit, r)}</td>`;
    }
  }
}

function filteredList() {
  const q = $('#filterText').value.trim().toLowerCase();
  return q ? rows.filter((r) => [r.name, r.description, r.country, COUNTRY_FR[r.country]?.[0], r.sector, SECTOR_FR[r.sector], r.industry, r.s]
    .some((x) => x && String(x).toLowerCase().includes(q))) : rows;
}

/* Indicateurs montrés sur les cartes : les colonnes choisies, dans l'ordre (6 max). */
const CARD_SKIP = ['score', 'name', 'news', 'country', 'sector', 'industry', 'close', 'change', 'mcap'];
function cardMetrics() { return visibleCols().filter((c) => !CARD_SKIP.includes(c.key)).slice(0, 6); }

function metricHtml(c, r) {
  const v = rawValue(r, c.key);
  let inner;
  if (c.key === 'rs' || c.key === 'qscore' || c.key === 'vscore') inner = v == null ? '—' : `<span class="pill" style="--h:${Math.round(v * 1.2)}">${v}</span>`;
  else inner = `<span class="${cellClass(c, v)}">${fmt(v, c.unit, r)}</span>`;
  return `<div class="m"><small>${esc(SHORT[c.key] || c.label)}</small><b>${inner}</b></div>`;
}

function renderCards() {
  const list = filteredList();
  const metrics = cardMetrics();
  const sc = (v) => v == null ? '<span class="bigscore">—</span>' : `<span class="bigscore" style="--h:${Math.round(v * 1.2)}">${v}</span>`;
  const html = list.slice(0, cardLimit).map((r, i) => {
    const fr = COUNTRY_FR[r.country];
    const logo = r.logoid ? `<img loading="lazy" src="https://s3-symbol-logo.tradingview.com/${esc(r.logoid)}.svg" alt="" onerror="this.remove()">` : '';
    const ticker = String(r.s).split(':')[1] || r.s;
    return `<article class="card" data-s="${esc(r.s)}">
      <div class="c-top">
        <span class="c-rank">${i + 1}</span>
        ${logo}
        <div class="c-name"><b>${esc(r.description || r.name)}</b><small>${fr ? fr[1] + ' ' : ''}${esc(ticker)} · ${esc(SECTOR_FR[r.sector] || r.sector || '')}</small></div>
        ${sc(r.__score)}
      </div>
      <div class="c-price"><b>${fmt(r.close, 'px', r)}</b><span class="${cellClass(COL_BY_KEY.change, r.change)}">${fmt(r.change, '%')}</span><span class="muted">${fmtMoney(r.market_cap_basic)}</span>
        <button class="newsbtn" data-news="${esc(r.s)}" aria-label="Actualités">📰</button></div>
      ${metrics.length ? `<div class="c-metrics">${metrics.map((c) => metricHtml(c, r)).join('')}</div>` : ''}
    </article>`;
  });
  if (list.length > cardLimit) html.push(`<button class="more-btn" id="moreCards">Afficher plus (${NF0.format(list.length - cardLimit)} restantes)</button>`);
  $('#cards').innerHTML = html.join('') ||
    `<div class="empty">${rawRows.length ? 'Aucune action ne correspond à ces filtres.' : 'Aucun résultat pour le moment.'}</div>`;
  const more = $('#moreCards');
  if (more) more.onclick = () => { cardLimit += CARD_PAGE; renderCards(); };
  updateSortChip();
}

function updateSortChip() {
  const c = COL_BY_KEY[sort.key];
  $('#sortChip').textContent = `↕ ${SHORT[sort.key] || (c ? c.label : 'Score')} ${sort.dir === 'asc' ? '▲' : '▼'}`;
}

function render() {
  if (isMobile()) {
    $('#results thead tr').innerHTML = '';
    $('#results tbody').innerHTML = '';
    renderCards();
    return;
  }
  $('#cards').innerHTML = '';
  const cols = visibleCols();
  const thead = $('#results thead tr');
  thead.innerHTML = '<th class="rank">#</th>' + cols.map((c) => {
    const s = sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
    const align = TEXT_COLS.includes(c.key) ? 'left' : '';
    return `<th data-key="${c.key}" draggable="true" title="${esc((c.title || c.label) + (c.key === 'news' ? '' : ' — cliquer pour trier, glisser pour déplacer'))}" class="${sort.key === c.key ? 'sorted' : ''} ${align}">${esc(c.label)}<span class="arrow">${s}</span><span class="rm" data-rm="${c.key}" title="Retirer cette colonne">✕</span></th>`;
  }).join('') + '<th class="addcol" title="Ajouter / retirer des colonnes"><button id="addColBtn">＋</button></th>';
  $('#addColBtn').onclick = (e) => { e.stopPropagation(); openColumns(); };

  const list = filteredList();

  const html = [];
  list.forEach((r, i) => {
    let tr = `<tr data-s="${esc(r.s)}"><td class="rank">${i + 1}</td>`;
    for (const c of cols) tr += cellHtml(c, r);
    html.push(tr + '<td></td></tr>');
  });
  $('#results tbody').innerHTML = html.join('') ||
    `<tr><td colspan="${cols.length + 2}" class="empty">${rawRows.length ? 'Aucune action ne correspond à ces filtres.' : 'Aucun résultat pour le moment.'}</td></tr>`;
}

function showNotes() {
  const na = CRITERIA.filter((c) => c.field && unavailable.has(c.field));
  $('#notes').innerHTML = na.length
    ? `<div class="note">ℹ️ Indicateur(s) non fourni(s) par la source de données, ignoré(s) : ${na.map((c) => esc(c.label)).join(', ')}.
       <button class="link" id="resetNA">Réessayer</button></div>` : '';
  const b = $('#resetNA');
  if (b) b.onclick = () => { unavailable.clear(); localStorage.removeItem(LS_UNAVAILABLE); syncCriteria(); run(); };
}

function setStatus(html, cls = '') {
  const el = $('#status');
  el.innerHTML = html;
  el.className = 'status ' + cls;
}

/* ------------------------------------------------- gestion des colonnes --- */
function setCols(cols) {
  state.cols = cols;
  saveState();
  render();
  if (!$('#colModal').hidden) renderColumnsModal();
}
function removeCol(key) { setCols(state.cols.filter((k) => k !== key)); }
function addCol(key) { if (!state.cols.includes(key)) setCols([...state.cols, key]); }
function moveCol(key, toIndex) {
  const cols = state.cols.filter((k) => k !== key);
  cols.splice(Math.max(0, Math.min(toIndex, cols.length)), 0, key);
  setCols(cols);
}

function openColumns() {
  $('#colModal').hidden = false;
  $('#colSearch').value = '';
  renderColumnsModal();
}
function renderColumnsModal() {
  $('#colShown').innerHTML = state.cols.map((k, i) => {
    const c = COL_BY_KEY[k];
    return `<li data-k="${k}"><span class="grip">⋮⋮</span><span class="lbl">${esc(c.label)}</span>
      <button data-up="${k}" ${i === 0 ? 'disabled' : ''} title="Monter">↑</button>
      <button data-down="${k}" ${i === state.cols.length - 1 ? 'disabled' : ''} title="Descendre">↓</button>
      <button data-del="${k}" class="del" title="Retirer">✕</button></li>`;
  }).join('') || '<li class="muted">Aucune colonne.</li>';
  const q = $('#colSearch').value.trim().toLowerCase();
  const groups = {};
  COLS.forEach((c) => {
    if (q && !(c.label + ' ' + (c.title || '')).toLowerCase().includes(q)) return;
    (groups[c.group] ||= []).push(c);
  });
  $('#colAvail').innerHTML = Object.entries(groups).map(([g, list]) => `<h5>${esc(g)}</h5>` + list.map((c) => {
    const on = state.cols.includes(c.key);
    return `<label class="colopt ${on ? 'on' : ''}" title="${esc(c.title || c.label)}"><input type="checkbox" data-toggle="${c.key}" ${on ? 'checked' : ''}> ${esc(c.label)}</label>`;
  }).join('')).join('') || '<p class="muted">Aucune colonne ne correspond.</p>';
}
function bindColumns() {
  $('#openColumns').onclick = openColumns;
  $$('#colModal [data-close]').forEach((b) => (b.onclick = () => ($('#colModal').hidden = true)));
  $('#colModal').addEventListener('click', (e) => {
    if (e.target.id === 'colModal') { $('#colModal').hidden = true; return; }
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.up) moveCol(t.dataset.up, state.cols.indexOf(t.dataset.up) - 1);
    else if (t.dataset.down) moveCol(t.dataset.down, state.cols.indexOf(t.dataset.down) + 1);
    else if (t.dataset.del) removeCol(t.dataset.del);
  });
  $('#colAvail').addEventListener('change', (e) => {
    const k = e.target.dataset.toggle;
    if (k) e.target.checked ? addCol(k) : removeCol(k);
  });
  $('#colSearch').oninput = renderColumnsModal;
  $('#colReset').onclick = () => setCols([...DEFAULT_VISIBLE]);

  // Glisser-déposer dans la liste de la fenêtre « Colonnes »
  let dragKey = null;
  const shown = $('#colShown');
  shown.addEventListener('dragstart', (e) => { const li = e.target.closest('li[data-k]'); if (li) { dragKey = li.dataset.k; li.classList.add('dragging'); } });
  shown.addEventListener('dragend', () => { dragKey = null; renderColumnsModal(); });
  shown.addEventListener('dragover', (e) => { if (dragKey) e.preventDefault(); });
  shown.addEventListener('drop', (e) => {
    e.preventDefault();
    const li = e.target.closest('li[data-k]');
    if (dragKey && li && li.dataset.k !== dragKey) moveCol(dragKey, state.cols.indexOf(li.dataset.k));
  });
  new MutationObserver(() => $$('#colShown li[data-k]').forEach((li) => (li.draggable = true))).observe(shown, { childList: true });

  // Glisser-déposer des en-têtes du tableau
  const head = $('#results thead');
  let dragTh = null;
  head.addEventListener('dragstart', (e) => { const th = e.target.closest('th[data-key]'); if (th) { dragTh = th.dataset.key; e.dataTransfer.effectAllowed = 'move'; } });
  head.addEventListener('dragover', (e) => { if (dragTh && e.target.closest('th[data-key]')) e.preventDefault(); });
  head.addEventListener('drop', (e) => {
    e.preventDefault();
    const th = e.target.closest('th[data-key]');
    if (dragTh && th && th.dataset.key !== dragTh) moveCol(dragTh, state.cols.indexOf(th.dataset.key));
    dragTh = null;
  });
  head.addEventListener('dragend', () => { dragTh = null; });
}

/* ---------------------------------------------------- fiche détaillée --- */
function timeAgo(t) {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return `il y a ${Math.max(1, m)} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `il y a ${d} j`;
  return new Date(t).toLocaleDateString('fr-FR');
}

function kv(label, html) { return `<div class="kv"><span>${esc(label)}</span><b>${html}</b></div>`; }

function openDetail(sym, focusNews) {
  const r = rows.find((x) => x.s === sym) || rawRows.find((x) => x.s === sym);
  if (!r) return;
  const d = $('#detail');
  const f = (k) => { const c = COL_BY_KEY[k]; const v = rawValue(r, k); return `<span class="${cellClass(c, v)}">${fmt(v, c.unit, r)}</span>`; };
  const logo = r.logoid ? `<img src="https://s3-symbol-logo.tradingview.com/${esc(r.logoid)}.svg" alt="" onerror="this.remove()">` : '';
  const country = COUNTRY_FR[r.country];

  // Analystes
  const tot = num(r.recommendation_total) || 0;
  const parts = [['Achat fort', r.recommendation_buy, 140], ['Achat', r.recommendation_over, 100], ['Neutre', r.recommendation_hold, 50],
    ['Vente', r.recommendation_under, 20], ['Vente forte', r.recommendation_sell, 0]];
  const bar = tot ? `<div class="anbar">${parts.map(([l, n, h]) => n ? `<span style="flex:${n};--h:${h}" title="${l} : ${n}">${n}</span>` : '').join('')}</div>
    <div class="anlegend">${parts.map(([l, n, h]) => `<span><i style="--h:${h}"></i>${l} ${n || 0}</span>`).join('')}</div>` : '<p class="muted">Aucune couverture d\'analystes.</p>';
  const tgt = num(r.price_target_average);
  const targets = tgt ? `<div class="kvgrid">
      ${kv('Objectif bas', fmt(r.price_target_low, 'px', r))}${kv('Objectif moyen', fmt(tgt, 'px', r))}${kv('Objectif haut', fmt(r.price_target_high, 'px', r))}
      ${kv('Potentiel', f('upside'))}</div>` : '';

  d.innerHTML = `
    <div class="dhead">
      <div class="nm">${logo}<div><h3>${esc(r.description || r.name)}</h3><small>${esc(r.s)} · ${country ? country[1] + ' ' + esc(country[0]) : esc(r.country || '')} · ${esc(SECTOR_FR[r.sector] || r.sector || '')}</small></div></div>
      <button class="ghost" data-dclose>✕</button>
    </div>
    <div class="dprice"><b>${fmt(r.close, 'px', r)}</b> <span class="${cellClass(COL_BY_KEY.change, r.change)}">${fmt(r.change, '%')}</span>
      <span class="muted">· Cap. ${fmtMoney(r.market_cap_basic)}</span></div>
    <div class="scores">${['score', 'qscore', 'vscore', 'rs'].map((k) => `<div><small>${esc(COL_BY_KEY[k].label)}</small>${k === 'rs' ? (r.__rs == null ? '—' : `<span class="pill" style="--h:${Math.round(r.__rs * 1.2)}">${r.__rs}</span>`) : (r['__' + k] == null ? '—' : `<span class="pill" style="--h:${Math.round(r['__' + k] * 1.2)}">${r['__' + k]}</span>`)}</div>`).join('')}</div>

    <h4>👔 Analystes ${tot ? `<span class="muted">(${tot})</span> ${fmt(r.recommendation_mark, 'an')}` : ''}</h4>
    ${bar}${targets}

    <h4>📊 Volume</h4>
    <div class="kvgrid">${['vol', 'avgvol10', 'avgvol', 'avgvol90', 'relvol', 'volsust10', 'volsust30', 'liq'].map((k) => kv(COL_BY_KEY[k].label, f(k))).join('')}</div>

    <h4>📈 Force relative & tendance</h4>
    <div class="kvgrid">${['rs', 'rsi', 'hi52', 'sma200', 'perfW', 'perf1M', 'perf3M', 'perf6M', 'perfY', 'perf5Y'].map((k) => kv(COL_BY_KEY[k].label, k === 'rs' ? (r.__rs ?? '—') : f(k))).join('')}</div>

    <h4>🏆 Qualité & valorisation</h4>
    <div class="kvgrid">${['roic', 'roe', 'gm', 'om', 'fcfm', 'de', 'pio', 'revg', 'epsg', 'pe', 'evebitda', 'pfcf', 'dy', 'payout'].map((k) => kv(COL_BY_KEY[k].label, f(k))).join('')}</div>

    <h4 id="dnews">📰 Actualités</h4>
    <div id="newsList"><p class="muted"><span class="spin"></span> Chargement des actualités…</p></div>

    <div class="dactions">
      <a class="primary" target="_blank" rel="noopener" href="https://www.tradingview.com/symbols/${encodeURIComponent(r.s.replace(':', '-'))}/">📊 Graphique</a>
      <a class="ghost" target="_blank" rel="noopener" href="https://www.tradingview.com/symbols/${encodeURIComponent(r.s.replace(':', '-'))}/forecast/">👔 Prévisions analystes</a>
    </div>`;
  d.hidden = false;
  document.body.classList.add('detail-open');
  d.scrollTop = 0;
  $('[data-dclose]', d).onclick = closeDetail;
  loadNews(r).then(() => { if (focusNews) $('#dnews').scrollIntoView({ block: 'start' }); });
  if (focusNews) $('#dnews').scrollIntoView({ block: 'start' });
}
function closeDetail() { $('#detail').hidden = true; document.body.classList.remove('detail-open'); }

async function loadNews(r) {
  const box = $('#newsList');
  try {
    const url = `api/news?symbol=${encodeURIComponent(r.s)}&name=${encodeURIComponent(r.description || r.name || '')}&lang=fr`;
    const res = await fetch(url, { headers: authHeaders() });
    if (res.status === 401) { showLogin(); throw new Error('code d\'accès requis'); }
    const j = await res.json();
    if (!$('#detail') || $('#newsList') !== box) return;
    if (!res.ok || !j.items) throw new Error(j.error || 'HTTP ' + res.status);
    box.innerHTML = j.items.length ? `<ul class="news">${j.items.map((n) => `<li>
        <a href="${esc(n.url || '#')}" target="_blank" rel="noopener">${esc(n.title)}</a>
        <small>${esc(n.source || '')}${n.source && n.time ? ' · ' : ''}${esc(timeAgo(n.time))}</small></li>`).join('')}</ul>
        <p class="muted small">Source : ${esc(j.provider || '—')}</p>`
      : '<p class="muted">Aucune actualité récente trouvée.</p>';
  } catch (e) {
    box.innerHTML = `<p class="muted">Actualités indisponibles (${esc(e.message)}).</p>`;
  }
}

/* ---------------------------------------------- feuilles du bas (téléphone) --- */
function openSheet(title, html, bind) {
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = html;
  $('#sheet').hidden = false;
  document.body.classList.add('sheet-open');
  if (bind) bind($('#sheetBody'));
}
function closeSheet() { $('#sheet').hidden = true; document.body.classList.remove('sheet-open'); }

function sortSheet() {
  const keys = [...new Set(['score', 'qscore', 'vscore', 'rs', 'mcap', 'change', ...state.cols.filter((k) => k !== 'news'), 'name'])]
    .filter((k) => COL_BY_KEY[k]);
  const html = `<p class="muted small">Touchez un critère pour trier ; touchez-le à nouveau pour inverser l'ordre.</p>
    <div class="sheet-list">${keys.map((k) => {
      const c = COL_BY_KEY[k], on = sort.key === k;
      return `<button class="sl-item ${on ? 'on' : ''}" data-sort="${k}"><span>${esc(c.label)}</span><span class="dir">${on ? (sort.dir === 'asc' ? '▲ croissant' : '▼ décroissant') : ''}</span></button>`;
    }).join('')}</div>`;
  openSheet('↕️ Trier par', html, (b) => b.addEventListener('click', (e) => {
    const t = e.target.closest('[data-sort]');
    if (!t) return;
    onHeaderClick(t.dataset.sort);
    closeSheet();
    window.scrollTo({ top: 0 });
    $('.main').scrollTo?.({ top: 0 });
  }));
}

function presetSheet() {
  const custom = Object.keys(customPresets());
  const item = (k, name) => `<button class="sl-item ${state.preset === k ? 'on' : ''}" data-preset="${esc(k)}"><span>${esc(name)}</span><span class="dir">${state.preset === k ? '✓' : ''}</span></button>`;
  const html = `<div class="sheet-list">${Object.entries(PRESETS).map(([k, p]) => item(k, p.name)).join('')}</div>
    ${custom.length ? `<h4>Mes préréglages</h4><div class="sheet-list">${custom.map((n) => item('custom:' + n, '📁 ' + n)).join('')}</div>` : ''}
    <button class="ghost full" id="shSave">💾 Enregistrer mes réglages actuels…</button>
    ${String(state.preset).startsWith('custom:') ? '<button class="ghost full danger" id="shDel">🗑 Supprimer ce préréglage</button>' : ''}`;
  openSheet('⭐ Préréglages', html, (b) => {
    b.addEventListener('click', (e) => {
      const t = e.target.closest('[data-preset]');
      if (t) { applyPreset(t.dataset.preset); closeSheet(); }
    });
    $('#shSave', b).onclick = () => { closeSheet(); $('#savePreset').click(); };
    const d = $('#shDel', b);
    if (d) d.onclick = () => { closeSheet(); $('#deletePreset').click(); };
  });
}

function moreSheet() {
  const html = `<div class="sheet-list">
      <label class="sl-item"><span>⚡ Mise à jour en direct</span><input type="checkbox" id="shLive" ${state.live ? 'checked' : ''}></label>
      <button class="sl-item" id="shRefresh"><span>🔄 Actualiser maintenant</span></button>
      <button class="sl-item" id="shCols"><span>🧩 Indicateurs affichés sur les cartes</span><span class="dir">${cardMetrics().length}/6</span></button>
      <button class="sl-item" id="shCsv"><span>⬇ Exporter en CSV (Excel)</span></button>
      <button class="sl-item" id="shLogout"><span>🔒 Oublier le code d'accès</span></button>
    </div>
    <p class="muted small">${$('.foot').innerHTML}</p>`;
  openSheet('☰ Plus', html, (b) => {
    $('#shLive', b).onchange = (e) => { $('#live').checked = e.target.checked; $('#live').dispatchEvent(new Event('change')); };
    $('#shRefresh', b).onclick = () => { closeSheet(); run(); };
    $('#shCols', b).onclick = () => { closeSheet(); openColumns(); };
    $('#shCsv', b).onclick = () => { closeSheet(); exportCsv(); };
    $('#shLogout', b).onclick = () => { closeSheet(); $('#logout').click(); };
  });
}

function bindMobile() {
  $('#tabbar').addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    if (!t) return;
    closeSheet();
    const tab = t.dataset.tab;
    if (tab === 'filters') document.body.classList.add('filters-open');
    else if (tab === 'sort') sortSheet();
    else if (tab === 'presets') presetSheet();
    else if (tab === 'more') moreSheet();
  });
  $('#sortChip').onclick = sortSheet;
  $('#sheetClose').onclick = closeSheet;
  $('#sheetBackdrop').onclick = closeSheet;
  $('#cards').addEventListener('click', (e) => {
    const nb = e.target.closest('[data-news]');
    if (nb) { openDetail(nb.dataset.news, true); return; }
    const card = e.target.closest('.card[data-s]');
    if (card) openDetail(card.dataset.s, false);
  });
  MOBILE_MQ.addEventListener('change', () => render());
  // Sur téléphone, on replie Marchés au départ pour aller droit aux critères
  if (isMobile()) $$('[data-panel]').forEach((p, i) => p.classList.toggle('open', p.querySelector('#criteria') != null));
}

/* ------------------------------------------------------------ code d'accès --- */
function showLogin() {
  const m = $('#login');
  if (!m.hidden) return;
  m.hidden = false;
  $('#loginErr').textContent = '';
  setTimeout(() => $('#loginCode').focus(), 50);
}
async function submitLogin(e) {
  e.preventDefault();
  const code = $('#loginCode').value.trim();
  if (!code) return;
  const btn = $('#loginBtn');
  btn.disabled = true;
  $('#loginErr').textContent = '';
  try {
    const r = await fetch('api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      localStorage.setItem(LS_CODE, code);
      $('#login').hidden = true;
      $('#loginCode').value = '';
      run();
    } else {
      $('#loginErr').textContent = j.error || 'Code incorrect';
    }
  } catch {
    $('#loginErr').textContent = 'Connexion impossible. Vérifiez Internet.';
  } finally {
    btn.disabled = false;
  }
}

/* ------------------------------------------------------------ export --- */
function exportCsv() {
  const cols = visibleCols().filter((c) => c.key !== 'news');
  const head = ['Symbole', ...cols.map((c) => c.label)];
  const lines = [head];
  rows.forEach((r) => {
    lines.push([r.s, ...cols.map((c) => {
      if (c.key === 'name') return r.description || r.name;
      if (c.key === 'country') return COUNTRY_FR[r.country]?.[0] || r.country;
      if (c.key === 'sector') return SECTOR_FR[r.sector] || r.sector;
      if (c.key === 'industry') return r.industry;
      if (c.unit === 'an') { const l = analystLabel(r.recommendation_mark); return l ? l[0] : ''; }
      const v = rawValue(r, c.key);
      return typeof v === 'number' ? String(+v.toFixed(4)).replace('.', ',') : v;
    })]);
  });
  const csv = '﻿' + lines.map((l) => l.map((x) => {
    const s = x == null ? '' : String(x);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `screener-mondial-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ------------------------------------------------------------ démarrage --- */
function init() {
  buildMarkets(); buildCaps(); buildSectors(); buildCriteria(); buildOptions(); bindPresets(); bindColumns(); bindMobile();

  const saved = localStorage.getItem(LS_STATE);
  if (saved) {
    try { loadSnapshot(JSON.parse(saved)); } catch { /* réglages illisibles : défaut */ }
    syncAll();
  } else {
    const p = PRESETS.qualite;
    state.crit = critDefaults();
    for (const [id, [min, max]] of Object.entries(p.c)) state.crit[id] = { on: true, min, max };
    state.caps = new Set(p.caps);
    syncAll();
    saveState();
  }

  $$('[data-panel] .panel-title').forEach((h) => (h.onclick = () => h.parentElement.classList.toggle('open')));
  $('#run').onclick = () => { document.body.classList.remove('filters-open'); run(); };
  $('#toggleFilters').onclick = () => document.body.classList.add('filters-open');
  $('#closeFilters').onclick = () => { document.body.classList.remove('filters-open'); if (!state.live) run(); };
  $('#live').onchange = (e) => { state.live = e.target.checked; saveState(); if (state.live) run(); };
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  $('#results thead').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { e.stopPropagation(); removeCol(rm.dataset.rm); return; }
    const th = e.target.closest('th[data-key]');
    if (th) onHeaderClick(th.dataset.key);
  });
  $('#results tbody').addEventListener('click', (e) => {
    const nb = e.target.closest('[data-news]');
    if (nb) { openDetail(nb.dataset.news, true); return; }
    const tr = e.target.closest('tr[data-s]');
    if (tr) openDetail(tr.dataset.s, false);
  });
  $('#detailBackdrop').onclick = closeDetail;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeDetail(); closeSheet(); $('#colModal').hidden = true; }
  });
  $('#filterText').oninput = render;
  $('#exportCsv').onclick = exportCsv;
  $('#loginForm').onsubmit = submitLogin;
  $('#logout').onclick = () => {
    if (!confirm('Oublier le code d\'accès sur cet appareil ?')) return;
    localStorage.removeItem(LS_CODE);
    rawRows = []; rows = []; render(); closeDetail();
    showLogin();
  };
  render();
  run();
}
init();
