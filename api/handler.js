'use strict';

const portfolioHandler = require('../server.js');

module.exports = function handler(req, res) {
  const reqUrl = req.url || '/';
  const parsed = new URL(reqUrl, 'http://localhost');

  let target = (req.query && req.query.__path)
    || parsed.searchParams.get('__path')
    || req.headers['x-matched-path']
    || req.headers['x-now-route-matches'];

  if (target) {
    const targetParsed = new URL(target, 'http://localhost');
    for (const [k, v] of parsed.searchParams.entries()) {
      if (k !== '__path' && !targetParsed.searchParams.has(k)) {
        targetParsed.searchParams.set(k, v);
      }
    }
    req.url = targetParsed.pathname + (targetParsed.searchParams.size ? `?${targetParsed.searchParams}` : '');
  }

  return portfolioHandler(req, res);
};
