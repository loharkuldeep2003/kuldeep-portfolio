'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dbModule = require('./db');
const auth = require('./auth');
const totp = require('./totp');
const mediaStorage = require('./storage');


const ROOT = dbModule.ROOT;
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const MAX_JSON = 1024 * 1024; // 1 MB for regular JSON
const MAX_UPLOAD_JSON = 8 * 1024 * 1024; // base64 payload for images
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const analyticsThrottle = new Map();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/* -------------------------------- helpers -------------------------------- */

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra || null;
  }
}

function sendJson(res, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new HttpError(413, 'Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJson(req, limit = MAX_JSON) {
  const raw = await readBody(req, limit);
  if (!raw) return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }
  return parsed;
}

function str(value, max = 500) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, max);
}

function strArray(value, maxItems = 30, maxLen = 300) {
  if (!Array.isArray(value)) return [];
  return value.map((v) => str(v, maxLen)).filter(Boolean).slice(0, maxItems);
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function uniqueSlug(db, collection, slug, ignoreId) {
  const base = slug || 'item';
  let candidate = base;
  let n = 2;
  while (db[collection].some((item) => item.slug === candidate && item.id !== ignoreId)) {
    candidate = `${base}-${n}`;
    n += 1;
  }
  return candidate;
}

function safeUrl(value, { allowMail = true } = {}) {
  const url = str(value, 500);
  if (!url) return '';
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  if (url.startsWith('#')) return url;
  if (/^https?:\/\//i.test(url)) return url;
  if (allowMail && /^mailto:[^\s]+$/i.test(url)) return url;
  return '';
}

function isVideoMediaUrl(value) {
  return /\.(mp4|webm|mov|ogg|m4v)($|\?)/i.test(String(value || ''));
}

function defaultVideoPlayback() {
  return {
    autoplay: true,
    loop: true,
    muted: true,
    controls: true,
    playsInline: true,
    objectFit: 'contain',
    aspectRatio: 'auto'
  };
}

function normalizePlayback(value) {
  const input = value && typeof value === 'object' ? value : {};
  const enumValue = (field, values, fallback) => values.includes(input[field]) ? input[field] : fallback;
  const rate = Number(input.playbackRate);
  return {
    autoplay: input.autoplay === true,
    loop: input.loop === true,
    muted: input.muted !== false,
    controls: input.controls !== false,
    playsInline: input.playsInline !== false,
    playbackRate: [0.5, 0.75, 1, 1.25, 1.5, 2].includes(rate) ? rate : 1,
    poster: safeUrl(input.poster, { allowMail: false }),
    objectFit: enumValue('objectFit', ['cover', 'contain'], 'contain'),
    objectPosition: enumValue('objectPosition', ['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right'], 'center'),
    aspectRatio: enumValue('aspectRatio', ['auto', '16:9', '4:3', '1:1', '9:16'], 'auto'),
    desktop: input.desktop !== false,
    mobile: input.mobile !== false,
    preload: enumValue('preload', ['none', 'metadata', 'auto'], 'metadata'),
    pauseOffscreen: input.pauseOffscreen !== false,
    clickToPlay: input.clickToPlay === true
  };
}

function publicReview(review) {
  return {
    id: review.id,
    displayName: review.displayName,
    rating: review.rating,
    text: review.text,
    createdAt: review.createdAt,
    projectSlug: review.projectSlug,
    projectTitle: review.projectTitle
  };
}

function approvedReviews(projectSlug) {
  return dbModule
    .load()
    .reviews.filter((r) => r.status === 'approved' && r.projectSlug === projectSlug)
    .sort((a, b) => new Date(b.approvedAt || b.createdAt) - new Date(a.approvedAt || a.createdAt))
    .map(publicReview);
}

function publicComment(comment) {
  return {
    id: comment.id,
    projectSlug: comment.projectSlug,
    projectTitle: comment.projectTitle,
    mediaUrl: comment.mediaUrl,
    displayName: comment.displayName,
    text: comment.text,
    reply: comment.reply || '',
    createdAt: comment.createdAt
  };
}

function approvedComments(projectSlug) {
  return dbModule.load().comments
    .filter((comment) => comment.status === 'approved' && (!projectSlug || comment.projectSlug === projectSlug))
    .sort((a, b) => new Date(b.approvedAt || b.createdAt) - new Date(a.approvedAt || a.createdAt))
    .map(publicComment);
}

function ratingSummary(reviews) {
  if (!reviews.length) return { average: 0, count: 0 };
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return { average: Math.round((total / reviews.length) * 10) / 10, count: reviews.length };
}

function publicProject(project, services) {
  const db = dbModule.load();
  const mediaList = Array.isArray(db && db.media) ? db.media : [];
  const coverUrl = project.cover || '';
  const coverMedia = mediaList.find((m) => m.url === coverUrl);
  const coverIsVideo = (coverMedia && coverMedia.kind === 'video') || isVideoMediaUrl(coverUrl);
  const gallery = (project.gallery || []).map((item) => {
    const rawUrl = typeof item === 'string' ? item : (item && item.url) || '';
    const alt = typeof item === 'string' ? '' : (item && item.alt) || '';
    const found = mediaList.find((m) => m.url === rawUrl);
    const kind = (found && found.kind) || (isVideoMediaUrl(rawUrl) ? 'video' : (item && item.kind) || 'image');
    const playback = kind === 'video' ? ((found && found.playback) || (item && item.playback) || null) : null;
    return { url: rawUrl, alt, kind, playback };
  });
  return {
    slug: project.slug,
    title: project.title,
    subtitle: project.subtitle,
    client: project.client,
    category: project.category,
    year: project.year,
    shortDescription: project.shortDescription,
    challenge: project.challenge,
    approach: project.approach,
    deliverables: project.deliverables || [],
    outcome: project.outcome || '',
    tags: project.tags || [],
    cover: coverUrl,
    coverAlt: project.coverAlt || project.title,
    coverKind: coverIsVideo ? 'video' : 'image',
    coverPlayback: coverIsVideo ? ((coverMedia && coverMedia.playback) || project.coverPlayback || null) : null,
    gallery,
    facts: project.facts || [],
    services: (project.services || [])
      .map((slug) => services.find((s) => s.slug === slug && s.status === 'published'))
      .filter(Boolean)
      .map((s) => ({ slug: s.slug, name: s.name, summary: s.summary })),
    seoTitle: project.seoTitle || project.title,
    seoDescription: project.seoDescription || project.shortDescription || '',
    updatedAt: project.updatedAt
  };
}

function publicService(service) {
  return {
    slug: service.slug,
    name: service.name,
    summary: service.summary,
    description: service.description,
    included: service.included || [],
    idealFor: service.idealFor,
    process: service.process || [],
    relatedProjects: service.relatedProjects || [],
    cover: service.cover || '',
    coverAlt: service.coverAlt || service.name,
    priceLabel: service.priceLabel || 'Request a quote',
    ctaLabel: service.ctaLabel || 'Start a project',
    ctaHref: service.ctaHref || '/#contact',
    seoTitle: service.seoTitle || service.name,
    seoDescription: service.seoDescription || service.summary || ''
  };
}

function sortByOrder(list) {
  return list.slice().sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.title || a.name).localeCompare(String(b.title || b.name)));
}

function requireBootstrapToken(req) {
  const expected = String(process.env.ADMIN_BOOTSTRAP_TOKEN || '');
  const supplied = String(req.headers['x-admin-bootstrap-token'] || '');
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  if (!expected || !supplied || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new HttpError(403, 'First-time setup is disabled or the setup token is incorrect.');
  }
}

function ipHash(req) {
  const db = dbModule.load();
  if (!db.settings.ipSalt) {
    db.settings.ipSalt = crypto.randomBytes(16).toString('hex');
  }
  return crypto.createHash('sha256').update(String(db.settings.ipSalt || '') + auth.clientIp(req)).digest('hex').slice(0, 32);
}

function audit(actor, action, entity, entityId, meta) {
  dbModule.logActivity(actor, action, entity, entityId, meta);
}

function cloneValue(value) {
  return value == null ? null : JSON.parse(JSON.stringify(value));
}

function recordRevision(actor, type, entityId, label, before, after) {
  const db = dbModule.load();
  db.settings.revisions = db.settings.revisions || [];
  const revision = {
    id: dbModule.uid('rev_'), type, entityId: String(entityId || ''), label: str(label, 180),
    before: cloneValue(before), after: cloneValue(after), createdAt: new Date().toISOString(), actor: str(actor, 120)
  };
  if (Buffer.byteLength(JSON.stringify(revision)) <= 400 * 1024) db.settings.revisions.unshift(revision);
  while (db.settings.revisions.length > 40 || Buffer.byteLength(JSON.stringify(db.settings)) > 700 * 1024) db.settings.revisions.pop();
}

function createContentBackup(db) {
  return {
    format: 'km-portfolio-content-backup', version: 1, exportedAt: new Date().toISOString(),
    projects: cloneValue(db.projects), services: cloneValue(db.services),
    reviews: db.reviews.map(({ ipHash, userAgent, ...review }) => review),
    comments: db.comments.map(({ ipHash, userAgent, ...comment }) => comment),
    media: cloneValue(db.media), content: cloneValue(db.content), nav: cloneValue(db.nav), seo: cloneValue(db.seo)
  };
}

function safeBackupId(value, type) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(value)) throw new HttpError(422, `Backup contains an invalid ${type} ID.`);
  return value;
}

function sanitizeBackup(backup) {
  if (!backup || backup.format !== 'km-portfolio-content-backup' || backup.version !== 1) throw new HttpError(422, 'This backup format is not supported.');
  for (const [key, maximum] of [['projects', 500], ['services', 200], ['reviews', 10000], ['comments', 10000], ['media', 1000]]) {
    if (!Array.isArray(backup[key]) || backup[key].length > maximum) throw new HttpError(422, `Backup ${key} list is missing or too large.`);
  }
  const db = dbModule.load();
  const old = { projects: db.projects, services: db.services, media: db.media, content: db.content, nav: db.nav, seo: db.seo };
  try {
    const seenIds = new Set();
    const assertUnique = (records, kind) => records.forEach((record) => {
      const id = safeBackupId(record && record.id, kind);
      const key = `${kind}:${id}`;
      if (seenIds.has(key)) throw new HttpError(422, `Backup contains duplicate ${kind} IDs.`);
      seenIds.add(key);
    });
    assertUnique(backup.projects, 'project'); assertUnique(backup.services, 'service'); assertUnique(backup.media, 'media');
    assertUnique(backup.reviews, 'review'); assertUnique(backup.comments, 'comment');
    const media = backup.media.map((item) => {
      const url = safeUrl(item.url, { allowMail: false });
      if (!url) throw new HttpError(422, 'Backup contains an invalid media URL.');
      const kind = item.kind === 'video' || String(item.mime || '').startsWith('video/') ? 'video' : 'image';
      const playback = kind === 'video' ? normalizePlayback(item.playback) : null;
      return { id: item.id, filename: str(item.filename, 180), url, storagePath: str(item.storagePath, 240), mime: str(item.mime, 120), kind, size: Math.max(0, Math.round(Number(item.size) || 0)), alt: str(item.alt, 200), collection: str(item.collection, 48), playback, createdAt: str(item.createdAt, 40), updatedAt: str(item.updatedAt, 40) };
    });
    db.media = media; db.projects = []; db.services = [];
    const projectSlugs = new Set();
    const projects = backup.projects.map((project) => {
      const slug = slugify(project.slug);
      if (!slug || projectSlugs.has(slug)) throw new HttpError(422, 'Backup contains duplicate or invalid project slugs.');
      projectSlugs.add(slug);
      const normalized = normalizeProject(project, null);
      return { id: project.id, ...normalized, createdAt: str(project.createdAt, 40) || new Date().toISOString(), updatedAt: str(project.updatedAt, 40) || new Date().toISOString() };
    });
    db.projects = projects;
    const serviceSlugs = new Set();
    const services = backup.services.map((service) => {
      const slug = slugify(service.slug);
      if (!slug || serviceSlugs.has(slug)) throw new HttpError(422, 'Backup contains duplicate or invalid service slugs.');
      serviceSlugs.add(slug);
      const normalized = normalizeService(service, null);
      return { id: service.id, ...normalized, createdAt: str(service.createdAt, 40) || new Date().toISOString(), updatedAt: str(service.updatedAt, 40) || new Date().toISOString() };
    });
    const projectBySlug = new Map(projects.map((project) => [project.slug, project]));
    const reviews = backup.reviews.map((review) => {
      const project = projectBySlug.get(slugify(review.projectSlug));
      if (!project) throw new HttpError(422, 'Backup review refers to a missing project.');
      const rating = Math.round(Number(review.rating));
      if (rating < 1 || rating > 5 || !['pending', 'approved', 'rejected', 'hidden'].includes(review.status)) throw new HttpError(422, 'Backup contains an invalid review status or rating.');
      return { id: safeBackupId(review.id, 'review'), projectSlug: project.slug, projectTitle: project.title, displayName: str(review.displayName, 40), rating, text: str(review.text, 1200), consent: review.consent === true, status: review.status, createdAt: str(review.createdAt, 40), updatedAt: str(review.updatedAt, 40), approvedAt: str(review.approvedAt, 40) || null, moderatedAt: str(review.moderatedAt, 40) || null, moderatedBy: str(review.moderatedBy, 120) };
    });
    const comments = backup.comments.map((comment) => {
      const project = projectBySlug.get(slugify(comment.projectSlug));
      const mediaUrl = safeUrl(comment.mediaUrl, { allowMail: false });
      if (!project || ![project.cover, ...(project.gallery || []).map((image) => image.url)].includes(mediaUrl)) throw new HttpError(422, 'Backup comment refers to a missing project image.');
      if (!['pending', 'approved', 'rejected', 'hidden'].includes(comment.status)) throw new HttpError(422, 'Backup contains an invalid comment status.');
      return { id: safeBackupId(comment.id, 'comment'), projectSlug: project.slug, projectTitle: project.title, mediaUrl, displayName: str(comment.displayName, 40), text: str(comment.text, 1000), reply: str(comment.reply, 1000), consent: comment.consent === true, status: comment.status, createdAt: str(comment.createdAt, 40), updatedAt: str(comment.updatedAt, 40), approvedAt: str(comment.approvedAt, 40) || null, moderatedAt: str(comment.moderatedAt, 40) || null, moderatedBy: str(comment.moderatedBy, 120) };
    });
    db.projects = projects; db.services = services; db.media = media;
    const content = normalizeContent(backup.content || {});
    db.nav = backup.nav && typeof backup.nav === 'object' ? normalizeNav(backup.nav) : db.nav;
    db.seo = backup.seo && typeof backup.seo === 'object' ? normalizeSeo(backup.seo) : db.seo;
    return { projects, services, reviews, comments, media, content, nav: db.nav, seo: db.seo };
  } finally {
    Object.assign(db, old);
  }
}

