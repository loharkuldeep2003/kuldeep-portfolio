'use strict';

const { isDeepStrictEqual } = require('util');

const TABLE = 'km_portfolio_state';
const ROW_ID = 1;
const clone = value => JSON.parse(JSON.stringify(value));

function problem(message, status = 503) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function connect() {
  const rawUrl = String(process.env.SUPABASE_URL || '').trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();
  if (!rawUrl) throw problem('Set SUPABASE_URL before connecting to Supabase.');
  if (!key) throw problem('Set SUPABASE_SERVICE_ROLE_KEY in the server environment before connecting to Supabase.');

  let baseUrl;
  try { baseUrl = new URL(rawUrl); }
  catch { throw problem('SUPABASE_URL must be a valid project URL.'); }
  if (!['https:', 'http:'].includes(baseUrl.protocol) || (baseUrl.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(baseUrl.hostname))) {
    throw problem('SUPABASE_URL must use HTTPS (HTTP is allowed for local Supabase only).');
  }
  // Accept current secret keys or legacy service_role JWTs; reject anon/browser keys.
  let legacyRole = '';
  const jwtParts = key.split('.');
  if (jwtParts.length === 3) {
    try { legacyRole = JSON.parse(Buffer.from(jwtParts[1], 'base64url').toString('utf8')).role || ''; }
    catch {}
  }
  if (!key.startsWith('sb_secret_') && legacyRole !== 'service_role') {
    throw problem('Use a Supabase secret key on the server, never a publishable/anon key.');
  }

  return new SupabaseStore(baseUrl, key);
}

class SupabaseStore {
  constructor(baseUrl, key) {
    this.baseUrl = baseUrl;
    this.key = key;
    this.revision = null;
    this.baseline = null;
  }

  async request(method, query, body) {
    const url = new URL(`/rest/v1/${TABLE}`, this.baseUrl);
    if (query) url.search = query;
    let response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          apikey: this.key,
          // Current sb_secret_ keys are not JWTs and belong in apikey only.
          // Legacy service_role JWT keys still need the Authorization header.
          ...(!this.key.startsWith('sb_secret_') ? { Authorization: `Bearer ${this.key}` } : {}),
          Accept: 'application/json',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(method === 'POST' ? { Prefer: 'return=representation' } : {}),
          ...(method === 'PATCH' ? { Prefer: 'return=representation' } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000)
      });
    } catch {
      throw problem('Could not reach Supabase. Check the project URL and network connection.');
    }
    const text = await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); }
      catch { throw problem('Supabase returned an unreadable response.'); }
    }
    if (!response.ok) {
      const status = response.status === 401 || response.status === 403 ? 503 : response.status;
      const hint = response.status === 404 || response.status === 406
        ? 'Run the one-time SQL in supabase/setup.sql, then initialize the database.'
        : 'Check the Supabase table, grants, and server-only key configuration.';
      throw problem(`Supabase request failed (${response.status}). ${hint}`, status);
    }
    return data;
  }

  async readRow() {
    const rows = await this.request('GET', `id=eq.${ROW_ID}&select=payload,revision`);
    if (!Array.isArray(rows) || !rows.length) {
      throw problem('Supabase portfolio data is not initialized. Run the setup and migration steps in SUPABASE_VERCEL_SETUP.md.');
    }
    return rows[0];
  }

  async load() {
    const row = await this.readRow();
    if (!row.payload || typeof row.payload !== 'object' || Array.isArray(row.payload)) {
      throw problem('Supabase portfolio data is invalid. Restore it before serving the site.');
    }
    this.revision = Number(row.revision);
    this.baseline = clone(row.payload);
    return clone(row.payload);
  }

  async refreshNeeded() {
    if (this.revision === null) return true;
    const rows = await this.request('GET', `id=eq.${ROW_ID}&select=revision`);
    if (!Array.isArray(rows) || !rows.length) throw problem('Supabase portfolio state row is missing.');
    return Number(rows[0].revision) !== this.revision;
  }

  async save(data) {
    if (this.revision === null || !this.baseline) throw problem('Supabase state is not initialized.');
    if (isDeepStrictEqual(data, this.baseline)) return;
    const payload = clone(data);
    if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > 5 * 1024 * 1024) {
      throw problem('Portfolio data exceeds the safe 5 MB Supabase state limit.', 422);
    }

    const expected = this.revision;
    const rows = await this.request(
      'PATCH',
      `id=eq.${ROW_ID}&revision=eq.${expected}`,
      { payload, revision: expected + 1, updated_at: new Date().toISOString() }
    );
    if (!Array.isArray(rows) || !rows.length) {
      this.revision = null;
      throw problem('Content changed in another server session. Refresh and try again.', 409);
    }
    this.baseline = payload;
    this.revision = expected + 1;
  }
}

module.exports = { connect, SupabaseStore, TABLE };
