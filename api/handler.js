'use strict';

const portfolioHandler = require('../server.js');

module.exports = function handler(req, res) {
  // Vercel rewrites dynamic CMS URLs here; restore the original URL so the
  // existing router and query handling continue to work without a second API.
  const requestUrl = new URL(req.url || '/', 'http://localhost');
  const originalPath = requestUrl.searchParams.get('__path');
  if (originalPath) {
    requestUrl.searchParams.delete('__path');
    req.url = originalPath + (requestUrl.searchParams.size ? `?${requestUrl.searchParams}` : '');
  }
  return portfolioHandler(req, res);
};