function istDateKey(input = Date.now()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(input));
  } catch {
    return new Date(input).toISOString().slice(0, 10);
  }
}

function istHourKey(input = Date.now()) {
  try {
    const h = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }).format(new Date(input));
    return String(Number(h) % 24).padStart(2, '0');
  } catch {
    return String(new Date(input).getUTCHours()).padStart(2, '0');
  }
}

function shiftDateKey(dateKey, deltaDays) {
  const dt = new Date(`${dateKey}T00:00:00.000Z`);
  if (Number.isNaN(dt.getTime())) return istDateKey();
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function listDateRangeKeys(startKey, endKey) {
  const keys = [];
  let cursor = startKey;
  let guard = 0;
  while (cursor <= endKey && guard < 400) {
    keys.push(cursor);
    cursor = shiftDateKey(cursor, 1);
    guard += 1;
  }
  return keys;
}

function normalizeAnalyticsPath(rawPath) {
  let clean = String(rawPath || '/').split('?')[0].split('#')[0].trim().slice(0, 180);
  if (!clean.startsWith('/')) clean = '/' + clean;
  if (clean === '/index.html') return '/';
  if (clean.endsWith('.html')) clean = clean.slice(0, -5) || '/';
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1);
  if (!/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)?)?$/.test(clean)) return null;
  return clean;
}

function createEmptyAnalyticsDay() {
  return {
    pageViews: 0,
    projectViews: 0,
    clicks: 0,
    contactIntents: 0,
    ctaClicks: 0,
    conversions: 0,
    engagementSec: 0,
    engagementSamples: 0,
    visitors: [],
    uniqueVisitors: 0,
    sessions: {},
    paths: {},
    projects: {},
    sources: {},
    devices: {},
    browsers: {},
    os: {},
    buttons: {},
    scrolls: {},
    videos: {},
    hours: {}
  };
}

function ensureAnalyticsDay(settings, day) {
  settings.analytics = settings.analytics || {};
  const existing = settings.analytics[day] || {};
  const base = createEmptyAnalyticsDay();
  return Object.assign(base, existing, {
    visitors: Array.isArray(existing.visitors) ? existing.visitors : [],
    sessions: existing.sessions && typeof existing.sessions === 'object' ? existing.sessions : {},
    paths: existing.paths && typeof existing.paths === 'object' ? existing.paths : {},
    projects: existing.projects && typeof existing.projects === 'object' ? existing.projects : {},
    sources: existing.sources && typeof existing.sources === 'object' ? existing.sources : {},
    devices: existing.devices && typeof existing.devices === 'object' ? existing.devices : {},
    browsers: existing.browsers && typeof existing.browsers === 'object' ? existing.browsers : {},
    os: existing.os && typeof existing.os === 'object' ? existing.os : {},
    buttons: existing.buttons && typeof existing.buttons === 'object' ? existing.buttons : {},
    scrolls: existing.scrolls && typeof existing.scrolls === 'object' ? existing.scrolls : {},
    videos: existing.videos && typeof existing.videos === 'object' ? existing.videos : {},
    hours: existing.hours && typeof existing.hours === 'object' ? existing.hours : {}
  });
}

function applyPublicEventToDb(db, req, body, rateKey, now, event, route) {
  const day = istDateKey(now);
  const hour = istHourKey(now);
  const row = ensureAnalyticsDay(db.settings, day);
  const hourRow = row.hours[hour] || { visitors: 0, pageViews: 0, clicks: 0 };

  const vidRaw = str(body.vid, 40).replace(/[^a-zA-Z0-9_-]/g, '');
  const sidRaw = str(body.sid, 40).replace(/[^a-zA-Z0-9_-]/g, '');
  const vidHash = vidRaw ? crypto.createHash('sha256').update(String(db.settings.ipSalt || '') + vidRaw).digest('hex').slice(0, 14) : '';
  const sidHash = sidRaw ? crypto.createHash('sha256').update(String(db.settings.ipSalt || '') + sidRaw).digest('hex').slice(0, 14) : '';

  const device = ['mobile', 'desktop', 'tablet', 'other'].includes(body.device) ? body.device : 'desktop';
  const browser = ['Chrome', 'Safari', 'Edge', 'Firefox', 'Opera', 'Other'].includes(body.browser) ? body.browser : 'Other';
  const os = ['Windows', 'macOS', 'Android', 'iOS', 'Linux', 'Other'].includes(body.os) ? body.os : 'Other';
  const source = ['Google', 'Direct', 'Instagram', 'LinkedIn', 'Behance', 'Other', 'Unknown'].includes(body.source) ? body.source : '';

  let isNewDailyVisitor = false;
  if (vidHash && !row.visitors.includes(vidHash)) {
    isNewDailyVisitor = true;
    if (row.visitors.length < 2500) row.visitors.push(vidHash);
    row.uniqueVisitors = Math.max(Number(row.uniqueVisitors) || 0, row.visitors.length);
    hourRow.visitors = (Number(hourRow.visitors) || 0) + 1;
  }

  let sessionEntry = null;
  if (sidHash) {
    if (!row.sessions[sidHash] && Object.keys(row.sessions).length < 2000) {
      row.sessions[sidHash] = { p: 0, t: 0 };
    }
    sessionEntry = row.sessions[sidHash] || null;
  }

  if (event === 'page_view' || event === 'project_view') {
    row.pageViews += 1;
    hourRow.pageViews = (Number(hourRow.pageViews) || 0) + 1;
    row.paths[route] = (Number(row.paths[route]) || 0) + 1;
    if (sessionEntry) sessionEntry.p = (Number(sessionEntry.p) || 0) + 1;
    row.devices[device] = (Number(row.devices[device]) || 0) + 1;
    row.browsers[browser] = (Number(row.browsers[browser]) || 0) + 1;
    row.os[os] = (Number(row.os[os]) || 0) + 1;
    if (source) row.sources[source] = (Number(row.sources[source]) || 0) + 1;
    else if (isNewDailyVisitor) row.sources.Direct = (Number(row.sources.Direct) || 0) + 1;
  }

  if (event === 'project_view') {
    row.projectViews += 1;
    const slug = route.match(/^\/project\/([a-z0-9-]+)$/)?.[1];
    if (slug) row.projects[slug] = (Number(row.projects[slug]) || 0) + 1;
  }

  if (event === 'cta_click' || event === 'button_click' || event === 'contact_intent') {
    row.clicks += 1;
    hourRow.clicks = (Number(hourRow.clicks) || 0) + 1;
    const label = str(body.label || event, 60);
    if (label) row.buttons[label] = (Number(row.buttons[label]) || 0) + 1;
    if (event === 'cta_click') row.ctaClicks += 1;
    if (event === 'contact_intent') row.contactIntents += 1;
  }

  if (event === 'scroll_milestone') {
    const mark = String(Number(body.milestone) || 0);
    if (['25', '50', '75', '100'].includes(mark)) {
      row.scrolls[mark] = (Number(row.scrolls[mark]) || 0) + 1;
    }
  }

  if (event === 'video_play') {
    const vLabel = str(body.label || route, 60) || route;
    row.videos[vLabel] = (Number(row.videos[vLabel]) || 0) + 1;
  }

  if (event === 'engagement_ping') {
    const sec = Math.max(0, Math.min(1800, Math.round(Number(body.durationSec) || 0)));
    if (sec > 0) {
      row.engagementSec += sec;
      row.engagementSamples += 1;
      if (sessionEntry) sessionEntry.t = Math.min(3600, (Number(sessionEntry.t) || 0) + sec);
    }
  }

  row.hours[hour] = hourRow;
  db.settings.analytics[day] = row;

  if (event !== 'engagement_ping' && event !== 'scroll_milestone') {
    const live = Array.isArray(db.settings.analyticsLive) ? db.settings.analyticsLive : [];
    live.unshift({
      at: new Date(now).toISOString(),
      path: route,
      device,
      source: source || 'Direct',
      type: event,
      label: str(body.label || '', 60),
      sid: sidHash || rateKey.slice(0, 12)
    });
    db.settings.analyticsLive = live.slice(0, 60);
  }

  const cutoff = shiftDateKey(day, -365);
  Object.keys(db.settings.analytics).forEach((date) => { if (date < cutoff) delete db.settings.analytics[date]; });
}

async function trackPublicEvent(req, body) {
  if (process.env.ANALYTICS_ENABLED === 'false') return { ok: true, enabled: false };
  const allowed = ['page_view', 'project_view', 'contact_intent', 'cta_click', 'button_click', 'scroll_milestone', 'video_play', 'engagement_ping'];
  const event = allowed.includes(body.event) ? body.event : null;
  if (!event) throw new HttpError(422, 'Unknown analytics event.');
  const route = normalizeAnalyticsPath(body.path);
  if (!route) throw new HttpError(422, 'Invalid analytics path.');
  const initialDb = dbModule.load();
  const now = Date.now();
  const rateKey = crypto.createHash('sha256').update(String(initialDb.settings.ipSalt || '') + auth.clientIp(req)).digest('hex');
  const previous = analyticsThrottle.get(rateKey);
  if (previous && now - previous.startedAt < 60 * 60 * 1000 && previous.count >= 400) return { ok: true, limited: true };
  if (!previous || now - previous.startedAt >= 60 * 60 * 1000) analyticsThrottle.set(rateKey, { startedAt: now, count: 1 });
  else previous.count += 1;
  if (analyticsThrottle.size > 5000) {
    for (const [key, value] of analyticsThrottle) if (now - value.startedAt >= 60 * 60 * 1000) analyticsThrottle.delete(key);
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const db = attempt === 0 ? initialDb : await dbModule.reload();
    applyPublicEventToDb(db, req, body, rateKey, now, event, route);
    try {
      await dbModule.save();
      return { ok: true, enabled: true };
    } catch (err) {
      if (err && err.status === 409 && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 35 + attempt * 55));
        continue;
      }
      throw err;
    }
  }
  return { ok: true, enabled: true };
}

function pctChange(current, previous) {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function aggregateAnalyticsWindow(analyticsMap, enquiries, projects, startKey, endKey) {
  const keys = listDateRangeKeys(startKey, endKey);
  const totals = {
    visitors: 0,
    pageViews: 0,
    projectViews: 0,
    clicks: 0,
    ctaClicks: 0,
    contactIntents: 0,
    conversions: 0,
    engagementSec: 0,
    engagementSamples: 0,
    sessionCount: 0,
    bouncedSessions: 0,
    sessionTotalPages: 0,
    paths: {},
    projects: {},
    sources: { Google: 0, Direct: 0, Instagram: 0, LinkedIn: 0, Behance: 0, Other: 0, Unknown: 0 },
    devices: { mobile: 0, desktop: 0, tablet: 0, other: 0 },
    browsers: {},
    os: {},
    buttons: {},
    scrolls: { '25': 0, '50': 0, '75': 0, '100': 0 },
    videos: {},
    dailySeries: []
  };

  const uniqueVisitorSet = new Set();

  keys.forEach((dayKey) => {
    const row = analyticsMap[dayKey] || {};
    const visitorsList = Array.isArray(row.visitors) ? row.visitors : [];
    visitorsList.forEach((v) => uniqueVisitorSet.add(v));
    const dayVisitors = visitorsList.length || Number(row.uniqueVisitors) || (Number(row.pageViews) > 0 ? Math.max(1, Math.round((Number(row.pageViews) || 0) * 0.6)) : 0);
    const dayViews = Number(row.pageViews) || 0;
    const dayClicks = (Number(row.clicks) || 0) + (Number(row.clicks) ? 0 : ((Number(row.ctaClicks) || 0) + (Number(row.contactIntents) || 0)));

    totals.pageViews += dayViews;
    totals.projectViews += Number(row.projectViews) || 0;
    totals.clicks += dayClicks;
    totals.ctaClicks += Number(row.ctaClicks) || 0;
    totals.contactIntents += Number(row.contactIntents) || 0;
    totals.conversions += Number(row.conversions) || 0;
    totals.engagementSec += Number(row.engagementSec) || 0;
    totals.engagementSamples += Number(row.engagementSamples) || 0;

    const sessions = row.sessions && typeof row.sessions === 'object' ? Object.values(row.sessions) : [];
    sessions.forEach((s) => {
      const p = Number(s && s.p) || 0;
      if (p > 0) {
        totals.sessionCount += 1;
        totals.sessionTotalPages += p;
        if (p === 1 && (Number(s && s.t) || 0) < 15) totals.bouncedSessions += 1;
      }
    });

    Object.entries(row.paths || {}).forEach(([k, v]) => { totals.paths[k] = (totals.paths[k] || 0) + (Number(v) || 0); });
    Object.entries(row.projects || {}).forEach(([k, v]) => { totals.projects[k] = (totals.projects[k] || 0) + (Number(v) || 0); });
    Object.entries(row.sources || {}).forEach(([k, v]) => {
      const bucket = totals.sources[k] !== undefined ? k : 'Unknown';
      totals.sources[bucket] += Number(v) || 0;
    });
    Object.entries(row.devices || {}).forEach(([k, v]) => {
      const bucket = totals.devices[k] !== undefined ? k : 'other';
      totals.devices[bucket] += Number(v) || 0;
    });
    Object.entries(row.browsers || {}).forEach(([k, v]) => { totals.browsers[k] = (totals.browsers[k] || 0) + (Number(v) || 0); });
    Object.entries(row.os || {}).forEach(([k, v]) => { totals.os[k] = (totals.os[k] || 0) + (Number(v) || 0); });
    Object.entries(row.buttons || {}).forEach(([k, v]) => { totals.buttons[k] = (totals.buttons[k] || 0) + (Number(v) || 0); });
    Object.entries(row.scrolls || {}).forEach(([k, v]) => { if (totals.scrolls[k] !== undefined) totals.scrolls[k] += Number(v) || 0; });
    Object.entries(row.videos || {}).forEach(([k, v]) => { totals.videos[k] = (totals.videos[k] || 0) + (Number(v) || 0); });

    totals.dailySeries.push({
      dateKey: dayKey,
      visitors: dayVisitors,
      pageViews: dayViews,
      clicks: dayClicks,
      conversions: Number(row.conversions) || 0
    });
  });

  const periodEnquiries = (enquiries || []).filter((e) => {
    const dk = istDateKey(e.createdAt || Date.now());
    return dk >= startKey && dk <= endKey;
  });

  totals.visitors = uniqueVisitorSet.size || totals.dailySeries.reduce((s, d) => s + d.visitors, 0);
  if (!totals.conversions && periodEnquiries.length) {
    totals.conversions = periodEnquiries.length;
  } else {
    totals.conversions = Math.max(totals.conversions, periodEnquiries.length);
  }
  return totals;
}

function formatTrendLabel(dateKey) {
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' }).format(new Date(`${dateKey}T00:00:00Z`));
  } catch {
    return dateKey.slice(5);
  }
}

