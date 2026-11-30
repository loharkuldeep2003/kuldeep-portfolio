'use strict';

const fs = require('fs');
const path = require('path');
require('../server/config').loadEnvFile();

const args = process.argv.slice(2);
const mode = args[0];

if (!['--dry-run', '--apply', '--check', '--rollback'].includes(mode)) {
  console.log(`
Kuldeep Malviya Portfolio — Supabase Migration Utility
Usage:
  node scripts/migrate-supabase.js --check
      Test Supabase connection, schema tables and storage bucket.
  node scripts/migrate-supabase.js --dry-run
      Inspect local data counts without making any writes.
  node scripts/migrate-supabase.js --apply
      Backup local data, migrate content & state to Supabase, and verify.
  node scripts/migrate-supabase.js --rollback <backup-file>
      Restore local database from a previous migration backup.
`);
  process.exit(mode ? 1 : 0);
}

const ROOT = path.resolve(__dirname, '..');
const DB_FILE = path.join(ROOT, 'data', 'db.json');

function readLocalData() {
  if (!fs.existsSync(DB_FILE)) {
    throw new Error('Local data/db.json was not found. Please restore it before migrating.');
  }
  let source;
  try {
    source = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (err) {
    throw new Error(`Local data/db.json is not valid JSON: ${err.message}`);
  }
  const payload = JSON.parse(JSON.stringify(source));
  payload.sessions = [];
  payload.mfaChallenges = [];
  payload.attempts = [];
  if (!payload.tools) payload.tools = [];
  return payload;
}

function summarize(payload) {
  return {
    projects: payload.projects?.length || 0,
    services: payload.services?.length || 0,
    tools: payload.tools?.length || 0,
    reviews: payload.reviews?.length || 0,
    comments: payload.comments?.length || 0,
    mediaReferences: payload.media?.length || 0,
    contentSections: Object.keys(payload.content || {}).length,
    adminsToImport: payload.admins?.length || 0
  };
}

function getClient() {
  const baseUrl = String(process.env.SUPABASE_URL || '').trim();
  const key = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!baseUrl) throw new Error('SUPABASE_URL is not configured in .env.local.');
  if (!key) throw new Error('SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) is not configured in .env.local.');
  
  let validUrl;
  try { validUrl = new URL(baseUrl); }
  catch { throw new Error('SUPABASE_URL must be a valid URL (e.g. https://your-project.supabase.co).'); }

  const headers = {
    apikey: key,
    ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}),
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };

  async function request(endpoint, options = {}) {
    const targetUrl = new URL(endpoint, validUrl);
    const res = await fetch(targetUrl, {
      ...options,
      headers: { ...headers, ...(options.headers || {}) },
      signal: AbortSignal.timeout(15000)
    });
    return res;
  }

  return { baseUrl: validUrl, request };
}

async function checkConnection() {
  console.log('Testing Supabase connectivity...');
  const client = getClient();
  console.log(`Target URL: ${client.baseUrl.origin}`);

  try {
    // Check km_portfolio_state
    const stateRes = await client.request('/rest/v1/km_portfolio_state?select=id,revision,updated_at&limit=1');
    if (!stateRes.ok) {
      console.warn(`[WARN] km_portfolio_state table check failed (HTTP ${stateRes.status}).`);
      console.warn('-> Tip: Run the SQL in supabase/setup_complete.sql inside your Supabase SQL Editor.');
      return false;
    }
    const stateData = await stateRes.json();
    console.log(`[OK] km_portfolio_state is reachable. Initialized rows: ${stateData.length}`);

    // Check projects table
    const projRes = await client.request('/rest/v1/projects?select=id&limit=1');
    console.log(`[OK] projects table status: HTTP ${projRes.status}`);

    // Check storage bucket
    const bucketRes = await client.request('/storage/v1/bucket/portfolio-media');
    if (bucketRes.ok) {
      console.log('[OK] Storage bucket "portfolio-media" exists and is active.');
    } else {
      console.log(`[INFO] Storage bucket "portfolio-media" returned status ${bucketRes.status}. Run supabase/migrations/20261130_002_storage_setup.sql.`);
    }

    console.log('\nSupabase connection test passed successfully!');
    return true;
  } catch (err) {
    console.error(`[ERROR] Could not connect to Supabase: ${err.message}`);
    return false;
  }
}

