'use strict';

const portfolioHandler = require('../server.js');

module.exports = function handler(req, res) {
  if (req.url && req.url.includes('debug')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      url: req.url,
      query: req.query,
      headers: req.headers
    }));
  }
  const reqUrl = req.url || '/';
  const parsed = new URL(reqUrl, 'http://localhost');
  const pathParam = (req.query && req.query.__path) || parsed.searchParams.get('__path');

  if (pathParam) {
    parsed.searchParams.delete('__path');
    const remaining = parsed.searchParams.size ? `?${parsed.searchParams}` : '';
    req.url = pathParam + remaining;
  }

  return portfolioHandler(req, res);
};
