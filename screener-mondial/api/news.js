/* Fonction serveur Vercel : GET /api/news?symbol=NASDAQ:AAPL&name=Apple */
'use strict';
const { relayNews } = require('./_proxy');

module.exports = async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const { status, body } = await relayNews(u.searchParams.get('symbol'), u.searchParams.get('name'), u.searchParams.get('lang'));
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', status === 200 ? 'public, max-age=300' : 'no-store');
  res.end(body);
};
