/* Screener Mondial — logique de l'interface */
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const LS_STATE = 'screener.state.v1';
const LS_PRESETS = 'screener.customPresets.v1';
const LS_UNAVAILABLE = 'screener.unavailableFields.v1';
const DIRECT_URL = 'https://scanner.tradingview.com/global/scan';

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
  visible: new Set(DEFAULT_VISIBLE),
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

function critDefaults() {
  const o = {};
  for (const c of CRITERIA) o[c.id] = { on: false, min: null, max: null };
  return o;
}
state.crit = critDefaults();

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
function fmt(v, unit) {
  if (v == null || (typeof v === 'number' && !isFinite(v))) return '—';
  if (typeof v !== 'number') return esc(String(v));
  switch (unit) {
    case '%': return NF1.format(v) + ' %';
    case 'x': return NF2.format(v);
    case '$': return fmtMoney(v);
    case 'px': return v >= 1000 ? NF0.format(v) : NF2.format(v);
    default: return Math.abs(v) < 10 && v % 1 !== 0 ? NF2.format(v) : NF1.format(v);
  }
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------------------------------------------------- colonnes --- */
function allColumns() {
  const crit = CRITERIA.map((c) => ({ key: c.id, label: c.label, title: c.tip || c.label, field: c.field, unit: c.unit, better: c.better }));
  return [...BASE_COLUMNS, ...crit];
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
    saveState();
  });
  $('#mkAll').onclick = () => { ALL_MARKETS.forEach((m) => state.markets.add(m[0])); syncMarkets(); saveState(); };
  $('#mkNone').onclick = () => { state.markets.clear(); syncMarkets(); saveState(); };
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
    markCustom(); saveState();
  });
  $('#capMin').oninput = (e) => { state.capMin = e.target.value; saveState(); };
  $('#capMax').oninput = (e) => { state.capMax = e.target.value; saveState(); };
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
    markCustom(); syncSectors(); saveState();
  });
  $('#secAll').onclick = () => { SECTORS.forEach((s) => state.sectors.add(s[0])); syncSectors(); saveState(); };
  $('#secNone').onclick = () => { state.sectors.clear(); syncSectors(); saveState(); };
  $('#secNoFin').onclick = () => { SECTORS.forEach((s) => state.sectors.add(s[0])); state.sectors.delete('Finance'); syncSectors(); saveState(); };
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
    <div class="crit-group"><h3>${esc(g)}</h3>
    ${list.map((c) => {
      const u = c.unit === '$' ? 'M' : c.unit === 'x' ? '×' : c.unit;
      return `<div class="crit" data-id="${c.id}">
        <label class="crit-name" title="${esc(c.tip || c.label)}"><input type="checkbox" data-k="on"> ${esc(c.label)}${c.tip ? ' <span class="info">ⓘ</span>' : ''}</label>
        <div class="crit-inputs">
          <input type="number" step="${c.step || 'any'}" data-k="min" placeholder="min">
          <span class="dash">→</span>
          <input type="number" step="${c.step || 'any'}" data-k="max" placeholder="max">
          <span class="unit">${esc(u)}</span>
        </div>
        <div class="crit-na" hidden>Non disponible dans la source de données</div>
      </div>`;
    }).join('')}</div>`).join('');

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
    saveState();
  });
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
}

function buildColumns() {
  $('#columns').innerHTML = COLS.map((c) =>
    `<label><input type="checkbox" value="${c.key}"> ${esc(c.label)}</label>`).join('');
  $('#columns').addEventListener('change', (e) => {
    e.target.checked ? state.visible.add(e.target.value) : state.visible.delete(e.target.value);
    saveState(); render();
  });
}
function syncColumns() {
  $$('#columns input').forEach((i) => (i.checked = state.visible.has(i.value)));
}

function buildOptions() {
  const w = $('#wQuality');
  const upd = () => { $('#wLabel').textContent = `Qualité ${state.wQuality} % · Valorisation ${100 - state.wQuality} %`; };
  w.oninput = () => { state.wQuality = +w.value; upd(); computeScores(); render(); saveState(); };
  $('#currency').onchange = (e) => { state.currency = e.target.value; saveState(); };
  $('#limit').onchange = (e) => { state.limit = +e.target.value; saveState(); };
  $('#primaryOnly').onchange = (e) => { state.primaryOnly = e.target.checked; saveState(); };
  $('#includeDR').onchange = (e) => { state.includeDR = e.target.checked; saveState(); };
  $('#includePref').onchange = (e) => { state.includePref = e.target.checked; saveState(); };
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

function syncAll() { syncMarkets(); syncCaps(); syncSectors(); syncCriteria(); syncColumns(); syncOptions(); syncPresetSelect(); }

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
  saveState();
}

function snapshot() {
  return {
    markets: [...state.markets], caps: [...state.caps], capMin: state.capMin, capMax: state.capMax,
    sectors: [...state.sectors], crit: state.crit, visible: [...state.visible], wQuality: state.wQuality,
    currency: state.currency, limit: state.limit, primaryOnly: state.primaryOnly,
    includeDR: state.includeDR, includePref: state.includePref, preset: state.preset,
  };
}
function loadSnapshot(s) {
  if (!s) return;
  if (s.markets) state.markets = new Set(s.markets.filter((m) => MARKET_INFO[m]));
  if (s.caps) state.caps = new Set(s.caps);
  if (s.sectors) state.sectors = new Set(s.sectors);
  if (s.visible) state.visible = new Set(s.visible.filter((k) => COL_BY_KEY[k]));
  state.crit = Object.assign(critDefaults(), s.crit || {});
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
  const columns = [...new Set([...BASE_FIELDS, ...CRITERIA.map((c) => c.field)])].filter((f) => !unavailable.has(f));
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
    if (!st.on || unavailable.has(c.field)) continue;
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
  const opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body };
  if (!useDirect) {
    try {
      const r = await fetch('api/scan', opts);
      if (r.status !== 404 && r.status !== 405) return await parseResp(r);
    } catch (e) { /* page ouverte sans le serveur local : on tente en direct */ }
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

async function run(serverSort) {
  if (busy) return;
  if (!state.markets.size) return setStatus('⚠️ Sélectionnez au moins un marché.', 'warn');
  if (!state.sectors.size) return setStatus('⚠️ Sélectionnez au moins un secteur.', 'warn');
  busy = true;
  $('#run').disabled = true;
  $('#run').textContent = '⏳ Recherche…';
  setStatus(`Interrogation de ${state.markets.size} marché(s)…`, 'busy');
  try {
    const sf = serverSort ? COL_BY_KEY[serverSort.key]?.field : null;
    const { j, dropped } = await scan(sf, serverSort?.dir);
    lastFetchSort = sf ? serverSort : null;
    const cols = buildPayload().columns;
    totalCount = j.totalCount || 0;
    truncated = totalCount > (j.data || []).length;
    rows = (j.data || []).map((it) => {
      const r = { s: it.s };
      cols.forEach((f, i) => (r[f] = it.d[i]));
      return r;
    });
    rows = postFilter(rows);
    computeScores();
    if (!serverSort) sort = { key: 'score', dir: 'desc' };
    sortRows();
    render();
    syncCriteria();
    showNotes(dropped);
    const nm = state.markets.size === ALL_MARKETS.length ? 'tous les marchés mondiaux' : `${state.markets.size} marché(s)`;
    let msg = `<b>${NF0.format(totalCount)}</b> action(s) répondent aux critères sur ${nm}.`;
    if (truncated) {
      msg += ` <span class="warn">Seules les ${NF0.format((j.data || []).length)} premières ont été chargées (${lastFetchSort ? 'selon ' + esc(COL_BY_KEY[lastFetchSort.key].label) : 'plus grosses capitalisations'}). Augmentez « Nombre max. de résultats » ou resserrez les critères.</span>`;
    }
    setStatus(msg);
    $('#exportCsv').disabled = !rows.length;
  } catch (e) {
    console.error(e);
    setStatus(`❌ Erreur : ${esc(e.message)}. Vérifiez que le serveur local est lancé (start) et que vous êtes connecté à Internet.`, 'err');
  } finally {
    busy = false;
    $('#run').disabled = false;
    $('#run').textContent = '🔍 Lancer la recherche';
  }
}

/* Filtres appliqués côté navigateur (tranches de capitalisation non contiguës, actions de préférence). */
function postFilter(list) {
  const cr = capRange();
  return list.filter((r) => {
    if (!state.includePref && r.subtype === 'preferred') return false;
    if (cr.buckets) {
      const v = r.market_cap_basic;
      if (v == null) return false;
      if (!cr.buckets.some((b) => v >= b.min && (b.max == null || v < b.max))) return false;
    }
    return true;
  });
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
    const valuation = c.group === 'Valorisation';
    parts.push({ w, map: percentiles(c.field, c.better, valuation) });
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

/* ------------------------------------------------------------ tri & rendu --- */
function valueOf(r, key) {
  const c = COL_BY_KEY[key];
  if (c.client) return r['__' + key];
  if (key === 'name') return (r.description || r.name || '').toLowerCase();
  if (key === 'country') return (COUNTRY_FR[r.country]?.[0] || r.country || '').toLowerCase();
  if (key === 'sector') return (SECTOR_FR[r.sector] || r.sector || '').toLowerCase();
  return r[c.field];
}
function sortRows() {
  const { key, dir } = sort;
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
  const textCol = ['name', 'country', 'sector', 'industry'].includes(key);
  const dir = sort.key === key ? (sort.dir === 'asc' ? 'desc' : 'asc') : textCol ? 'asc' : 'desc';
  sort = { key, dir };
  // Si la liste est tronquée, on redemande à la source les meilleurs titres selon ce critère.
  if (truncated && c.field && !textCol) {
    run({ key, dir });
    return;
  }
  sortRows();
  render();
}

function scoreCell(v) {
  if (v == null) return '<td class="num">—</td>';
  const hue = Math.round((v / 100) * 120);
  return `<td class="num"><span class="pill" style="--h:${hue}">${v}</span></td>`;
}

function cellClass(c, v) {
  if (typeof v !== 'number') return '';
  if (['change', 'revg', 'epsg', 'perfY', 'perf5Y', 'rating'].includes(c.key)) return v > 0 ? 'pos' : v < 0 ? 'neg' : '';
  const st = state.crit[c.key];
  if (st && st.on) {
    const ok = (st.min == null || v >= st.min) && (st.max == null || v <= st.max);
    return ok ? 'ok' : '';
  }
  return '';
}

function render() {
  const cols = COLS.filter((c) => state.visible.has(c.key) && !(c.field && unavailable.has(c.field)));
  const thead = $('#results thead tr');
  thead.innerHTML = '<th class="rank">#</th>' + cols.map((c) => {
    const s = sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
    return `<th data-key="${c.key}" title="${esc((c.title || c.label) + ' — cliquer pour trier')}" class="${sort.key === c.key ? 'sorted' : ''}">${esc(c.label)}<span class="arrow">${s}</span></th>`;
  }).join('');

  const q = $('#filterText').value.trim().toLowerCase();
  const list = q ? rows.filter((r) => [r.name, r.description, r.country, COUNTRY_FR[r.country]?.[0], r.sector, SECTOR_FR[r.sector], r.industry, r.s]
    .some((x) => x && String(x).toLowerCase().includes(q))) : rows;

  const html = [];
  list.forEach((r, i) => {
    let tr = `<tr data-s="${esc(r.s)}"><td class="rank">${i + 1}</td>`;
    for (const c of cols) {
      if (c.client) { tr += scoreCell(r['__' + c.key]); continue; }
      const v = r[c.field];
      switch (c.key) {
        case 'name': {
          const logo = r.logoid ? `<img loading="lazy" src="https://s3-symbol-logo.tradingview.com/${esc(r.logoid)}.svg" alt="" onerror="this.remove()">` : '';
          tr += `<td class="name"><div class="nm">${logo}<div><b>${esc(r.description || r.name)}</b><small>${esc(r.s)}</small></div></div></td>`;
          break;
        }
        case 'country': {
          const fr = COUNTRY_FR[r.country];
          tr += `<td>${fr ? fr[1] + ' ' + esc(fr[0]) : esc(r.country || '—')}</td>`;
          break;
        }
        case 'sector': tr += `<td>${esc(SECTOR_FR[r.sector] || r.sector || '—')}</td>`; break;
        case 'industry': tr += `<td>${esc(r.industry || '—')}</td>`; break;
        default: tr += `<td class="num ${cellClass(c, v)}">${fmt(v, c.unit)}</td>`;
      }
    }
    html.push(tr + '</tr>');
  });
  $('#results tbody').innerHTML = html.join('') ||
    `<tr><td colspan="${cols.length + 1}" class="empty">${rows.length ? 'Aucun résultat pour ce filtre texte.' : 'Aucun résultat pour le moment.'}</td></tr>`;
}

function showNotes(dropped) {
  const na = CRITERIA.filter((c) => unavailable.has(c.field));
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

/* ------------------------------------------------------------ export --- */
function exportCsv() {
  const cols = COLS.filter((c) => state.visible.has(c.key) && !(c.field && unavailable.has(c.field)));
  const head = ['Symbole', ...cols.map((c) => c.label)];
  const lines = [head];
  rows.forEach((r) => {
    lines.push([r.s, ...cols.map((c) => {
      if (c.client) return r['__' + c.key];
      if (c.key === 'name') return r.description || r.name;
      if (c.key === 'country') return COUNTRY_FR[r.country]?.[0] || r.country;
      if (c.key === 'sector') return SECTOR_FR[r.sector] || r.sector;
      const v = r[c.field];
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
  buildMarkets(); buildCaps(); buildSectors(); buildCriteria(); buildColumns(); buildOptions(); bindPresets();

  const saved = localStorage.getItem(LS_STATE);
  if (saved) {
    try { loadSnapshot(JSON.parse(saved)); } catch { applyPreset('qualite'); }
    syncAll();
  } else {
    applyPreset('qualite');
  }

  $$('[data-panel] .panel-title').forEach((h) => (h.onclick = () => h.parentElement.classList.toggle('open')));
  $('#run').onclick = () => { document.body.classList.remove('filters-open'); run(); };
  $('#toggleFilters').onclick = () => document.body.classList.add('filters-open');
  $('#closeFilters').onclick = () => { document.body.classList.remove('filters-open'); run(); };
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  $('#results thead').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-key]');
    if (th && !busy) onHeaderClick(th.dataset.key);
  });
  $('#results tbody').addEventListener('click', (e) => {
    const tr = e.target.closest('tr[data-s]');
    if (tr) window.open(`https://www.tradingview.com/symbols/${encodeURIComponent(tr.dataset.s.replace(':', '-'))}/`, '_blank', 'noopener');
  });
  $('#filterText').oninput = render;
  $('#exportCsv').onclick = exportCsv;
  render();
  run();
}
init();
