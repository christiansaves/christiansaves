#!/usr/bin/env node
/*
 * Screener Mondial — serveur local (aucune dépendance, Node.js >= 18)
 *
 *  - sert l'interface (dossier public/)
 *  - relaie les requêtes de screening vers la base mondiale TradingView
 *    (plus de 60 bourses, données fondamentales mises à jour en continu)
 *  - met les réponses en cache 5 minutes (voir api/_proxy.js)
 *
 * Lancement :  node server.js        puis ouvrir http://localhost:8787
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '127.0.0.1'; // HOST=0.0.0.0 pour y accéder depuis le téléphone (même Wi-Fi)
const PUBLIC_DIR = path.join(__dirname, 'public');
const { relayScan, relayNews, MAX_BODY, checkAccess, login, DENIED } = require('./api/_proxy');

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
  if (!checkAccess(req)) return send(res, DENIED.status, DENIED.body);
  let raw;
  try { raw = await readBody(req); } catch { return send(res, 413, JSON.stringify({ error: 'Requête trop volumineuse' })); }
  const { status, body } = await relayScan(raw);
  send(res, status, body);
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const rel = (urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath).replace(/^\/+/, '');
  const file = path.resolve(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'Interdit', 'text/plain');
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Introuvable', 'text/plain');
    send(res, 200, data, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/scan') return handleScan(req, res);
  if (req.method === 'POST' && req.url === '/api/login') {
    return readBody(req).then((raw) => {
      let code = '';
      try { code = JSON.parse(raw).code; } catch { /* vide */ }
      return login(req.socket.remoteAddress || 'local', code);
    }).then(({ status, body }) => send(res, status, body), () => send(res, 400, '{}'));
  }
  if (req.method === 'GET' && req.url.startsWith('/api/news')) {
    if (!checkAccess(req)) return send(res, DENIED.status, DENIED.body);
    const u = new URL(req.url, 'http://x');
    return relayNews(u.searchParams.get('symbol'), u.searchParams.get('name'), u.searchParams.get('lang'))
      .then(({ status, body }) => send(res, status, body));
  }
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