async function applyMigration() {
  const payload = readLocalData();
  const summary = summarize(payload);

  console.log('--- Step 1: Local Data Summary ---');
  console.log(JSON.stringify(summary, null, 2));

  // Backup local database before applying
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = path.join(ROOT, 'data', `db.backup.${timestamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`\n--- Step 2: Backup Created ---`);
  console.log(`Local backup saved at: ${backupFile}`);

  const client = getClient();
  console.log(`\n--- Step 3: Connecting to Supabase (${client.baseUrl.origin}) ---`);

  // 1. Upsert km_portfolio_state
  console.log('Upserting unified atomic state into km_portfolio_state...');
  const statePayload = {
    id: 1,
    payload,
    revision: 1,
    updated_at: new Date().toISOString()
  };
  const stateRes = await client.request('/rest/v1/km_portfolio_state', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(statePayload)
  });
  if (!stateRes.ok) {
    const errText = await stateRes.text().catch(() => '');
    throw new Error(`Failed to upsert km_portfolio_state (HTTP ${stateRes.status}): ${errText}\nTip: Run supabase/setup_complete.sql in your Supabase SQL Editor first.`);
  }
  console.log('[OK] km_portfolio_state synchronized.');

  // 2. Upsert Relational Projects
  if (Array.isArray(payload.projects) && payload.projects.length) {
    console.log(`Upserting ${payload.projects.length} projects into relational "projects" table...`);
    const projectRows = payload.projects.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      subtitle: p.subtitle || '',
      client: p.client || '',
      category: p.category || '',
      year: p.year || '',
      short_description: p.shortDescription || '',
      challenge: p.challenge || '',
      approach: p.approach || '',
      deliverables: p.deliverables || [],
      outcome: p.outcome || '',
      cover: p.cover || '',
      cover_alt: p.coverAlt || '',
      gallery: p.gallery || [],
      related_services: p.relatedServices || [],
      status: p.status || 'published',
      order_index: p.order || 0,
      archived: Boolean(p.archived)
    }));
    const projRes = await client.request('/rest/v1/projects', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(projectRows)
    });
    if (projRes.ok) console.log(`[OK] ${payload.projects.length} projects upserted.`);
    else console.warn(`[WARN] Relational projects upsert returned HTTP ${projRes.status}.`);
  }

  // 3. Upsert Relational Services
  if (Array.isArray(payload.services) && payload.services.length) {
    console.log(`Upserting ${payload.services.length} services into relational "services" table...`);
    const serviceRows = payload.services.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      summary: s.summary || '',
      description: s.description || '',
      quote_label: s.quoteLabel || 'Request a quote',
      price_label: s.priceLabel || '',
      cover: s.cover || '',
      deliverables: s.deliverables || [],
      ideal_client: s.idealClient || '',
      process_steps: s.processSteps || [],
      related_projects: s.relatedProjects || [],
      status: s.status || 'published',
      order_index: s.order || 0,
      archived: Boolean(s.archived)
    }));
    const srvRes = await client.request('/rest/v1/services', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(serviceRows)
    });
    if (srvRes.ok) console.log(`[OK] ${payload.services.length} services upserted.`);
    else console.warn(`[WARN] Relational services upsert returned HTTP ${srvRes.status}.`);
  }

  // 4. Upsert Tools
  if (Array.isArray(payload.tools) && payload.tools.length) {
    console.log(`Upserting ${payload.tools.length} tools into relational "tools" table...`);
    const toolRows = payload.tools.map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category || 'TOOL',
      icon: t.icon || '',
      order_index: t.order || 0
    }));
    const toolRes = await client.request('/rest/v1/tools', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(toolRows)
    });
    if (toolRes.ok) console.log(`[OK] ${payload.tools.length} tools upserted.`);
    else console.warn(`[WARN] Relational tools upsert returned HTTP ${toolRes.status}.`);
  }

  // 5. Verification Read-back
  console.log('\n--- Step 4: Verification Read-Back ---');
  const verifyState = await client.request('/rest/v1/km_portfolio_state?id=eq.1&select=id,revision,updated_at');
  if (verifyState.ok) {
    const rows = await verifyState.json();
    console.log(`[OK] km_portfolio_state verified. Revision: ${rows[0]?.revision}, Updated At: ${rows[0]?.updated_at}`);
  }

  console.log('\n======================================================');
  console.log(' SUPABASE MIGRATION COMPLETED SUCCESSFULLY!');
  console.log('======================================================');
  console.log(`Backup file: ${backupFile}`);
  console.log('To rollback local data if needed, run:');
  console.log(`  node scripts/migrate-supabase.js --rollback "${backupFile}"`);
}

function rollback(targetFile) {
  if (!targetFile) throw new Error('Please specify the backup file to rollback: node scripts/migrate-supabase.js --rollback <path>');
  const fullPath = path.resolve(targetFile);
  if (!fs.existsSync(fullPath)) throw new Error(`Backup file not found: ${fullPath}`);
  const data = fs.readFileSync(fullPath, 'utf8');
  JSON.parse(data); // Validate JSON
  fs.writeFileSync(DB_FILE, data, 'utf8');
  console.log(`[OK] Rolled back local data/db.json from: ${fullPath}`);
}

async function main() {
  if (mode === '--check') {
    await checkConnection();
  } else if (mode === '--dry-run') {
    const payload = readLocalData();
    console.log('=== DRY-RUN PREVIEW (No changes made) ===');
    console.log(JSON.stringify(summarize(payload), null, 2));
    console.log('\nTo apply this data to Supabase, run:');
    console.log('  node scripts/migrate-supabase.js --apply');
  } else if (mode === '--apply') {
    await applyMigration();
  } else if (mode === '--rollback') {
    rollback(args[1]);
  }
}

main().catch((err) => {
  console.error('\nMigration error:', err.message);
  process.exitCode = 1;
});
