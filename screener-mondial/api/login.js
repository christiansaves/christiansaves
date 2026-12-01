/* Fonction serveur Vercel : POST /api/login { code } */
'use strict';
const { login, MAX_BODY } = require('./_proxy');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.statusCode = 405; return res.end('{}'); }
  let code = '';
  try {
    const body = typeof req.body === 'object' && req.body ? req.body : JSON.parse(String(req.body || '{}').slice(0, MAX_BODY));
    code = body.code;
  } catch { /* code vide */ }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'inconnu';
  const { status, body } = await login(ip, code);
  res.statusCode = status;
  res.end(body);
};
