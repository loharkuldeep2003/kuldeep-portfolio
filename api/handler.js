'use strict';

const portfolioHandler = require('../server.js');

module.exports = function handler(req, res) {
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
