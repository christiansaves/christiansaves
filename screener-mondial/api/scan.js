/* Fonction serveur Vercel : POST /api/scan */
'use strict';
const { relayScan, MAX_BODY, checkAccess, DENIED } = require('./_proxy');

function readRaw(req) {
  if (typeof req.body === 'string') return Promise.resolve(req.body);
  if (req.body && typeof req.body === 'object') return Promise.resolve(JSON.stringify(req.body));
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > MAX_BODY) req.destroy(); });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

module.exports = async (req, res) => {
  if (!checkAccess(req)) {
    res.statusCode = DENIED.status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(DENIED.body);
  }
  // GET /api/scan?q=<requête JSON encodée> : même relais, pratique pour un diagnostic depuis un navigateur.
  if (req.method === 'GET' && req.url.includes('q=')) {
    const q = new URL(req.url, 'http://x').searchParams.get('q') || '';
    const { status, body } = await relayScan(q);
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(body);
  }
  if (req.method !== 'POST') {
    res.statusCode = 405;
    return res.end('Méthode non autorisée');
  }
  const { status, body } = await relayScan(await readRaw(req));
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
};