function friendlyPageTitle(path, projects) {
  if (path === '/') return '/ (Home)';
  const prjMatch = /^\/project\/([a-z0-9-]+)$/.exec(path);
  if (prjMatch) {
    const prj = (projects || []).find((p) => p.slug === prjMatch[1]);
    return prj ? `${path} (${prj.title})` : path;
  }
  return path;
}

function buildAnalyticsReport({ settings, projects, enquiries, range = '30d', from = '', to = '' }) {
  const today = istDateKey();
  const validDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
  let startKey = today;
  let endKey = today;
  let normalizedRange = ['1d', '7d', '30d', '90d', '365d', 'custom'].includes(range) ? range : '30d';

  if (normalizedRange === 'custom' && validDate(from) && validDate(to)) {
    startKey = from <= to ? from : to;
    endKey = from <= to ? to : from;
  } else {
    if (normalizedRange === 'custom') normalizedRange = '30d';
    const spanMap = { '1d': 0, '7d': 6, '30d': 29, '90d': 89, '365d': 364 };
    startKey = shiftDateKey(today, -(spanMap[normalizedRange] ?? 29));
    endKey = today;
  }

  const dayKeys = listDateRangeKeys(startKey, endKey);
  const spanDays = Math.max(1, dayKeys.length);
  const prevEnd = shiftDateKey(startKey, -1);
  const prevStart = shiftDateKey(prevEnd, -(spanDays - 1));

  const analyticsMap = (settings && settings.analytics) || {};
  const curr = aggregateAnalyticsWindow(analyticsMap, enquiries, projects, startKey, endKey);
  const prev = aggregateAnalyticsWindow(analyticsMap, enquiries, projects, prevStart, prevEnd);

  const now = Date.now();
  const fiveMinAgo = now - 5 * 60 * 1000;
  const liveFeed = (Array.isArray(settings && settings.analyticsLive) ? settings.analyticsLive : []);
  const activeSessions = new Set(liveFeed.filter((item) => new Date(item.at).getTime() >= fiveMinAgo).map((item) => item.sid || item.path));

  let trend = [];
  if (normalizedRange === '1d') {
    const dayRow = (analyticsMap[today] && analyticsMap[today].hours) || {};
    for (let h = 0; h < 24; h += 1) {
      const hh = String(h).padStart(2, '0');
      const slot = dayRow[hh] || {};
      trend.push({
        label: `${hh}:00`,
        dateKey: `${today} ${hh}:00`,
        visitors: Number(slot.visitors) || 0,
        pageViews: Number(slot.pageViews) || 0,
        clicks: Number(slot.clicks) || 0
      });
    }
  } else if (curr.dailySeries.length > 45) {
    // Group into chronological weekly or monthly buckets for readable charts
    const bucketSize = curr.dailySeries.length > 180 ? 30 : 7;
    for (let i = 0; i < curr.dailySeries.length; i += bucketSize) {
      const slice = curr.dailySeries.slice(i, i + bucketSize);
      trend.push({
        label: formatTrendLabel(slice[0].dateKey),
        dateKey: `${slice[0].dateKey}..${slice[slice.length - 1].dateKey}`,
        visitors: slice.reduce((a, b) => a + b.visitors, 0),
        pageViews: slice.reduce((a, b) => a + b.pageViews, 0),
        clicks: slice.reduce((a, b) => a + b.clicks, 0)
      });
    }
  } else {
    trend = curr.dailySeries.map((d) => ({
      label: formatTrendLabel(d.dateKey),
      dateKey: d.dateKey,
      visitors: d.visitors,
      pageViews: d.pageViews,
      clicks: d.clicks
    }));
  }

  const allPages = Object.entries(curr.paths)
    .sort((a, b) => b[1] - a[1])
    .map(([path, views]) => ({ path, title: friendlyPageTitle(path, projects), views }));

  const sourceTotal = Object.values(curr.sources).reduce((s, n) => s + n, 0);
  const sourceItems = Object.entries(curr.sources)
    .filter(([, count]) => count > 0 || sourceTotal === 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({
      name,
      count,
      pct: sourceTotal ? Math.round((count / sourceTotal) * 1000) / 10 : 0
    }));

  const deviceTotal = Object.values(curr.devices).reduce((s, n) => s + n, 0);
  const deviceItems = ['mobile', 'desktop', 'tablet', ...(curr.devices.other > 0 ? ['other'] : [])].map((key) => ({
    key,
    name: key.charAt(0).toUpperCase() + key.slice(1),
    count: curr.devices[key] || 0,
    pct: deviceTotal ? Math.round(((curr.devices[key] || 0) / deviceTotal) * 1000) / 10 : 0
  }));

  const currRate = curr.visitors > 0 ? Math.round((curr.conversions / curr.visitors) * 1000) / 10 : 0;
  const prevRate = prev.visitors > 0 ? Math.round((prev.conversions / prev.visitors) * 1000) / 10 : 0;
  const avgEngagementSec = curr.engagementSamples > 0
    ? Math.round(curr.engagementSec / curr.engagementSamples)
    : (curr.sessionCount > 0 ? Math.round(curr.engagementSec / curr.sessionCount) : 0);
  const pagesPerSession = curr.sessionCount > 0
    ? Math.round((curr.sessionTotalPages / curr.sessionCount) * 100) / 100
    : (curr.visitors > 0 ? Math.round((curr.pageViews / curr.visitors) * 100) / 100 : 0);
  const bounceRate = curr.sessionCount > 0
    ? Math.round((curr.bouncedSessions / curr.sessionCount) * 1000) / 10
    : 0;

  return {
    range: normalizedRange,
    from: startKey,
    to: endKey,
    previousFrom: prevStart,
    previousTo: prevEnd,
    spanDays,
    kpis: {
      visitors: { value: curr.visitors, previous: prev.visitors, changePct: pctChange(curr.visitors, prev.visitors), spark: trend.map((t) => t.visitors) },
      pageViews: { value: curr.pageViews, previous: prev.pageViews, changePct: pctChange(curr.pageViews, prev.pageViews), spark: trend.map((t) => t.pageViews) },
      clicks: { value: curr.clicks, previous: prev.clicks, changePct: pctChange(curr.clicks, prev.clicks), spark: trend.map((t) => t.clicks) },
      activeNow: { value: activeSessions.size }
    },
    trend,
    realtime: {
      activeVisitors: activeSessions.size,
      recent: liveFeed.slice(0, 8).map((item) => ({
        path: item.path,
        device: item.device || 'desktop',
        source: item.source || 'Direct',
        type: item.type || 'page_view',
        label: item.label || '',
        at: item.at
      }))
    },
    topPages: allPages.slice(0, 5),
    allPages,
    trafficSources: { total: sourceTotal, items: sourceItems.slice(0, 7) },
    devices: { total: deviceTotal, items: deviceItems },
    conversions: {
      rate: currRate,
      previousRate: prevRate,
      changePp: Math.round((currRate - prevRate) * 10) / 10,
      totalInquiries: curr.conversions,
      contactIntentClicks: curr.contactIntents,
      spark: curr.dailySeries.slice(-14).map((d) => d.conversions)
    },
    keyMetrics: {
      avgEngagementSec,
      pagesPerSession,
      bounceRate
    },
    advanced: {
      topButtons: Object.entries(curr.buttons).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([label, count]) => ({ label, count })),
      projectStats: Object.entries(curr.projects).sort((a, b) => b[1] - a[1]).map(([slug, views]) => ({ slug, title: projects.find((p) => p.slug === slug)?.title || slug, views })),
      browsers: Object.entries(curr.browsers).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
      operatingSystems: Object.entries(curr.os).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
      scrollMilestones: curr.scrolls,
      videoPlays: Object.entries(curr.videos).sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count })),
      recentEvents: liveFeed.slice(0, 20)
    }
  };
}

function analyticsToCsv(report) {
  const esc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const lines = [
    ['Section', 'Metric / Label', 'Value', 'Period'].map(esc).join(','),
    ['Summary', 'Range', `${report.from} to ${report.to}`, `${report.spanDays} days`].map(esc).join(','),
    ['KPI', 'Total Visitors', report.kpis.visitors.value, `${report.kpis.visitors.changePct}%`].map(esc).join(','),
    ['KPI', 'Page Views', report.kpis.pageViews.value, `${report.kpis.pageViews.changePct}%`].map(esc).join(','),
    ['KPI', 'Total Clicks', report.kpis.clicks.value, `${report.kpis.clicks.changePct}%`].map(esc).join(','),
    ['KPI', 'Conversion Rate (%)', report.conversions.rate, `${report.conversions.totalInquiries} inquiries`].map(esc).join(','),
    ['Key Metric', 'Avg Engagement (sec)', report.keyMetrics.avgEngagementSec, ''].map(esc).join(','),
    ['Key Metric', 'Pages per Session', report.keyMetrics.pagesPerSession, ''].map(esc).join(','),
    ['Key Metric', 'Bounce Rate (%)', report.keyMetrics.bounceRate, ''].map(esc).join(',')
  ];
  (report.allPages || []).forEach((p) => lines.push(['Page', p.path, p.views, ''].map(esc).join(',')));
  (report.advanced?.topButtons || []).forEach((b) => lines.push(['Button Click', b.label, b.count, ''].map(esc).join(',')));
  (report.trafficSources?.items || []).forEach((s) => lines.push(['Traffic Source', s.name, s.count, `${s.pct}%`].map(esc).join(',')));
  (report.devices?.items || []).forEach((d) => lines.push(['Device', d.name, d.count, `${d.pct}%`].map(esc).join(',')));
  return lines.join('\n');
}

function analyticsSummary(settings, projects) {
  const cutoff = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const rows = Object.entries(settings.analytics || {}).filter(([day]) => day >= cutoff);
  const summary = { pageViews: 0, projectViews: 0, contactIntents: 0, ctaClicks: 0, topProjects: [] };
  const totals = {};
  rows.forEach(([, row]) => {
    summary.pageViews += Number(row.pageViews) || 0;
    summary.projectViews += Number(row.projectViews) || 0;
    summary.contactIntents += Number(row.contactIntents) || 0;
    summary.ctaClicks += Number(row.ctaClicks) || 0;
    Object.entries(row.projects || {}).forEach(([slug, count]) => { totals[slug] = (totals[slug] || 0) + (Number(count) || 0); });
  });
  summary.topProjects = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([slug, views]) => ({ slug, title: projects.find((project) => project.slug === slug)?.title || slug, views }));
  return summary;
}

/* --------------------------- normalisers --------------------------------- */

function normalizeProject(input, existing) {
  const db = dbModule.load();
  const title = str(input.title, 120);
  if (!title) throw new HttpError(422, 'Project title is required.');
  let slug = slugify(input.slug || title);
  if (!slug || !SLUG_RE.test(slug)) throw new HttpError(422, 'Project slug must use lowercase letters, numbers and hyphens.');
  slug = uniqueSlug(db, 'projects', slug, existing && existing.id);

  const facts = Array.isArray(input.facts)
    ? input.facts
        .map((f) => ({ value: str(f && f.value, 20), label: str(f && f.label, 60) }))
        .filter((f) => f.value || f.label)
        .slice(0, 6)
    : [];

  const gallery = Array.isArray(input.gallery)
    ? input.gallery
        .map((item) => {
          if (typeof item === 'string') {
            const url = safeUrl(item, { allowMail: false });
            const media = db.media.find((entry) => entry.url === url);
            const kind = media?.kind || (isVideoMediaUrl(url) ? 'video' : 'image');
            return url ? { url, alt: '', kind, playback: media?.playback || null } : null;
          }
          const url = safeUrl(item && item.url, { allowMail: false });
          const media = db.media.find((entry) => entry.url === url);
          const kind = media?.kind || (isVideoMediaUrl(url) ? 'video' : (item && item.kind) || 'image');
          return url ? { url, alt: str(item.alt, 200), kind, playback: media?.playback || (item && item.playback) || null } : null;
        })
        .filter(Boolean)
        .slice(0, 20)
    : [];

  const coverUrl = safeUrl(input.cover, { allowMail: false });
  const coverMedia = db.media.find((entry) => entry.url === coverUrl);
  const coverKind = coverMedia?.kind || (isVideoMediaUrl(coverUrl) ? 'video' : 'image');
  const coverPlayback = coverKind === 'video'
    ? (input.coverPlayback ? normalizePlayback(input.coverPlayback) : (coverMedia?.playback || (existing && existing.coverPlayback) || null))
    : null;

  const status = input.status === 'draft' ? 'draft' : 'published';
  const order = Number.isFinite(Number(input.order)) ? Number(input.order) : (existing && existing.order) || 99;

  return {
    slug,
    title,
    subtitle: str(input.subtitle, 140),
    client: str(input.client, 120),
    category: str(input.category, 80),
    year: str(input.year, 12),
    shortDescription: str(input.shortDescription, 300),
    challenge: str(input.challenge, 4000),
    approach: str(input.approach, 4000),
    deliverables: strArray(input.deliverables, 20, 200),
    outcome: str(input.outcome, 2000),
    tags: strArray(input.tags, 10, 40),
    cover: coverUrl,
    coverAlt: str(input.coverAlt, 200),
    coverKind,
    coverPlayback,
    gallery,
    services: Array.isArray(input.services)
      ? input.services.map((s) => slugify(s)).filter(Boolean).slice(0, 8)
      : [],
    facts,
    seoTitle: str(input.seoTitle, 120),
    seoDescription: str(input.seoDescription, 300),
    status,
    order: Math.max(0, Math.min(999, Math.round(order))),
    archived: input.archived === true
  };
}

