'use strict';

const portfolioHandler = require('../server.js');

module.exports = function handler(req, res) {
  const reqUrl = req.url || '/';
  const parsed = new URL(reqUrl, 'http://localhost');
  const pathParam = (req.query && req.query.__path) || parsed.searchParams.get('__path');
  const headerPath = req.headers['x-matched-path'] || req.headers['x-vercel-matched-path'] || req.headers['x-forwarded-uri'];

  let resolved = '';
  if (pathParam && !pathParam.includes(':')) {
    resolved = pathParam;
  } else if (headerPath && !headerPath.startsWith('/api/handler')) {
    resolved = headerPath;
  } else if (parsed.pathname && !parsed.pathname.startsWith('/api/handler')) {
    resolved = parsed.pathname;
  }

  if (resolved) {
    parsed.searchParams.delete('__path');
    const remaining = parsed.searchParams.size ? `?${parsed.searchParams}` : '';
    req.url = resolved + remaining;
  }
  console.log('[handler]', req.method, 'orig:', reqUrl, 'resolved to:', req.url);

  return portfolioHandler(req, res);
};
