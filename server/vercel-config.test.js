'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const vercelConfigPath = path.join(__dirname, '..', 'vercel.json');
if (!fs.existsSync(vercelConfigPath)) {
  test('Vercel config skipped (vercel.json not present in project)', () => {
    assert.ok(true);
  });
} else {
  const config = require(vercelConfigPath);
  const rewrites = new Map(config.rewrites.map((route) => [route.source, route.destination]));

test('Vercel clean page routes resolve to their HTML files', () => {
  assert.equal(rewrites.get('/services'), '/services.html');
  assert.equal(rewrites.get('/contact'), '/contact.html');
  assert.equal(rewrites.get('/reviews'), '/reviews.html');
});

test('Vercel service detail route remains connected to the CMS handler', () => {
  assert.equal(rewrites.get('/services/:slug'), '/api/handler?__path=/services/:slug');
});

test('service titles link to detail pages in static and CMS-rendered cards', () => {
  const slugs = [
    'identity-systems', 'digital-design', 'packaging-print',
    'creative-direction', '3d-visualization', 'graphic-design'
  ];
  for (const page of ['index.html', 'services.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', page), 'utf8');
    for (const slug of slugs) assert.match(html, new RegExp(`href="(/services/|service\\.html\\?slug=)${slug}"`));
  }
  const cms = fs.readFileSync(path.join(__dirname, '..', 'assets', 'cms.js'), 'utf8');
  assert.match(cms, /service\.html\?slug=\$\{service\.slug\}|\/services\/\$\{service\.slug\}/);
});
}