function normalizeService(input, existing) {
  const db = dbModule.load();
  const name = str(input.name, 120);
  if (!name) throw new HttpError(422, 'Service name is required.');
  let slug = slugify(input.slug || name);
  if (!slug || !SLUG_RE.test(slug)) throw new HttpError(422, 'Service slug must use lowercase letters, numbers and hyphens.');
  slug = uniqueSlug(db, 'services', slug, existing && existing.id);

  const process = Array.isArray(input.process)
    ? input.process
        .map((step) => ({
          title: str(step && step.title, 120),
          description: str(step && step.description, 500)
        }))
        .filter((step) => step.title)
        .slice(0, 12)
    : [];

  const status = input.status === 'draft' ? 'draft' : 'published';
  const priceLabel = str(input.priceLabel, 60) || 'Request a quote';

  return {
    slug,
    name,
    summary: str(input.summary, 300),
    description: str(input.description, 6000),
    included: strArray(input.included, 20, 200),
    idealFor: str(input.idealFor, 400),
    process,
    relatedProjects: Array.isArray(input.relatedProjects)
      ? input.relatedProjects.map((p) => slugify(p)).filter(Boolean).slice(0, 12)
      : [],
    cover: safeUrl(input.cover, { allowMail: false }),
    coverAlt: str(input.coverAlt, 200),
    priceLabel,
    ctaLabel: str(input.ctaLabel, 60) || 'Start a project',
    ctaHref: safeUrl(input.ctaHref) || '/#contact',
    seoTitle: str(input.seoTitle, 120),
    seoDescription: str(input.seoDescription, 300),
    status,
    order: Number.isFinite(Number(input.order)) ? Math.max(0, Math.min(999, Number(input.order))) : (existing && existing.order) || 99,
    archived: input.archived === true
  };
}

function normalizeContent(input) {
  const current = dbModule.load().content;
  const hero = { ...current.hero, ...(input.hero || {}) };
  const about = { ...current.about, ...(input.about || {}) };
  const contact = { ...current.contact, ...(input.contact || {}) };
  const footer = { ...current.footer, ...(input.footer || {}) };

  const text = (v, max) => str(v, max);
  const next = {
    hero: {
      eyebrow: text(hero.eyebrow, 80),
      titleLead: text(hero.titleLead, 60),
      titleBreak: text(hero.titleBreak, 30),
      titleAccent: text(hero.titleAccent, 40),
      lede: text(hero.lede, 300),
      primaryCtaLabel: text(hero.primaryCtaLabel, 40),
      primaryCtaHref: safeUrl(hero.primaryCtaHref) || '/#work',
      secondaryCtaLabel: text(hero.secondaryCtaLabel, 40),
      secondaryCtaHref: safeUrl(hero.secondaryCtaHref) || '/#contact',
      stats: Array.isArray(hero.stats)
        ? hero.stats
            .map((s) => ({ value: str(s && s.value, 20), label: str(s && s.label, 60) }))
            .filter((s) => s.value || s.label)
            .slice(0, 4)
        : current.hero.stats
    },
    about: {
      label: text(about.label, 40),
      titleLead: text(about.titleLead, 80),
      titleAccent: text(about.titleAccent, 40),
      lede: text(about.lede, 2000),
      quote: text(about.quote, 400),
      signature: text(about.signature, 60),
      note: text(about.note, 80),
      based: text(about.based, 80),
      focus: text(about.focus, 80),
      status: text(about.status, 40)
    },
    contact: {
      heading: text(contact.heading, 100),
      copy: text(contact.copy, 300),
      email: text(contact.email, 120),
      location: text(contact.location, 80),
      responseTime: text(contact.responseTime, 60),
      availability: text(contact.availability, 80),
      note: text(contact.note, 80)
    },
    footer: {
      description: text(footer.description, 300),
      location: text(footer.location, 80),
      statementLead: text(footer.statementLead, 40),
      statementAccent: text(footer.statementAccent, 40),
      statementNote: text(footer.statementNote, 80),
      copyright: text(footer.copyright, 120),
      builtNote: text(footer.builtNote, 100)
    },
    availabilityBadge: text(input.availabilityBadge !== undefined ? input.availabilityBadge : current.availabilityBadge, 60)
  };
  return next;
}

function normalizeNav(input) {
  const current = dbModule.load().nav;
  const links = (value, max) =>
    Array.isArray(value)
      ? value
          .map((link) => ({ label: str(link && link.label, 40), href: safeUrl(link && link.href) }))
          .filter((link) => link.label)
          .slice(0, max)
      : [];
  return {
    primary: input.primary ? links(input.primary, 8) : current.primary,
    footer: Array.isArray(input.footer)
      ? input.footer
          .map((column) => ({ title: str(column && column.title, 40), links: links(column && column.links, 10) }))
          .filter((column) => column.title)
          .slice(0, 5)
      : current.footer
  };
}

function normalizeSeo(input) {
  const current = dbModule.load().seo;
  return {
    title: str(input.title !== undefined ? input.title : current.title, 160),
    description: str(input.description !== undefined ? input.description : current.description, 300),
    shareImage: safeUrl(input.shareImage !== undefined ? input.shareImage : current.shareImage, { allowMail: false }),
    canonicalBase: safeUrl(input.canonicalBase !== undefined ? input.canonicalBase : current.canonicalBase),
    noindex: input.noindex === true
  };
}

/* ------------------------------ public API ------------------------------- */

function sitePayload() {
  const db = dbModule.load();
  const services = sortByOrder(db.services.filter((s) => s.status === 'published' && !s.archived));
  const projects = sortByOrder(db.projects.filter((p) => p.status === 'published' && !p.archived));
  return {
    content: db.content,
    nav: db.nav,
    seo: db.seo,
    enquiries: db.enquiries || [],
    services: services.map((s) => ({
      ...publicService(s),
      projectCount: (s.relatedProjects || []).filter((slug) => projects.some((p) => p.slug === slug)).length
    })),
    tools: sortByOrder(db.tools || []),
    projects: projects.map((p) => publicProject(p, services))
  };
}

function projectPayload(req, slug) {
  const db = dbModule.load();
  const project = db.projects.find((p) => p.slug === slug);
  if (!project) throw new HttpError(404, 'Project not found.');
  const isPreview = String(req.query.preview || '') === '1';
  if (isPreview) {
    if (!auth.getSession(req)) throw new HttpError(401, 'Preview requires an admin session.');
  } else if (project.status !== 'published' || project.archived) {
    throw new HttpError(404, 'Project not found.');
  }
  const services = sortByOrder(db.services.filter((s) => s.status === 'published' && !s.archived));
  const projects = sortByOrder(db.projects.filter((p) => p.status === 'published' && !p.archived));
  const reviews = approvedReviews(project.slug);
  const comments = approvedComments(project.slug);
  return {
    project: publicProject(project, services),
    allProjects: projects.map((p) => publicProject(p, services)),
    reviews,
    comments,
    rating: ratingSummary(reviews),
    preview: isPreview && (project.status !== 'published' || project.archived)
  };
}

function servicePayload(req, slug) {
  const db = dbModule.load();
  const service = db.services.find((s) => s.slug === slug);
  if (!service) throw new HttpError(404, 'Service not found.');
  const isPreview = String(req.query.preview || '') === '1';
  if (isPreview) {
    if (!auth.getSession(req)) throw new HttpError(401, 'Preview requires an admin session.');
  } else if (service.status !== 'published' || service.archived) {
    throw new HttpError(404, 'Service not found.');
  }
  const projects = sortByOrder(db.projects.filter((p) => p.status === 'published' && !p.archived));
  return {
    service: publicService(service),
    relatedProjects: (service.relatedProjects || [])
      .map((s) => projects.find((p) => p.slug === s))
      .filter(Boolean)
      .map((p) => ({
        slug: p.slug,
        title: p.title,
        subtitle: p.subtitle,
        category: p.category,
        year: p.year,
        cover: p.cover,
        coverAlt: p.coverAlt
      })),
    preview: isPreview && (service.status !== 'published' || service.archived)
  };
}

function submitReview(req, body) {
  const db = dbModule.load();
  const honeypot = str(body.website, 100);
  if (honeypot) throw new HttpError(400, 'Review could not be submitted.');

  const displayName = str(body.displayName, 40);
  const text = str(body.text, 1200);
  const rating = Math.round(Number(body.rating));
  const projectSlug = slugify(body.projectSlug);
  const consent = body.consent === true;

  if (displayName.length < 2) throw new HttpError(422, 'Please enter a display name of at least 2 characters.');
  if (/@[^\s@]+\.[^\s@]{2,}/.test(displayName) || /https?:\/\//i.test(displayName)) {
    throw new HttpError(422, 'Display names cannot contain email addresses or links.');
  }
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) throw new HttpError(422, 'Please choose a rating from 1 to 5.');
  if (text.length < 10) throw new HttpError(422, 'Please write at least 10 characters.');
  if (!consent) throw new HttpError(422, 'Please confirm that your review may be displayed publicly.');

  const project = db.projects.find((p) => p.slug === projectSlug && p.status === 'published' && !p.archived);
  if (!project) throw new HttpError(422, 'Please choose the project this review belongs to.');

  const hash = ipHash(req);
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const recent = db.reviews.filter((r) => r.ipHash === hash && new Date(r.createdAt).getTime() > dayAgo);
  if (recent.length >= 5) throw new HttpError(429, 'You have submitted several reviews today. Please try again later.');
  if (recent.some((r) => r.text.toLowerCase() === text.toLowerCase())) {
    throw new HttpError(429, 'This review has already been submitted.');
  }

  const review = {
    id: dbModule.uid('rev_'),
    projectSlug: project.slug,
    projectTitle: project.title,
    displayName,
    rating,
    text,
    consent: true,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    approvedAt: null,
    moderatedAt: null,
    moderatedBy: null,
    ipHash: hash,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200)
  };
  db.reviews.unshift(review);
  audit('visitor', 'review.submitted', 'review', review.id, project.slug);
  return { ok: true, message: 'Thanks — your review is awaiting approval.', id: review.id };
}

function submitComment(req, body) {
  const db = dbModule.load();
  if (str(body.website, 100)) throw new HttpError(400, 'Comment could not be submitted.');
  const projectSlug = slugify(body.projectSlug);
  const mediaUrl = safeUrl(body.mediaUrl, { allowMail: false });
  const displayName = str(body.displayName, 40);
  const text = str(body.text, 1000);
  if (displayName.length < 2 || /@[^\s@]+\.[^\s@]{2,}/.test(displayName) || /https?:\/\//i.test(displayName)) {
    throw new HttpError(422, 'Enter a display name of at least 2 characters without links or email addresses.');
  }
  if (text.length < 3) throw new HttpError(422, 'Please write at least 3 characters.');
  if (body.consent !== true) throw new HttpError(422, 'Please confirm that your comment may be displayed after moderation.');
  const project = db.projects.find((item) => item.slug === projectSlug && item.status === 'published' && !item.archived);
  if (!project) throw new HttpError(422, 'Choose a published project.');
  const images = [project.cover, ...(project.gallery || []).map((item) => item.url)].filter(Boolean);
  if (!mediaUrl || !images.includes(mediaUrl)) throw new HttpError(422, 'Choose an image from this project.');
  const hash = ipHash(req);
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const recent = db.comments.filter((comment) => comment.ipHash === hash && new Date(comment.createdAt).getTime() > dayAgo);
  if (recent.length >= 10) throw new HttpError(429, 'You have submitted several comments today. Please try again later.');
  if (recent.some((comment) => comment.text.toLowerCase() === text.toLowerCase())) throw new HttpError(429, 'This comment has already been submitted.');
  const comment = {
    id: dbModule.uid('cmt_'),
    projectSlug: project.slug,
    projectTitle: project.title,
    mediaUrl,
    displayName,
    text,
    consent: true,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    approvedAt: null,
    moderatedAt: null,
    moderatedBy: null,
    ipHash: hash,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200)
  };
  db.comments.unshift(comment);
  audit('visitor', 'comment.submitted', 'comment', comment.id, `${project.slug}:${mediaUrl}`);
  return { ok: true, message: 'Thanks — your comment is awaiting approval.', id: comment.id };
}

async function submitContactEnquiry(req, body) {
  const honeypot = str(body.website, 100);
  if (honeypot) throw new HttpError(400, 'Your enquiry could not be submitted.');

  const name = str(body.name, 100);
  const email = str(body.email, 120);
  const service = str(body.service || '', 100);
  const budget = str(body.budget || '', 60);
  const message = str(body.message, 5000);

  if (name.length < 2) throw new HttpError(422, 'Please enter your name (at least 2 characters).');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(422, 'Please enter a valid email address.');
  if (message.length < 3) throw new HttpError(422, 'Please write a message with at least 3 characters.');

  const hash = ipHash(req);
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const db = dbModule.load();
  if (!Array.isArray(db.enquiries)) db.enquiries = [];
  const recent = db.enquiries.filter((e) => e.ipHash === hash && new Date(e.createdAt).getTime() > hourAgo);
  if (recent.length >= 5) throw new HttpError(429, 'You have submitted several enquiries recently. Please wait a while before sending another.');

  const enquiry = {
    id: dbModule.uid('enq_'),
    name,
    email,
    service,
    budget,
    message,
    status: 'unread',
    ipHash: hash,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
    createdAt: new Date().toISOString()
  };

  db.enquiries.unshift(enquiry);
  if (process.env.ANALYTICS_ENABLED !== 'false') {
    const convDay = ensureAnalyticsDay(db.settings, istDateKey());
    convDay.conversions += 1;
    db.settings.analytics[istDateKey()] = convDay;
  }
  audit(enquiry.email, 'contact.submitted', 'enquiry', enquiry.id, enquiry.service);

  return { ok: true, message: 'Thank you! Your message has been sent to Kuldeep.', id: enquiry.id, _enquiry: enquiry };
}

