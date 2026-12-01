#!/usr/bin/env node
/*
 * Screener Mondial — serveur local (aucune dépendance, Node.js >= 18)
 *
 *  - sert l'interface (dossier public/)
 *  - relaie les requêtes de screening vers la base mondiale TradingView
 *    (plus de 60 bourses, données fondamentales mises à jour en continu)
 *  - met les réponses en cache 5 minutes
 *
 * Lancement :  node server.js        puis ouvrir http://localhost:8787
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '127.0.0.1';
const UPSTREAM = 'https://scanner.tradingview.com/global/scan';
const PUBLIC_DIR = path.join(__dirname, 'public');
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_BODY = 256 * 1024;

const cache = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('Requête trop volumineuse'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleScan(req, res) {
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) throw new Error();
  } catch {
    return send(res, 400, JSON.stringify({ error: 'JSON invalide' }));
  }

  const key = JSON.stringify(payload);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL_MS) {
    return send(res, hit.status, hit.body);
  }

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
      signal: AbortSignal.timeout(30000),
    });
    const body = await r.text();
    if (r.ok) {
      cache.set(key, { t: Date.now(), status: r.status, body });
      if (cache.size > 200) cache.delete(cache.keys().next().value);
    }
    send(res, r.status, body);
  } catch (e) {
    send(res, 502, JSON.stringify({ error: 'Source de données injoignable : ' + e.message }));
  }
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const file = path.resolve(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'Interdit', 'text/plain');
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Introuvable', 'text/plain');
    send(res, 200, data, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/scan') return handleScan(req, res);
  if (req.method === 'GET') return serveStatic(req, res);
  send(res, 405, 'Méthode non autorisée', 'text/plain');
});

server.listen(PORT, HOST, () => {
  const url = `http://localhost:${PORT}`;
  console.log('\n  ✅ Screener Mondial démarré : ' + url);
  console.log('     (laissez cette fenêtre ouverte ; Ctrl+C pour arrêter)\n');
  if (!process.env.NO_OPEN) {
    const cmd =
      process.platform === 'win32' ? `start "" "${url}"` :
      process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
    exec(cmd, () => {});
  }
});
