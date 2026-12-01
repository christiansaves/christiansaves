/* Relais vers la base mondiale du screener TradingView (partagé : serveur local + hébergement Vercel). */
'use strict';

const UPSTREAM = 'https://scanner.tradingview.com/global/scan';
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_BODY = 256 * 1024;
const cache = new Map();

/** @param {string} raw corps JSON reçu du navigateur  @returns {Promise<{status:number, body:string}>} */
async function relayScan(raw) {
  let payload;
  try {
    if (raw.length > MAX_BODY) throw new Error();
    payload = JSON.parse(raw);
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) throw new Error();
  } catch {
    return { status: 400, body: JSON.stringify({ error: 'JSON invalide' }) };
  }
  const key = JSON.stringify(payload);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL_MS) return { status: 200, body: hit.body };

  try {
    const r = await fetch(UPSTREAM, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: 'https://www.tradingview.com',
        Referer: 'https://www.tradingview.com/',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      },
      body: key,
      signal: AbortSignal.timeout(25000),
    });
    const body = await r.text();
    if (r.ok) {
      cache.set(key, { t: Date.now(), body });
      if (cache.size > 200) cache.delete(cache.keys().next().value);
    }
    return { status: r.status, body };
  } catch (e) {
    return { status: 502, body: JSON.stringify({ error: 'Source de données injoignable : ' + e.message }) };
  }
}

module.exports = { relayScan, MAX_BODY };

/* ------------------------------------------------------------------ news --- */
const SYMBOL_RE = /^[A-Z0-9_.\-]{1,20}:[A-Z0-9_.\-!&]{1,30}$/i;
const newsCache = new Map();
const NEWS_TTL_MS = 10 * 60 * 1000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function decodeXml(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .trim();
}

async function tvHeadlines(symbol, lang) {
  const url = `https://news-headlines.tradingview.com/v2/headlines?client=web&lang=${lang}&symbol=${encodeURIComponent(symbol)}`;
  const r = await fetch(url, {
    headers: { Origin: 'https://www.tradingview.com', Referer: 'https://www.tradingview.com/', 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const items = Array.isArray(j) ? j : j.items || [];
  return items.slice(0, 15).map((it) => ({
    title: it.title,
    source: it.provider?.name || it.source || it.provider || '',
    time: it.published ? it.published * 1000 : null,
    url: it.link || (it.storyPath ? 'https://www.tradingview.com' + it.storyPath : null),
  })).filter((n) => n.title);
}

async function googleNews(query, lang) {
  const hl = lang === 'fr' ? 'hl=fr&gl=FR&ceid=FR:fr' : 'hl=en-US&gl=US&ceid=US:en';
  const r = await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${hl}`, {
    headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const xml = await r.text();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 15).map(([, it]) => {
    const get = (tag) => decodeXml((it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)) || [])[1]);
    const d = Date.parse(get('pubDate'));
    return { title: get('title'), source: get('source'), time: isFinite(d) ? d : null, url: get('link') };
  }).filter((n) => n.title);
}

/** Actualités d'une action : TradingView d'abord, Google Actualités en secours. */
async function relayNews(symbol, name, lang) {
  if (!SYMBOL_RE.test(symbol || '')) return { status: 400, body: JSON.stringify({ error: 'Symbole invalide' }) };
  lang = lang === 'en' ? 'en' : 'fr';
  name = String(name || '').slice(0, 80);
  const key = `${symbol}|${lang}`;
  const hit = newsCache.get(key);
  if (hit && Date.now() - hit.t < NEWS_TTL_MS) return { status: 200, body: hit.body };

  let items = [], provider = '';
  try { items = await tvHeadlines(symbol, lang); provider = 'TradingView'; } catch { /* secours ci-dessous */ }
  if (items.length < 3 && lang === 'fr') {
    try { const en = await tvHeadlines(symbol, 'en'); if (en.length > items.length) { items = en; provider = 'TradingView'; } } catch { /* ignore */ }
  }
  if (items.length < 3 && name) {
    try {
      const g = await googleNews(`"${name}" ${symbol.split(':')[1]}`, lang);
      if (g.length > items.length) { items = g; provider = 'Google Actualités'; }
    } catch { /* ignore */ }
  }
  items.sort((a, b) => (b.time || 0) - (a.time || 0));
  const body = JSON.stringify({ symbol, provider, items });
  newsCache.set(key, { t: Date.now(), body });
  if (newsCache.size > 300) newsCache.delete(newsCache.keys().next().value);
  return { status: 200, body };
}

module.exports.relayNews = relayNews;

/* ------------------------------------------------------------ code d'accès --- */
const crypto = require('crypto');
const failures = new Map(); // ip -> { n, t } (limite les essais)

/** Code exigé (variable d'environnement ACCESS_CODE). Vide = pas de protection (usage local). */
function accessRequired() { return !!process.env.ACCESS_CODE; }

function codeMatches(given) {
  const expected = process.env.ACCESS_CODE || '';
  if (!expected) return true;
  const a = crypto.createHash('sha256').update(String(given || '').trim()).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

/** Vérifie le code d'une requête (en-tête x-access-code, ou ?code= pour le diagnostic). */
function checkAccess(req) {
  if (!accessRequired()) return true;
  const header = req.headers['x-access-code'];
  const q = new URL(req.url, 'http://x').searchParams.get('code');
  return codeMatches(header || q);
}

/** Tentative de connexion : renvoie { status, body } ; ralentit et bloque après trop d'échecs. */
async function login(ip, code) {
  const now = Date.now();
  const f = failures.get(ip) || { n: 0, t: now };
  if (now - f.t > 15 * 60 * 1000) { f.n = 0; f.t = now; }
  if (f.n >= 10) return { status: 429, body: JSON.stringify({ error: 'Trop d\'essais. Réessayez dans 15 minutes.' }) };
  if (codeMatches(code)) { failures.delete(ip); return { status: 200, body: JSON.stringify({ ok: true }) }; }
  f.n++; failures.set(ip, f);
  await new Promise((r) => setTimeout(r, 800));
  return { status: 401, body: JSON.stringify({ error: 'Code incorrect' }) };
}

const DENIED = { status: 401, body: JSON.stringify({ error: 'Code d\'accès requis', auth: true }) };

Object.assign(module.exports, { accessRequired, checkAccess, login, DENIED });