async function runPublicMutationWithRetry(applyFn) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (attempt > 0) await dbModule.reload();
    const outcome = await applyFn();
    try {
      await dbModule.save();
      return outcome;
    } catch (err) {
      if (err && err.status === 409 && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 40 + attempt * 60));
        continue;
      }
      throw err;
    }
  }
  return {};
}

/* ------------------------------- admin API ------------------------------- */

function requireAdminOrThrow(req) {
  const found = auth.requireAdmin(req);
  if (!found) throw new HttpError(401, 'Sign in required.');
  return found;
}

function ensureProjectMediaRegistered(db) {
  if (!db || !Array.isArray(db.projects)) return false;
  db.media = db.media || [];
  const existingUrls = new Set(db.media.map((m) => m.url));
  let added = 0;

  db.projects.forEach((p) => {
    const urls = [];
    if (p.cover) urls.push({ url: p.cover, isCover: true });
    (p.gallery || []).forEach((img, idx) => {
      const url = typeof img === 'string' ? img : (img && img.url ? img.url : '');
      if (url) urls.push({ url, isCover: false, index: idx + 1 });
    });

    urls.forEach((item) => {
      if (!existingUrls.has(item.url)) {
        existingUrls.add(item.url);
        const filename = item.url.split('/').pop().split('?')[0];
        const storagePath = item.url.includes('/storage/v1/object/public/portfolio-media/')
          ? item.url.split('/storage/v1/object/public/portfolio-media/')[1]
          : 'portfolio-media-v2/projects/' + filename;
        const cleanName = filename.replace(/\.(jpg|jpeg|png|webp)$/i, '').replace(/[-_]/g, ' ');
        const alt = item.isCover
          ? `${p.title} — Cover Artwork`
          : `${p.title} — Artwork (${cleanName})`;

        db.media.push({
          id: 'med_' + crypto.createHash('md5').update(item.url).digest('hex').substring(0, 16),
          filename,
          url: item.url,
          storagePath,
          mime: filename.endsWith('.png') ? 'image/png' : 'image/jpeg',
          kind: 'image',
          size: 150000,
          alt,
          collection: p.title,
          playback: null,
          createdAt: p.createdAt || new Date().toISOString(),
          updatedAt: p.updatedAt || new Date().toISOString()
        });
        added++;
      }
    });
  });

  return added > 0;
}

function adminSnapshot(found) {
  const db = dbModule.load();
  auth.pruneExpired(db);
  if (ensureProjectMediaRegistered(db)) {
    dbModule.save().catch(() => {});
  }
  const projects = sortByOrder(db.projects);
  const services = sortByOrder(db.services);
  return {
    admin: {
      id: found.admin.id,
      email: found.admin.email,
      mfaEnabled: found.admin.mfaEnabled,
      lastLoginAt: found.admin.lastLoginAt,
      createdAt: found.admin.createdAt
    },
    sessionId: found.session.id,
    projects,
    services,
    tools: sortByOrder(db.tools || []),
    reviews: db.reviews.map((r) => ({
      id: r.id,
      projectSlug: r.projectSlug,
      projectTitle: r.projectTitle,
      displayName: r.displayName,
      rating: r.rating,
      text: r.text,
      consent: r.consent,
      status: r.status,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      moderatedAt: r.moderatedAt
    })),
    comments: db.comments.map((comment) => ({
      id: comment.id,
      projectSlug: comment.projectSlug,
      projectTitle: comment.projectTitle,
      mediaUrl: comment.mediaUrl,
      displayName: comment.displayName,
      text: comment.text,
      reply: comment.reply || '',
      consent: comment.consent,
      status: comment.status,
      createdAt: comment.createdAt,
      moderatedAt: comment.moderatedAt
    })),
    media: db.media.map((item) => ({ ...item, references: mediaReferences(item.url) })),
    content: db.content,
    nav: db.nav,
    seo: db.seo,
    enquiries: db.enquiries || [],
    activity: db.activity.slice(0, 300),
    revisions: (db.settings.revisions || []).slice(0, 40),
    sessions: db.sessions
      .filter((s) => s.adminId === found.admin.id)
      .map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        lastSeenAt: s.lastSeenAt,
        expiresAt: s.expiresAt,
        ip: s.ip,
        userAgent: s.userAgent,
        current: s.id === found.session.id
      })),
    counts: {
      projects: projects.filter((p) => !p.archived).length,
      publishedProjects: projects.filter((p) => p.status === 'published' && !p.archived).length,
      services: services.filter((s) => !s.archived).length,
      publishedServices: services.filter((s) => s.status === 'published' && !s.archived).length,
      tools: (db.tools || []).length,
      pendingReviews: db.reviews.filter((r) => r.status === 'pending').length,
      pendingComments: db.comments.filter((comment) => comment.status === 'pending').length,
      approvedReviews: db.reviews.filter((r) => r.status === 'approved').length,
      unreadEnquiries: (db.enquiries || []).filter((e) => e.status === 'unread').length,
      media: db.media.length
    },
    analytics: analyticsSummary(db.settings, projects),
    analyticsReport: buildAnalyticsReport({ settings: db.settings, projects, enquiries: db.enquiries || [], range: '30d' }),
    analyticsEnabled: process.env.ANALYTICS_ENABLED !== 'false',
    mediaStorageConfigured: mediaStorage.isConfigured()
  };
}

