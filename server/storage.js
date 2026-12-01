'use strict';

const crypto = require('crypto');

const IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'], ['image/gif', 'gif'], ['image/avif', 'avif'], ['image/svg+xml', 'svg']
]);
const VIDEO_TYPES = new Map([
  ['video/mp4', 'mp4'], ['video/webm', 'webm'], ['video/quicktime', 'mov']
]);
const MAX_IMAGE_BYTES = 100 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_BLOB_STORE_BYTES = 900 * 1024 * 1024;
const UPLOAD_TTL_MS = 5 * 60 * 1000;
const STORAGE_PREFIX = 'portfolio-media-v2/';
const SUPABASE_BUCKET = 'portfolio-media';

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getBlobToken() {
  if (process.env.VERCEL === '1') {
    if (process.env.VERCEL_ENV === 'production') return String(process.env.BLOB_READ_WRITE_TOKEN || '').trim();
    if (process.env.VERCEL_ENV === 'preview') return String(process.env.BLOB_PREVIEW_READ_WRITE_TOKEN || '').trim();
    return '';
  }
  if (process.env.BLOB_LOCAL_DEVELOPMENT === 'true') return String(process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  return '';
}

function getSupabaseConfig() {
  const url = String(process.env.SUPABASE_URL || '').trim();
  const key = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (url && key) {
    try {
      const parsed = new URL(url);
      return { baseUrl: parsed, key };
    } catch {}
  }
  return null;
}

function getProvider() {
  if (getSupabaseConfig()) return 'supabase';
  if (getBlobToken()) return 'vercel';
  return null;
}

function isConfigured() {
  return Boolean(getProvider());
}

function blobSdk() {
  const token = getBlobToken();
  if (!token) throw httpError(503, 'Vercel Blob is not configured for this deployment.');
  return { ...require('@vercel/blob'), token };
}

function validateUpload({ mimeType, size }) {
  const mime = String(mimeType || '').toLowerCase();
  const byteLength = Number(size);
  const ext = IMAGE_TYPES.get(mime) || VIDEO_TYPES.get(mime);
  if (!ext) {
    throw httpError(422, 'Choose a JPEG, PNG, WebP, GIF, AVIF, SVG, MP4, WebM or MOV file.');
  }
  if (!Number.isSafeInteger(byteLength) || byteLength <= 0) {
    throw httpError(422, 'The selected file is empty or has an invalid size.');
  }
  const maxBytes = IMAGE_TYPES.has(mime) ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
  if (byteLength > maxBytes) {
    throw httpError(413, IMAGE_TYPES.has(mime) ? 'Images must be 100 MB or smaller.' : 'Videos must be 50 MB or smaller on Supabase free tier.');
  }
  return { mime, ext, size: byteLength, kind: IMAGE_TYPES.has(mime) ? 'image' : 'video' };
}

async function getCurrentUsageBytes(list) {
  let size = 0;
  let cursor;
  do {
    const page = await list({ prefix: STORAGE_PREFIX, limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const blob of page.blobs || []) size += Number(blob.size) || 0;
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return size;
}

async function createUpload({ adminId, mimeType, size, sdk: injectedSdk }) {
  const validated = validateUpload({ mimeType, size });
  if (!/^[A-Za-z0-9_-]+$/.test(String(adminId || ''))) {
    throw httpError(422, 'The administrator reference is invalid.');
  }

  const provider = getProvider();
  const id = crypto.randomUUID();
  const storagePath = `${STORAGE_PREFIX}${adminId}/${id}.${validated.ext}`;
  const expiresAt = Date.now() + UPLOAD_TTL_MS;

  // 1. Supabase Storage Provider
  if (provider === 'supabase') {
    const supa = getSupabaseConfig();
    const signEndpoint = new URL(`/storage/v1/object/upload/sign/${SUPABASE_BUCKET}/${storagePath}`, supa.baseUrl);
    const res = await fetch(signEndpoint, {
      method: 'POST',
      headers: {
        apikey: supa.key,
        ...(!supa.key.startsWith('sb_secret_') ? { Authorization: `Bearer ${supa.key}` } : {}),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ expiresIn: 300 }),
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw httpError(502, `Supabase storage upload sign error (${res.status}): ${errText}`);
    }
    const data = await res.json();
    let uploadPath = data.url || '';
    if (!uploadPath.startsWith('/storage/v1')) {
      uploadPath = '/storage/v1' + (uploadPath.startsWith('/') ? uploadPath : '/' + uploadPath);
    }
    const uploadUrl = new URL(uploadPath, supa.baseUrl).href;
    return { id, path: storagePath, uploadUrl, mime: validated.mime, size: validated.size, kind: validated.kind, expiresAt };
  }

  // 2. Vercel Blob Provider
  const { issueSignedToken, presignUrl, list, token } = injectedSdk || blobSdk();
  const currentBytes = await getCurrentUsageBytes((options) => list({ ...options, token }));
  if (currentBytes + validated.size > MAX_BLOB_STORE_BYTES) {
    throw httpError(413, 'The media storage limit is nearly full. Delete unused media before uploading more.');
  }
  const signedToken = await issueSignedToken({
    pathname: storagePath,
    operations: ['put'],
    allowedContentTypes: [validated.mime],
    maximumSizeInBytes: validated.size,
    validUntil: expiresAt,
    token
  });
  const { presignedUrl } = await presignUrl(signedToken, {
    operation: 'put',
    pathname: storagePath,
    access: 'public',
    allowedContentTypes: [validated.mime],
    maximumSizeInBytes: validated.size,
    addRandomSuffix: false,
    allowOverwrite: false,
    validUntil: expiresAt
  });
  return { id, path: storagePath, uploadUrl: presignedUrl, mime: validated.mime, size: validated.size, kind: validated.kind, expiresAt };
}

async function uploadDirect({ adminId, mimeType, filename, buffer }) {
  const validated = validateUpload({ mimeType, size: buffer.length });
  if (!/^[A-Za-z0-9_-]+$/.test(String(adminId || ''))) {
    throw httpError(422, 'The administrator reference is invalid.');
  }

  const provider = getProvider();
  const id = crypto.randomUUID();
  const storagePath = `${STORAGE_PREFIX}${adminId}/${id}.${validated.ext}`;

  if (provider === 'supabase') {
    const supa = getSupabaseConfig();
    const uploadUrl = new URL(`/storage/v1/object/${SUPABASE_BUCKET}/${storagePath}`, supa.baseUrl);
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        apikey: supa.key,
        ...(!supa.key.startsWith('sb_secret_') ? { Authorization: `Bearer ${supa.key}` } : {}),
        'Content-Type': validated.mime
      },
      body: buffer,
      signal: AbortSignal.timeout(30000)
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw httpError(502, `Failed to store file in Supabase: ${res.status} ${errText}`);
    }
    const publicUrl = `${supa.baseUrl.origin}/storage/v1/object/public/${SUPABASE_BUCKET}/${storagePath}`;
    return { id, path: storagePath, url: publicUrl, mime: validated.mime, size: validated.size, kind: validated.kind };
  }

  if (provider === 'vercel') {
    const { put, token } = blobSdk();
    const blob = await put(storagePath, buffer, {
      access: 'public',
      contentType: validated.mime,
      token
    });
    return { id, path: storagePath, url: blob.url, mime: validated.mime, size: validated.size, kind: validated.kind };
  }

  throw httpError(503, 'Cloud storage is not configured.');
}

async function verifyUpload({ adminId, path, id, mime, size, sdk: injectedSdk }) {
  const validated = validateUpload({ mimeType: mime, size });
  const expectedPath = `${STORAGE_PREFIX}${adminId}/${id}.${validated.ext}`;
  if (!/^[A-Za-z0-9_-]+$/.test(String(adminId || '')) || path !== expectedPath || !/^[0-9a-f-]{36}$/i.test(String(id || ''))) {
    throw httpError(422, 'The uploaded media reference is invalid.');
  }

  const provider = getProvider();

  // 1. Supabase Storage Verification
  if (provider === 'supabase') {
    const supa = getSupabaseConfig();
    const publicUrl = `${supa.baseUrl.origin}/storage/v1/object/public/${SUPABASE_BUCKET}/${path}`;
    if (!injectedSdk) {
      try {
        const probe = await fetch(publicUrl, { method: 'HEAD', signal: AbortSignal.timeout(8000) });
        if (!probe.ok && probe.status !== 405) {
          throw httpError(502, `Uploaded file could not be verified in storage (HTTP ${probe.status}). Please upload again.`);
        }
      } catch (err) {
        if (err && err.status) throw err;
      }
    }
    return {
      path,
      url: publicUrl,
      size: validated.size,
      mime: validated.mime,
      kind: validated.kind
    };
  }

  // 2. Vercel Blob Verification
  const { head, del, token } = injectedSdk || blobSdk();
  let metadata;
  try {
    metadata = await head(path, { token });
  } catch {
    throw httpError(422, 'The uploaded file could not be found. Please upload it again.');
  }
  if (Number(metadata.size) !== validated.size || String(metadata.contentType || '').toLowerCase() !== validated.mime) {
    await del(path, { token }).catch(() => {});
    throw httpError(422, 'Uploaded file verification failed. Please upload it again.');
  }
  return { path, url: metadata.url, size: Number(metadata.size), mime: String(metadata.contentType).toLowerCase(), kind: validated.kind };
}

async function deleteObject(path) {
  if (!path || !String(path).startsWith(STORAGE_PREFIX)) return;
  const provider = getProvider();

  if (provider === 'supabase') {
    const supa = getSupabaseConfig();
    const deleteUrl = new URL(`/storage/v1/object/${SUPABASE_BUCKET}`, supa.baseUrl);
    await fetch(deleteUrl, {
      method: 'DELETE',
      headers: {
        apikey: supa.key,
        ...(!supa.key.startsWith('sb_secret_') ? { Authorization: `Bearer ${supa.key}` } : {}),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prefixes: [path] }),
      signal: AbortSignal.timeout(10000)
    }).catch(() => {});
    return;
  }

  if (provider === 'vercel') {
    const { del, token } = blobSdk();
    await del(path, { token }).catch(() => {});
  }
}

module.exports = {
  createUpload, uploadDirect, verifyUpload, deleteObject, validateUpload, isConfigured, getProvider,
  IMAGE_TYPES, VIDEO_TYPES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_BLOB_STORE_BYTES, STORAGE_PREFIX, SUPABASE_BUCKET
};
