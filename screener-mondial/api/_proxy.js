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