function upsertProject(req, body, id) {
  const db = dbModule.load();
  const existing = id ? db.projects.find((p) => p.id === id) : null;
  if (id && !existing) throw new HttpError(404, 'Project not found.');
  const data = normalizeProject(body, existing);
  if (existing) {
    const before = cloneValue(existing);
    Object.assign(existing, data, { updatedAt: new Date().toISOString() });
    recordRevision(req.adminEmail, 'project', existing.id, existing.title, before, existing);
    audit(req.adminEmail, 'project.updated', 'project', existing.id, existing.slug);
    return existing;
  }
  const created = {
    id: dbModule.uid('prj_'),
    ...data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  db.projects.push(created);
  recordRevision(req.adminEmail, 'project', created.id, created.title, null, created);
  audit(req.adminEmail, 'project.created', 'project', created.id, created.slug);
  return created;
}

function upsertService(req, body, id) {
  const db = dbModule.load();
  const existing = id ? db.services.find((s) => s.id === id) : null;
  if (id && !existing) throw new HttpError(404, 'Service not found.');
  const data = normalizeService(body, existing);
  if (existing) {
    const before = cloneValue(existing);
    Object.assign(existing, data, { updatedAt: new Date().toISOString() });
    recordRevision(req.adminEmail, 'service', existing.id, existing.name, before, existing);
    audit(req.adminEmail, 'service.updated', 'service', existing.id, existing.slug);
    return existing;
  }
  const created = {
    id: dbModule.uid('srv_'),
    ...data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  db.services.push(created);
  recordRevision(req.adminEmail, 'service', created.id, created.name, null, created);
  audit(req.adminEmail, 'service.created', 'service', created.id, created.slug);
  return created;
}

function upsertTool(req, body, id) {
  const db = dbModule.load();
  if (!Array.isArray(db.tools)) db.tools = [];
  const existing = id ? db.tools.find((t) => t.id === id) : null;
  if (id && !existing) throw new HttpError(404, 'Tool not found.');
  const name = String(body.name || '').trim();
  if (!name) throw new HttpError(422, 'Enter a tool name.');
  const category = String(body.category || 'TOOL').trim().toUpperCase();
  const icon = String(body.icon || '').trim();
  const order = Number.isFinite(Number(body.order)) ? Number(body.order) : (existing ? existing.order : db.tools.length + 1);

  if (existing) {
    const before = cloneValue(existing);
    existing.name = name;
    existing.category = category;
    existing.icon = icon;
    existing.order = order;
    existing.updatedAt = new Date().toISOString();
    recordRevision(req.adminEmail, 'tool', existing.id, existing.name, before, existing);
    audit(req.adminEmail, 'tool.updated', 'tool', existing.id, existing.name);
    return existing;
  }

  const created = {
    id: dbModule.uid('tool_'),
    name,
    category,
    icon,
    order,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  db.tools.push(created);
  recordRevision(req.adminEmail, 'tool', created.id, created.name, null, created);
  audit(req.adminEmail, 'tool.created', 'tool', created.id, created.name);
  return created;
}

function imageMeta(buffer) {
  if (buffer.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'Images must be 5 MB or smaller.');
  if (buffer.length < 12) throw new HttpError(422, 'The uploaded file is not a valid image.');
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: 'png', mime: 'image/png' };
  }
  const gifHead = buffer.slice(0, 6).toString('ascii');
  if (gifHead === 'GIF87a' || gifHead === 'GIF89a') return { ext: 'gif', mime: 'image/gif' };
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  if (buffer.slice(4, 8).toString('ascii') === 'ftyp' && ['avif', 'avis'].includes(buffer.slice(8, 12).toString('ascii'))) {
    return { ext: 'avif', mime: 'image/avif' };
  }
  throw new HttpError(422, 'Only JPEG, PNG, GIF, WebP or AVIF images are allowed.');
}

function decodeUpload(body) {
  let base64 = str(body.dataUrl, 12 * 1024 * 1024);
  if (!base64) throw new HttpError(422, 'Please choose an image to upload.');
  const match = /^data:([a-z0-9/+.-]+);base64,(.+)$/i.exec(base64);
  if (match) {
    base64 = match[2];
  }
  let buffer;
  try {
    buffer = Buffer.from(base64, 'base64');
  } catch (err) {
    throw new HttpError(422, 'The image data could not be read.');
  }
  const meta = imageMeta(buffer);
  return { buffer, ...meta };
}

function writeUpload(buffer, ext) {
  if (process.env.VERCEL) {
    throw new HttpError(503, 'Image uploads are unavailable on this deployment until persistent file storage is configured.');
  }
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const filename = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  return { filename, url: `/uploads/${filename}` };
}

function mediaReferences(url) {
  const db = dbModule.load();
  const refs = [];
  db.projects.forEach((p) => {
    if (p.cover === url) refs.push({ type: 'project', slug: p.slug, field: 'cover' });
    (p.gallery || []).forEach((img, i) => {
      const imgUrl = typeof img === 'string' ? img : (img && img.url ? img.url : '');
      if (imgUrl === url) refs.push({ type: 'project', slug: p.slug, field: `gallery[${i}]` });
    });
  });
  db.services.forEach((s) => {
    if (s.cover === url) refs.push({ type: 'service', slug: s.slug, field: 'cover' });
  });
  if (db.seo.shareImage === url) refs.push({ type: 'seo', slug: 'site', field: 'shareImage' });
  return refs;
}

function replaceUrlEverywhere(oldUrl, newUrl, mediaInfo = null) {
  const db = dbModule.load();
  db.projects.forEach((p) => {
    if (p.cover === oldUrl) p.cover = newUrl;
    (p.gallery || []).forEach((img, idx) => {
      if (typeof img === 'string') {
        if (img === oldUrl) p.gallery[idx] = newUrl;
      } else if (img && img.url === oldUrl) {
        img.url = newUrl;
        if (mediaInfo) {
          img.kind = mediaInfo.kind;
          img.playback = mediaInfo.playback || null;
        }
      }
    });
  });
  db.services.forEach((s) => {
    if (s.cover === oldUrl) s.cover = newUrl;
  });
  if (db.seo && db.seo.shareImage === oldUrl) db.seo.shareImage = newUrl;
}

function reorderMediaList(mediaList, orderedIds) {
  const list = Array.isArray(mediaList) ? mediaList : [];
  const ids = Array.isArray(orderedIds) ? orderedIds.map((id) => String(id || '').trim()).filter(Boolean) : [];
  if (!ids.length) return list.slice();
  const byId = new Map(list.map((item) => [item.id, item]));
  const seen = new Set();
  const reordered = [];
  ids.forEach((id) => {
    const item = byId.get(id);
    if (item && !seen.has(id)) {
      seen.add(id);
      reordered.push(item);
    }
  });
  list.forEach((item) => {
    if (!seen.has(item.id)) reordered.push(item);
  });
  return reordered;
}

function removeUrlEverywhere(url) {
  const db = dbModule.load();
  const affected = [];
  db.projects.forEach((p) => {
    let changed = false;
    if (p.cover === url) {
      if (Array.isArray(p.gallery) && p.gallery.length > 0) {
        const next = p.gallery.shift();
        p.cover = typeof next === 'string' ? next : (next && next.url ? next.url : '');
      } else {
        p.cover = '';
      }
      changed = true;
      affected.push({ type: 'project', slug: p.slug, field: 'cover' });
    }
    if (Array.isArray(p.gallery)) {
      const initialLen = p.gallery.length;
      p.gallery = p.gallery.filter((img) => {
        const imgUrl = typeof img === 'string' ? img : (img && img.url ? img.url : '');
        return imgUrl !== url;
      });
      if (p.gallery.length !== initialLen) {
        changed = true;
        affected.push({ type: 'project', slug: p.slug, field: 'gallery' });
      }
    }
    if (changed) {
      p.updatedAt = new Date().toISOString();
    }
  });
  db.services.forEach((s) => {
    if (s.cover === url) {
      s.cover = '';
      s.updatedAt = new Date().toISOString();
      affected.push({ type: 'service', slug: s.slug, field: 'cover' });
    }
  });
  if (db.seo && db.seo.shareImage === url) {
    db.seo.shareImage = '';
    affected.push({ type: 'seo', slug: 'site', field: 'shareImage' });
  }
  return affected;
}

function deleteUploadFile(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  const file = path.join(UPLOAD_DIR, path.basename(url));
  fs.promises.unlink(file).catch(() => {});
}

async function handleAdminApi(req, res, url) {
  const p = url.pathname;

  /* --- public admin endpoints (bootstrap) --- */
  if (p === '/api/admin/status' && req.method === 'GET') {
    const db = dbModule.load();
    return sendJson(res, 200, { hasAdmin: db.admins.length > 0 });
  }

  if (p === '/api/admin/bootstrap/start' && req.method === 'POST') {
    requireBootstrapToken(req);
    const db = dbModule.load();
    if (db.admins.length) throw new HttpError(409, 'An administrator already exists.');
    const body = await readJson(req);
    const email = str(body.email, 160).toLowerCase();
    if (!EMAIL_RE.test(email)) throw new HttpError(422, 'Enter a valid email address.');
    const secret = totp.generateSecret();
    db.settings.bootstrap = {
      email,
      secret,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 20 * 60 * 1000).toISOString()
    };
    await dbModule.save();
    return sendJson(res, 200, {
      email,
      secret,
      otpauthUri: totp.otpauthUri({ secret, email }),
      issuer: 'Kuldeep Malviya Portfolio'
    });
  }

  if (p === '/api/admin/bootstrap/complete' && req.method === 'POST') {
    requireBootstrapToken(req);
    const db = dbModule.load();
    if (db.admins.length) throw new HttpError(409, 'An administrator already exists.');
    const body = await readJson(req);
    const pending = db.settings.bootstrap;
    if (!pending || new Date(pending.expiresAt).getTime() < Date.now()) {
      throw new HttpError(400, 'Setup expired. Start the setup again.');
    }
    if (str(body.email, 160).toLowerCase() !== pending.email) throw new HttpError(400, 'Email does not match the setup request.');
    const problems = auth.passwordProblems(body.password);
    if (problems.length) throw new HttpError(422, `Password needs ${problems.join(', ')}.`);
    if (!totp.verifyTotp(pending.secret, body.code)) throw new HttpError(422, 'That authenticator code is not valid.');
    const admin = {
      id: dbModule.uid('adm_'),
      email: pending.email,
      role: 'owner',
      passwordHash: auth.hashPassword(body.password),
      totpSecret: pending.secret,
      mfaEnabled: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      pendingTotpSecret: null
    };
    db.admins.push(admin);
    delete db.settings.bootstrap;
    audit(admin.email, 'admin.bootstrap', 'admin', admin.id);
    const { raw, session } = auth.createSession(req, admin, body.rememberDevice !== false);
    await dbModule.save();
    auth.setSessionCookie(req, res, raw, new Date(session.expiresAt).getTime() - Date.now());
    return sendJson(res, 201, { ok: true, admin: { email: admin.email, mfaEnabled: true } });
  }

  /* --- login --- */
  if (p === '/api/admin/login' && req.method === 'POST') {
    const db = dbModule.load();
    auth.pruneExpired(db);
    const body = await readJson(req);
    const email = str(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const key = auth.attemptKey(email, auth.clientIp(req));
    const lock = auth.lockState(key);
    if (lock.locked) {
      throw new HttpError(429, `Too many attempts. Try again in ${Math.ceil(lock.remaining / 60)} minute(s).`);
    }
    const admin = db.admins.find((a) => a.email.toLowerCase() === email);
    const ok = admin ? auth.verifyPassword(password, admin.passwordHash) : false;
    if (!ok) {
      auth.recordFailure(key);
      await dbModule.save();
      throw new HttpError(401, 'Email or password is incorrect.');
    }
    auth.clearFailures(key);
    if (!admin.mfaEnabled || !admin.totpSecret) {
      await dbModule.save();
      throw new HttpError(403, 'Authenticator MFA is required for this administrator. Use the secure recovery process to restore MFA.');
    }
    {
      const raw = auth.token();
      db.mfaChallenges.push({
        id: dbModule.uid('mfa_'),
        adminId: admin.id,
        tokenHash: auth.sha256(raw),
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + auth.MFA_TTL_MS).toISOString(),
        attempts: 0,
        rememberDevice: body.rememberDevice !== false,
        used: false
      });
      await dbModule.save();
      return sendJson(res, 200, { mfaRequired: true, challenge: raw });
    }
    const { raw, session } = auth.createSession(req, admin, body.rememberDevice !== false);
    admin.lastLoginAt = new Date().toISOString();
    audit(admin.email, 'admin.login', 'admin', admin.id);
    await dbModule.save();
    auth.setSessionCookie(req, res, raw, new Date(session.expiresAt).getTime() - Date.now());
    return sendJson(res, 200, { ok: true, admin: { email: admin.email, mfaEnabled: false } });
  }

  if (p === '/api/admin/login/mfa' && req.method === 'POST') {
    const db = dbModule.load();
    const body = await readJson(req);
    const challengeToken = str(body.challenge, 200);
    const hash = auth.sha256(challengeToken);
    const challenge = db.mfaChallenges.find((c) => c.tokenHash === hash && !c.used);
    if (!challenge || new Date(challenge.expiresAt).getTime() < Date.now()) {
      throw new HttpError(401, 'This sign-in attempt expired. Start again.');
    }
    const admin = db.admins.find((a) => a.id === challenge.adminId);
    if (!admin) throw new HttpError(401, 'This sign-in attempt expired. Start again.');
    if (challenge.attempts >= 5) {
      challenge.used = true;
      await dbModule.save();
      throw new HttpError(429, 'Too many codes entered. Start again.');
    }
    if (!totp.verifyTotp(admin.totpSecret, body.code)) {
      challenge.attempts += 1;
      await dbModule.save();
      throw new HttpError(401, 'That authenticator code is not valid.');
    }
    challenge.used = true;
    const { raw, session } = auth.createSession(req, admin, challenge.rememberDevice !== false);
    admin.lastLoginAt = new Date().toISOString();
    audit(admin.email, 'admin.login', 'admin', admin.id, 'mfa');
    await dbModule.save();
    auth.setSessionCookie(req, res, raw, new Date(session.expiresAt).getTime() - Date.now());
    return sendJson(res, 200, { ok: true, admin: { email: admin.email, mfaEnabled: true } });
  }

  /* --- everything below requires a session --- */
  const found = requireAdminOrThrow(req);
  req.adminEmail = found.admin.email;

  if (p === '/api/admin/session' && req.method === 'GET') {
    await auth.rememberLegacySession(req, res, found);
    return sendJson(res, 200, adminSnapshot(found));
  }

  if (p === '/api/admin/backup' && req.method === 'GET') {
    const backup = createContentBackup(dbModule.load());
    const body = JSON.stringify(backup, null, 2);
    const filename = `km-portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(body);
    return;
  }

  if (p === '/api/admin/backup/restore' && req.method === 'POST') {
    const body = await readJson(req, MAX_UPLOAD_JSON);
    if (!auth.verifyPassword(String(body.currentPassword || ''), found.admin.passwordHash)) throw new HttpError(401, 'Current password is incorrect.');
    if (body.confirmation !== 'RESTORE') throw new HttpError(422, 'Type RESTORE to confirm this replacement.');
    const clean = sanitizeBackup(body.backup);
    const db = dbModule.load();
    const previous = { projects: db.projects, services: db.services, reviews: db.reviews, comments: db.comments, media: db.media, content: db.content, nav: db.nav, seo: db.seo, activity: db.activity };
    Object.assign(db, clean);
    audit(found.admin.email, 'backup.restored', 'site', 'site', `${clean.projects.length} projects, ${clean.services.length} services`);
    try {
      await dbModule.save();
    } catch (error) {
      Object.assign(db, previous);
      throw error;
    }
    return sendJson(res, 200, { ok: true, counts: { projects: clean.projects.length, services: clean.services.length, reviews: clean.reviews.length, comments: clean.comments.length, media: clean.media.length } });
  }

  const revisionRestoreMatch = /^\/api\/admin\/revisions\/([^/]+)\/restore$/.exec(p);
  if (revisionRestoreMatch && req.method === 'POST') {
    const body = await readJson(req);
    if (!auth.verifyPassword(String(body.currentPassword || ''), found.admin.passwordHash)) throw new HttpError(401, 'Current password is incorrect.');
    if (body.confirmation !== 'RESTORE') throw new HttpError(422, 'Type RESTORE to confirm this revision.');
    const db = dbModule.load();
    const revision = (db.settings.revisions || []).find((item) => item.id === revisionRestoreMatch[1]);
    if (!revision || !revision.before) throw new HttpError(404, 'This revision has no earlier version to restore.');
    if (revision.type === 'project') {
      const current = db.projects.find((item) => item.id === revision.entityId);
      if (!current) throw new HttpError(404, 'The project no longer exists.');
      upsertProject(req, revision.before, current.id);
    } else if (revision.type === 'service') {
      const current = db.services.find((item) => item.id === revision.entityId);
      if (!current) throw new HttpError(404, 'The service no longer exists.');
      upsertService(req, revision.before, current.id);
    } else if (revision.type === 'site') {
      const before = { content: cloneValue(db.content), nav: cloneValue(db.nav), seo: cloneValue(db.seo) };
      db.content = cloneValue(revision.before.content);
      db.nav = cloneValue(revision.before.nav);
      db.seo = cloneValue(revision.before.seo);
      recordRevision(found.admin.email, 'site', 'site', 'Restored website settings', before, { content: db.content, nav: db.nav, seo: db.seo });
    } else {
      throw new HttpError(422, 'This revision type cannot be restored.');
    }
    audit(found.admin.email, 'revision.restored', revision.type, revision.entityId, revision.label);
    await dbModule.save();
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/admin/logout' && req.method === 'POST') {
    auth.revokeSession(found.session.id);
    audit(found.admin.email, 'admin.logout', 'admin', found.admin.id);
    await dbModule.save();
    auth.clearSessionCookie(req, res);
    return sendJson(res, 200, { ok: true });
  }

  /* --- projects --- */
  if (p === '/api/admin/projects' && req.method === 'POST') {
    const body = await readJson(req);
    const created = upsertProject(req, body, null);
    await dbModule.save();
    return sendJson(res, 201, { project: created });
  }
  const projectMatch = /^\/api\/admin\/projects\/([^/]+)$/.exec(p);
  if (projectMatch) {
    const id = projectMatch[1];
    const db = dbModule.load();
    const project = db.projects.find((x) => x.id === id);
    if (!project) throw new HttpError(404, 'Project not found.');
    if (req.method === 'PUT') {
      const body = await readJson(req);
      const updated = upsertProject(req, body, id);
      await dbModule.save();
      return sendJson(res, 200, { project: updated });
    }
    if (req.method === 'DELETE') {
      const permanent = String(url.query.permanent || '') === '1';
      if (permanent) {
        db.projects = db.projects.filter((x) => x.id !== id);
        audit(found.admin.email, 'project.deleted', 'project', id, project.slug);
      } else {
        project.archived = true;
        project.updatedAt = new Date().toISOString();
        audit(found.admin.email, 'project.archived', 'project', id, project.slug);
      }
      await dbModule.save();
      return sendJson(res, 200, { ok: true, permanent });
    }
    if (req.method === 'GET') return sendJson(res, 200, { project });
  }

  /* --- services --- */
  if (p === '/api/admin/services' && req.method === 'POST') {
    const body = await readJson(req);
    const created = upsertService(req, body, null);
    await dbModule.save();
    return sendJson(res, 201, { service: created });
  }
  const serviceMatch = /^\/api\/admin\/services\/([^/]+)$/.exec(p);
  if (serviceMatch) {
    const id = serviceMatch[1];
    const db = dbModule.load();
    const service = db.services.find((x) => x.id === id);
    if (!service) throw new HttpError(404, 'Service not found.');
    if (req.method === 'PUT') {
      const body = await readJson(req);
      const updated = upsertService(req, body, id);
      await dbModule.save();
      return sendJson(res, 200, { service: updated });
    }
    if (req.method === 'DELETE') {
      const permanent = String(url.query.permanent || '') === '1';
      if (permanent) {
        db.services = db.services.filter((x) => x.id !== id);
        audit(found.admin.email, 'service.deleted', 'service', id, service.slug);
      } else {
        service.archived = true;
        service.updatedAt = new Date().toISOString();
        audit(found.admin.email, 'service.archived', 'service', id, service.slug);
      }
      await dbModule.save();
      return sendJson(res, 200, { ok: true, permanent });
    }
    if (req.method === 'GET') return sendJson(res, 200, { service });
  }

  /* --- tools --- */
  if (p === '/api/admin/tools' && req.method === 'POST') {
    const body = await readJson(req);
    const created = upsertTool(req, body, null);
    await dbModule.save();
    return sendJson(res, 201, { tool: created });
  }

  if (p === '/api/admin/tools/reorder' && req.method === 'POST') {
    const body = await readJson(req);
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const db = dbModule.load();
    if (!Array.isArray(db.tools)) db.tools = [];
    ids.forEach((id, index) => {
      const t = db.tools.find((item) => item.id === id);
      if (t) t.order = index + 1;
    });
    audit(found.admin.email, 'tools.reordered', 'tools', 'reorder');
    await dbModule.save();
    return sendJson(res, 200, { ok: true, tools: sortByOrder(db.tools) });
  }

  const toolMatch = /^\/api\/admin\/tools\/([^/]+)$/.exec(p);
  if (toolMatch) {
    const id = toolMatch[1];
    const db = dbModule.load();
    if (!Array.isArray(db.tools)) db.tools = [];
    const tool = db.tools.find((x) => x.id === id);
    if (!tool) throw new HttpError(404, 'Tool not found.');
    if (req.method === 'PUT') {
      const body = await readJson(req);
      const updated = upsertTool(req, body, id);
      await dbModule.save();
      return sendJson(res, 200, { tool: updated });
    }
    if (req.method === 'DELETE') {
      const before = cloneValue(tool);
      db.tools = db.tools.filter((t) => t.id !== id);
      recordRevision(req.adminEmail, 'tool', tool.id, tool.name, before, null);
      audit(found.admin.email, 'tool.deleted', 'tool', tool.id, tool.name);
      await dbModule.save();
      return sendJson(res, 200, { ok: true });
    }
    if (req.method === 'GET') return sendJson(res, 200, { tool });
  }

  if (p === '/api/admin/analytics' && req.method === 'GET') {
    const db = dbModule.load();
    const report = buildAnalyticsReport({
      settings: db.settings,
      projects: db.projects || [],
      enquiries: db.enquiries || [],
      range: str(url.query.range || '30d', 12),
      from: str(url.query.from || '', 12),
      to: str(url.query.to || '', 12)
    });
    return sendJson(res, 200, { report, enabled: process.env.ANALYTICS_ENABLED !== 'false' });
  }

  if (p === '/api/admin/analytics/export' && req.method === 'GET') {
    const db = dbModule.load();
    const report = buildAnalyticsReport({
      settings: db.settings,
      projects: db.projects || [],
      enquiries: db.enquiries || [],
      range: str(url.query.range || '30d', 12),
      from: str(url.query.from || '', 12),
      to: str(url.query.to || '', 12)
    });
    const csv = analyticsToCsv(report);
    const fname = `km-analytics-${report.from}-to-${report.to}.csv`;
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Length': Buffer.byteLength(csv),
      'Content-Disposition': `attachment; filename="${fname}"`,
      'Cache-Control': 'no-store'
    });
    res.end(csv);
    return;
  }

  /* --- enquiries --- */
  if (p === '/api/admin/enquiries' && req.method === 'GET') {
    const db = dbModule.load();
    return sendJson(res, 200, { enquiries: db.enquiries || [] });
  }
  if (p === '/api/admin/enquiries' && req.method === 'POST') {
    const body = await readJson(req);
    const name = str(body.name, 100);
    const email = str(body.email, 120);
    const service = str(body.service || 'General Enquiry', 100);
    const budget = str(body.budget || '', 60);
    const message = str(body.message, 5000);
    if (name.length < 2) throw new HttpError(422, 'Please enter the client name (at least 2 characters).');
    if (!EMAIL_RE.test(email)) throw new HttpError(422, 'Please enter a valid client email address.');
    if (message.length < 3) throw new HttpError(422, 'Please enter enquiry details (at least 3 characters).');
    const db = dbModule.load();
    if (!Array.isArray(db.enquiries)) db.enquiries = [];
    const enquiry = {
      id: dbModule.uid('enq_'),
      name,
      email,
      service,
      budget,
      message,
      status: body.status === 'read' || body.status === 'replied' ? body.status : 'unread',
      source: 'admin',
      createdAt: new Date().toISOString()
    };
    db.enquiries.unshift(enquiry);
    audit(found.admin.email, 'enquiry.created', 'enquiry', enquiry.id, enquiry.service);
    await dbModule.mirrorContactEnquiry(enquiry);
    await dbModule.save();
    return sendJson(res, 201, { enquiry });
  }
  if (p === '/api/admin/enquiries/mark-all-read' && req.method === 'POST') {
    const db = dbModule.load();
    let updated = 0;
    (db.enquiries || []).forEach((item) => {
      if ((item.status || 'unread') === 'unread') {
        item.status = 'read';
        updated += 1;
      }
    });
    audit(found.admin.email, 'enquiry.mark_all_read', 'enquiry', 'all', String(updated));
    await dbModule.save();
    return sendJson(res, 200, { ok: true, updated });
  }

  const enquiryMatch = /^\/api\/admin\/enquiries\/([^/]+)$/.exec(p);
  if (enquiryMatch) {
    const id = enquiryMatch[1];
    const db = dbModule.load();
    if (!Array.isArray(db.enquiries)) db.enquiries = [];
    const enq = db.enquiries.find((x) => x.id === id);
    if (!enq) throw new HttpError(404, 'Enquiry not found.');
    if (req.method === 'PATCH') {
      const body = await readJson(req);
      if (body.status && ['unread', 'read', 'replied', 'archived'].includes(body.status)) {
        enq.status = body.status;
        if (body.status === 'replied') enq.repliedAt = new Date().toISOString();
      }
      audit(found.admin.email, 'enquiry.updated', 'enquiry', id, enq.status);
      await dbModule.save();
      return sendJson(res, 200, { enquiry: enq });
    }
    if (req.method === 'DELETE') {
      db.enquiries = db.enquiries.filter((x) => x.id !== id);
      audit(found.admin.email, 'enquiry.deleted', 'enquiry', id);
      await dbModule.save();
      return sendJson(res, 200, { ok: true });
    }
  }

  /* --- reviews --- */
  if (p === '/api/admin/reviews' && req.method === 'POST') {
    const body = await readJson(req);
    const db = dbModule.load();
    const projectSlug = slugify(body.projectSlug);
    const project = db.projects.find((item) => item.slug === projectSlug && item.status === 'published' && !item.archived);
    if (!project) throw new HttpError(422, 'Choose a published project for this review.');
    const displayName = str(body.displayName, 40);
    const text = str(body.text, 1200);
    const rating = Number(body.rating);
    if (displayName.length < 2) throw new HttpError(422, 'Enter a customer name with at least 2 characters.');
    if (text.length < 3) throw new HttpError(422, 'Write a review with at least 3 characters.');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(422, 'Choose a rating from 1 to 5.');
    if (body.consent !== true) throw new HttpError(422, 'Confirm the customer has agreed to public display.');
    const now = new Date().toISOString();
    const status = body.publishImmediately === true ? 'approved' : 'pending';
    const review = {
      id: dbModule.uid('rev_'), projectSlug: project.slug, projectTitle: project.title,
      displayName, rating, text, consent: true, status, createdAt: now, updatedAt: now,
      approvedAt: status === 'approved' ? now : null,
      moderatedAt: status === 'approved' ? now : null,
      moderatedBy: status === 'approved' ? found.admin.email : null
    };
    db.reviews.unshift(review);
    audit(found.admin.email, 'review.created', 'review', review.id, project.slug);
    await dbModule.save();
    return sendJson(res, 201, { review });
  }
  const reviewStatusMatch = /^\/api\/admin\/reviews\/([^/]+)\/status$/.exec(p);
  if (reviewStatusMatch && req.method === 'POST') {
    const db = dbModule.load();
    const review = db.reviews.find((r) => r.id === reviewStatusMatch[1]);
    if (!review) throw new HttpError(404, 'Review not found.');
    const body = await readJson(req);
    const status = ['pending', 'approved', 'rejected', 'hidden'].includes(body.status) ? body.status : null;
    if (!status) throw new HttpError(422, 'Unknown review status.');
    review.status = status;
    review.updatedAt = new Date().toISOString();
    review.moderatedAt = review.updatedAt;
    review.moderatedBy = found.admin.email;
    if (status === 'approved') review.approvedAt = review.updatedAt;
    audit(found.admin.email, `review.${status}`, 'review', review.id, review.projectSlug);
    await dbModule.save();
    return sendJson(res, 200, { review });
  }
  const commentStatusMatch = /^\/api\/admin\/comments\/([^/]+)\/status$/.exec(p);
  if (commentStatusMatch && req.method === 'POST') {
    const db = dbModule.load();
    const comment = db.comments.find((entry) => entry.id === commentStatusMatch[1]);
    if (!comment) throw new HttpError(404, 'Comment not found.');
    const body = await readJson(req);
    const status = ['pending', 'approved', 'rejected', 'hidden'].includes(body.status) ? body.status : null;
    if (!status) throw new HttpError(422, 'Unknown comment status.');
    comment.status = status;
    comment.updatedAt = new Date().toISOString();
    comment.moderatedAt = comment.updatedAt;
    comment.moderatedBy = found.admin.email;
    if (status === 'approved') comment.approvedAt = comment.updatedAt;
    audit(found.admin.email, `comment.${status}`, 'comment', comment.id, comment.projectSlug);
    await dbModule.save();
    return sendJson(res, 200, { comment });
  }
  const commentMatch = /^\/api\/admin\/comments\/([^/]+)$/.exec(p);
  if (commentMatch && req.method === 'DELETE') {
    const db = dbModule.load();
    const comment = db.comments.find((entry) => entry.id === commentMatch[1]);
    if (!comment) throw new HttpError(404, 'Comment not found.');
    db.comments = db.comments.filter((entry) => entry.id !== comment.id);
    audit(found.admin.email, 'comment.deleted', 'comment', comment.id, comment.projectSlug);
    await dbModule.save();
    return sendJson(res, 200, { ok: true });
  }
  if (commentMatch && req.method === 'PUT') {
    const db = dbModule.load();
    const comment = db.comments.find((entry) => entry.id === commentMatch[1]);
    if (!comment) throw new HttpError(404, 'Comment not found.');
    const body = await readJson(req);
    const reply = str(body.reply, 1000);
    comment.reply = reply;
    comment.updatedAt = new Date().toISOString();
    audit(found.admin.email, 'comment.replied', 'comment', comment.id, comment.projectSlug);
    await dbModule.save();
    return sendJson(res, 200, { comment });
  }
  const reviewMatch = /^\/api\/admin\/reviews\/([^/]+)$/.exec(p);
  if (reviewMatch) {
    const db = dbModule.load();
    const review = db.reviews.find((r) => r.id === reviewMatch[1]);
    if (!review) throw new HttpError(404, 'Review not found.');
    if (req.method === 'PUT') {
      const body = await readJson(req);
      if (body.displayName !== undefined) {
        const name = str(body.displayName, 40);
        if (name.length < 2) throw new HttpError(422, 'Display name must be at least 2 characters.');
        if (/@[^\s@]+\.[^\s@]{2,}/.test(name)) throw new HttpError(422, 'Display names cannot contain email addresses.');
        review.displayName = name;
      }
      if (body.text !== undefined) {
        const text = str(body.text, 1200);
        if (text.length < 10) throw new HttpError(422, 'Review text must be at least 10 characters.');
        review.text = text;
      }
      if (body.rating !== undefined) {
        const rating = Math.round(Number(body.rating));
        if (!(rating >= 1 && rating <= 5)) throw new HttpError(422, 'Rating must be 1 to 5.');
        review.rating = rating;
      }
      review.updatedAt = new Date().toISOString();
      review.editedBy = found.admin.email;
      audit(found.admin.email, 'review.edited', 'review', review.id, review.projectSlug);
      await dbModule.save();
      return sendJson(res, 200, { review });
    }
    if (req.method === 'DELETE') {
      db.reviews = db.reviews.filter((r) => r.id !== review.id);
      audit(found.admin.email, 'review.deleted', 'review', review.id, review.projectSlug);
      await dbModule.save();
      return sendJson(res, 200, { ok: true });
    }
  }

  /* --- content / nav / seo --- */
  if (p === '/api/admin/content' && req.method === 'PUT') {
    const db = dbModule.load();
    const body = await readJson(req);
    const before = { content: cloneValue(db.content), nav: cloneValue(db.nav), seo: cloneValue(db.seo) };
    db.content = normalizeContent(body.content || body);
    if (body.nav) db.nav = normalizeNav(body.nav);
    if (body.seo) db.seo = normalizeSeo(body.seo);
    recordRevision(found.admin.email, 'site', 'site', 'Website content, navigation, and SEO', before, { content: db.content, nav: db.nav, seo: db.seo });
    audit(found.admin.email, 'content.updated', 'site', 'site');
    await dbModule.save();
    return sendJson(res, 200, { content: db.content, nav: db.nav, seo: db.seo });
  }

  /* --- media --- */
  if (p === '/api/admin/media' && req.method === 'POST') {
    const db = dbModule.load();
    const body = await readJson(req, MAX_UPLOAD_JSON);
    const { buffer, ext, mime } = decodeUpload(body);
    const { filename, url } = writeUpload(buffer, ext);
    const item = {
      id: dbModule.uid('med_'),
      filename,
      url,
      mime,
      size: buffer.length,
      alt: str(body.alt, 200),
      collection: str(body.collection, 48),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    db.media.unshift(item);
    audit(found.admin.email, 'media.uploaded', 'media', item.id, filename);
    await dbModule.save();
    return sendJson(res, 201, { media: item });
  }
  if (p === '/api/admin/media/upload-url' && req.method === 'POST') {
    const body = await readJson(req, 16 * 1024);
    const upload = await mediaStorage.createUpload({
      adminId: found.admin.id,
      mimeType: body.mimeType,
      size: body.size
    });
    return sendJson(res, 201, {
      id: upload.id,
      path: upload.path,
      uploadUrl: upload.uploadUrl,
      mime: upload.mime,
      size: upload.size,
      kind: upload.kind,
      expiresAt: upload.expiresAt
    });
  }
  if (p === '/api/admin/media/upload-direct' && req.method === 'POST') {
    const body = await readJson(req, 15 * 1024 * 1024);
    if (!body.dataUrl || typeof body.dataUrl !== 'string') {
      throw new HttpError(422, 'File data is required.');
    }
    const match = /^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,(.*)$/s.exec(body.dataUrl);
    if (!match) throw new HttpError(422, 'Invalid file encoding.');
    const mime = (match[1] || 'application/octet-stream').toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    const uploaded = await mediaStorage.uploadDirect({
      adminId: found.admin.id,
      mimeType: mime,
      filename: str(body.filename, 180),
      buffer
    });
    const item = {
      id: dbModule.uid('med_'),
      filename: str(body.filename, 180) || `${uploaded.id}.${uploaded.mime.split('/')[1]}`,
      url: uploaded.url,
      storagePath: uploaded.path,
      mime: uploaded.mime,
      kind: uploaded.kind,
      size: uploaded.size,
      playback: uploaded.kind === 'video' ? normalizePlayback(defaultVideoPlayback()) : null,
      alt: str(body.alt, 200),
      collection: str(body.collection, 48),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const db = dbModule.load();
    db.media.unshift(item);
    audit(found.admin.email, 'media.uploaded', 'media', item.id, `${item.kind}:${item.filename}`);
    await dbModule.save();
    return sendJson(res, 201, { media: item });
  }
  if (p === '/api/admin/media/complete' && req.method === 'POST') {
    const body = await readJson(req, 16 * 1024);
    const verified = await mediaStorage.verifyUpload({
      adminId: found.admin.id,
      id: str(body.id, 64),
      path: str(body.path, 240),
      mime: str(body.mime, 120),
      size: body.size
    });
    const item = {
      id: dbModule.uid('med_'),
      filename: str(body.filename, 180) || `${body.id}.${verified.mime.split('/')[1]}`,
      url: verified.url,
      storagePath: verified.path,
      mime: verified.mime,
      kind: verified.kind,
      size: verified.size,
      playback: verified.kind === 'video' ? normalizePlayback(defaultVideoPlayback()) : null,
      alt: str(body.alt, 200),
      collection: str(body.collection, 48),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const db = dbModule.load();
    db.media.unshift(item);
    audit(found.admin.email, 'media.uploaded', 'media', item.id, `${item.kind}:${item.filename}`);
    await dbModule.save();
    return sendJson(res, 201, { media: item });
  }
  if (p === '/api/admin/media/reorder' && req.method === 'POST') {
    const body = await readJson(req);
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const db = dbModule.load();
    if (!Array.isArray(db.media)) db.media = [];
    db.media = reorderMediaList(db.media, ids);
    audit(found.admin.email, 'media.reordered', 'media', 'reorder', `${ids.length} items`);
    await dbModule.save();
    return sendJson(res, 200, { ok: true, media: db.media });
  }

  if (p === '/api/admin/media/bulk-update' && req.method === 'POST') {
    const body = await readJson(req);
    const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map((id) => str(id, 80)).filter(Boolean))];
    if (!ids.length || ids.length > 200) throw new HttpError(422, 'Select between 1 and 200 media items.');
    if (body.collection === undefined && body.alt === undefined) throw new HttpError(422, 'Provide collection or alt text to update.');
    const db = dbModule.load();
    const idSet = new Set(ids);
    let updatedCount = 0;
    const now = new Date().toISOString();
    (db.media || []).forEach((item) => {
      if (!idSet.has(item.id)) return;
      if (body.collection !== undefined) item.collection = str(body.collection, 48);
      if (body.alt !== undefined) item.alt = str(body.alt, 200);
      item.updatedAt = now;
      updatedCount += 1;
    });
    if (!updatedCount) throw new HttpError(404, 'No matching media items found.');
    audit(found.admin.email, 'media.bulk_updated', 'media', 'bulk', `${updatedCount} items`);
    await dbModule.save();
    return sendJson(res, 200, { ok: true, updatedCount });
  }

  if (p === '/api/admin/media/bulk-delete' && req.method === 'POST') {
    const body = await readJson(req);
    const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map((id) => str(id, 80)).filter(Boolean))];
    if (!ids.length || ids.length > 200) throw new HttpError(422, 'Select between 1 and 200 media items.');
    const db = dbModule.load();
    const idSet = new Set(ids);
    const targets = (db.media || []).filter((m) => idSet.has(m.id));
    if (!targets.length) throw new HttpError(404, 'No matching media items found.');
    let removedFromCount = 0;
    targets.forEach((item) => {
      removedFromCount += removeUrlEverywhere(item.url).length;
    });
    db.media = (db.media || []).filter((m) => !idSet.has(m.id));
    await Promise.allSettled(targets.map((item) => (
      item.storagePath ? mediaStorage.deleteObject(item.storagePath) : Promise.resolve()
    )));
    targets.forEach((item) => deleteUploadFile(item.url));
    audit(found.admin.email, 'media.bulk_deleted', 'media', 'bulk', `${targets.length} items`);
    await dbModule.save();
    return sendJson(res, 200, { ok: true, deletedCount: targets.length, removedFromCount });
  }

  const mediaMatch = /^\/api\/admin\/media\/([^/]+)$/.exec(p);
  if (mediaMatch) {
    const db = dbModule.load();
    const item = db.media.find((m) => m.id === mediaMatch[1]);
    if (!item) throw new HttpError(404, 'Media item not found.');
    if (req.method === 'PUT') {
      const body = await readJson(req, MAX_UPLOAD_JSON);
      if (body.alt !== undefined) item.alt = str(body.alt, 200);
      if (body.collection !== undefined) item.collection = str(body.collection, 48);
      if (body.playback !== undefined) {
        if ((item.kind || '').toLowerCase() !== 'video') throw new HttpError(422, 'Playback settings are only available for videos.');
        const playback = body.playback && typeof body.playback === 'object' ? body.playback : {};
        if (playback.playbackRate !== undefined && ![0.5, 0.75, 1, 1.25, 1.5, 2].includes(Number(playback.playbackRate))) throw new HttpError(422, 'Choose a supported playback speed.');
        item.playback = normalizePlayback(playback);
        (db.projects || []).forEach((proj) => {
          if (proj.cover === item.url) {
            proj.coverKind = 'video';
            proj.coverPlayback = item.playback;
          }
          (proj.gallery || []).forEach((entry, idx) => {
            if (entry && typeof entry === 'object' && entry.url === item.url) {
              entry.kind = 'video';
              entry.playback = item.playback;
            } else if (typeof entry === 'string' && entry === item.url) {
              proj.gallery[idx] = { url: item.url, alt: item.alt || '', kind: 'video', playback: item.playback };
            }
          });
        });
      }
      if (body.replacementMediaId) {
        const replacement = db.media.find((candidate) => candidate.id === str(body.replacementMediaId, 80));
        if (!replacement || replacement.id === item.id) throw new HttpError(404, 'Replacement media item not found.');
        const currentKind = item.kind || (String(item.mime || '').startsWith('video/') ? 'video' : 'image');
        const replacementKind = replacement.kind || (String(replacement.mime || '').startsWith('video/') ? 'video' : 'image');
        if (currentKind !== replacementKind) throw new HttpError(422, 'Replace media with a file of the same type.');
        const oldStoragePath = item.storagePath;
        const oldUrl = item.url;
        Object.assign(item, {
          filename: replacement.filename,
          url: replacement.url,
          storagePath: replacement.storagePath || '',
          mime: replacement.mime,
          kind: replacementKind,
          size: replacement.size,
          collection: replacement.collection || item.collection || '',
          playback: replacement.playback || null,
          updatedAt: new Date().toISOString()
        });
        db.media = db.media.filter((candidate) => candidate.id !== replacement.id);
        replaceUrlEverywhere(oldUrl, item.url, { kind: item.kind, playback: item.playback });
        audit(found.admin.email, 'media.replaced', 'media', item.id, item.filename);
        await dbModule.save();
        if (oldStoragePath) await mediaStorage.deleteObject(oldStoragePath).catch(() => {});
        deleteUploadFile(oldUrl);
        return sendJson(res, 200, { media: item });
      }
      if (body.dataUrl) {
        const { buffer, ext, mime } = decodeUpload(body);
        const oldUrl = item.url;
        const { filename, url } = writeUpload(buffer, ext);
        item.filename = filename;
        item.url = url;
        item.mime = mime;
        item.size = buffer.length;
        replaceUrlEverywhere(oldUrl, url);
        deleteUploadFile(oldUrl);
      }
      item.updatedAt = new Date().toISOString();
      audit(found.admin.email, 'media.updated', 'media', item.id, item.filename);
      await dbModule.save();
      return sendJson(res, 200, { media: item });
    }
    if (req.method === 'DELETE') {
      const removedRefs = removeUrlEverywhere(item.url);
      if (item.storagePath) await mediaStorage.deleteObject(item.storagePath).catch(() => {});
      db.media = db.media.filter((m) => m.id !== item.id);
      deleteUploadFile(item.url);
      audit(found.admin.email, 'media.deleted', 'media', item.id, item.filename);
      await dbModule.save();
      return sendJson(res, 200, { ok: true, removedFrom: removedRefs });
    }
  }

  /* --- account security --- */
  if (p === '/api/admin/account/password' && req.method === 'POST') {
    const db = dbModule.load();
    const body = await readJson(req);
    if (!auth.verifyPassword(String(body.currentPassword || ''), found.admin.passwordHash)) {
      throw new HttpError(401, 'Current password is incorrect.');
    }
    const problems = auth.passwordProblems(body.newPassword);
    if (problems.length) throw new HttpError(422, `Password needs ${problems.join(', ')}.`);
    if (body.newPassword === body.currentPassword) throw new HttpError(422, 'Choose a password you have not used before.');
    found.admin.passwordHash = auth.hashPassword(body.newPassword);
    found.admin.updatedAt = new Date().toISOString();
    db.sessions = db.sessions.filter((s) => s.adminId !== found.admin.id || s.id === found.session.id);
    audit(found.admin.email, 'account.password_changed', 'admin', found.admin.id);
    await dbModule.save();
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/admin/account/mfa/start' && req.method === 'POST') {
    const db = dbModule.load();
    const body = await readJson(req);
    if (!auth.verifyPassword(String(body.currentPassword || ''), found.admin.passwordHash)) {
      throw new HttpError(401, 'Current password is incorrect.');
    }
    const secret = totp.generateSecret();
    found.admin.pendingTotpSecret = secret;
    await dbModule.save();
    return sendJson(res, 200, {
      secret,
      otpauthUri: totp.otpauthUri({ secret, email: found.admin.email })
    });
  }

  if (p === '/api/admin/account/mfa/confirm' && req.method === 'POST') {
    const db = dbModule.load();
    const body = await readJson(req);
    if (!auth.verifyPassword(String(body.currentPassword || ''), found.admin.passwordHash)) {
      throw new HttpError(401, 'Current password is incorrect.');
    }
    if (!found.admin.pendingTotpSecret) throw new HttpError(400, 'Start the authenticator reset first.');
    if (!totp.verifyTotp(found.admin.pendingTotpSecret, body.code)) {
      throw new HttpError(422, 'That authenticator code is not valid.');
    }
    found.admin.totpSecret = found.admin.pendingTotpSecret;
    found.admin.pendingTotpSecret = null;
    found.admin.mfaEnabled = true;
    found.admin.updatedAt = new Date().toISOString();
    db.sessions = db.sessions.filter((s) => s.adminId !== found.admin.id || s.id === found.session.id);
    audit(found.admin.email, 'account.mfa_rotated', 'admin', found.admin.id);
    await dbModule.save();
    return sendJson(res, 200, { ok: true });
  }

  const sessionMatch = /^\/api\/admin\/sessions\/([^/]+)\/revoke$/.exec(p);
  if (sessionMatch && req.method === 'POST') {
    const db = dbModule.load();
    const target = db.sessions.find((s) => s.id === sessionMatch[1]);
    if (!target || target.adminId !== found.admin.id) throw new HttpError(404, 'Session not found.');
    if (target.id === found.session.id) throw new HttpError(400, 'Use sign out to end the current session.');
    auth.revokeSession(target.id);
    audit(found.admin.email, 'account.session_revoked', 'admin', found.admin.id, target.id);
    await dbModule.save();
    return sendJson(res, 200, { ok: true });
  }

  throw new HttpError(404, 'Unknown admin endpoint.');
}

/* ------------------------------- dispatcher ------------------------------ */

async function handleApi(req, res, url) {
  try {
    req.query = url.query || {};
    if (url.pathname.startsWith('/api/admin/')) {
      if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) {
        throw new HttpError(405, 'Method not allowed.');
      }
      if (req.method !== 'GET' && !auth.isSameOrigin(req)) {
        throw new HttpError(403, 'Cross-origin requests are not allowed.');
      }
      return await handleAdminApi(req, res, url);
    }

    if (url.pathname === '/api/site' && req.method === 'GET') {
      return sendJson(res, 200, sitePayload());
    }

    const projectMatch = /^\/api\/projects\/([a-z0-9-]+)$/.exec(url.pathname);
    if (projectMatch && req.method === 'GET') {
      return sendJson(res, 200, projectPayload(req, projectMatch[1]));
    }

    const serviceMatch = /^\/api\/services\/([a-z0-9-]+)$/.exec(url.pathname);
    if (serviceMatch && req.method === 'GET') {
      return sendJson(res, 200, servicePayload(req, serviceMatch[1]));
    }

    if (url.pathname === '/api/reviews' && req.method === 'GET') {
      const approved = dbModule.load().reviews
        .filter((review) => review.status === 'approved')
        .sort((a, b) => new Date(b.approvedAt || b.createdAt) - new Date(a.approvedAt || a.createdAt))
        .map(publicReview);
      return sendJson(res, 200, { reviews: approved, rating: ratingSummary(approved) });
    }

    if (url.pathname === '/api/comments' && req.method === 'GET') {
      return sendJson(res, 200, { comments: approvedComments() });
    }

    if (url.pathname === '/api/analytics/event' && req.method === 'POST') {
      if (!auth.isSameOrigin(req)) throw new HttpError(403, 'Cross-origin requests are not allowed.');
      const body = await readJson(req, 2048);
      const result = await trackPublicEvent(req, body);
      return sendJson(res, 202, result);
    }

    if (url.pathname === '/api/reviews' && req.method === 'POST') {
      if (!auth.isSameOrigin(req)) throw new HttpError(403, 'Cross-origin requests are not allowed.');
      const body = await readJson(req, 32 * 1024);
      const result = await runPublicMutationWithRetry(() => submitReview(req, body));
      return sendJson(res, 201, result);
    }

    if (url.pathname === '/api/comments' && req.method === 'POST') {
      if (!auth.isSameOrigin(req)) throw new HttpError(403, 'Cross-origin requests are not allowed.');
      const body = await readJson(req, 32 * 1024);
      const result = await runPublicMutationWithRetry(() => submitComment(req, body));
      return sendJson(res, 201, result);
    }

    if (url.pathname === '/api/contact' && req.method === 'POST') {
      if (!auth.isSameOrigin(req)) throw new HttpError(403, 'Cross-origin requests are not allowed.');
      const body = await readJson(req, 32 * 1024);
      const result = await runPublicMutationWithRetry(() => submitContactEnquiry(req, body));
      const { _enquiry: savedEnquiry, ...publicResult } = result;
      if (savedEnquiry) await dbModule.mirrorContactEnquiry(savedEnquiry).catch(() => false);
      return sendJson(res, 201, publicResult);
    }

    console.warn('[api 404] Unmatched API endpoint:', req.method, url.pathname, 'query:', url.query);
    throw new HttpError(404, 'API endpoint not found.');
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) console.error('[api]', err);
    if (res.headersSent) return;
    sendJson(res, status, {
      error: status >= 500 ? 'Something went wrong on the server.' : err.message,
      ...(err.extra || {})
    });
  }
}

module.exports = { handleApi, HttpError, UPLOAD_DIR, MAX_UPLOAD_JSON, analyticsSummary, sanitizeBackup, ipHash, reorderMediaList };

