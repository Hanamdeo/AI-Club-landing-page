import { NextResponse } from 'next/server';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

export function adminJson(data, init = {}) {
  return NextResponse.json(data, {
    ...init,
    headers: {
      ...NO_STORE_HEADERS,
      ...(init.headers || {}),
    },
  });
}

/**
 * Blocks cross-origin state-changing requests (CSRF defense).
 */
export function verifySameOrigin(request) {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return { ok: false, reason: 'Cross-site request blocked.' };
  }

  const origin = request.headers.get('origin');
  if (!origin) return { ok: true };

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!host) return { ok: true };

  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      return { ok: false, reason: 'Origin mismatch.' };
    }
  } catch {
    return { ok: false, reason: 'Invalid Origin header.' };
  }
  return { ok: true };
}

/**
 * Simple in-memory rate limiter for admin login attempts (per IP).
 */
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 8;
const loginAttempts = new Map();

export function getClientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'local';
}

export function checkLoginRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstAt > LOGIN_WINDOW_MS) {
    return { allowed: true };
  }
  if (entry.count >= MAX_LOGIN_FAILURES) {
    const retryAfterSec = Math.ceil((LOGIN_WINDOW_MS - (now - entry.firstAt)) / 1000);
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true };
}

export function recordLoginFailure(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstAt > LOGIN_WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ip) {
  loginAttempts.delete(ip);
}

/**
 * Validates record IDs to block empty values, path traversal, and absurd lengths.
 */
export function isValidRecordId(id) {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed.length > 120) return false;
  if (trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) return false;
  return /^[a-zA-Z0-9._-]+$/.test(trimmed);
}

/**
 * Validates Supabase Storage object paths to prevent path traversal.
 */
export function isValidStoragePath(objectPath) {
  if (typeof objectPath !== 'string') return false;
  if (!objectPath || objectPath.length > 300) return false;
  if (objectPath.startsWith('/') || objectPath.includes('..') || objectPath.includes('\\')) {
    return false;
  }
  return /^[a-zA-Z0-9._/-]+$/.test(objectPath);
}

/**
 * Blocks dangerous URL schemes like javascript: or data: (XSS protection).
 */
export function sanitizeSafeUrl(value) {
  if (value == null || value === '') return '';
  const str = String(value).trim();
  if (!str) return '';
  if (str.startsWith('/') || str.startsWith('#')) return str;
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return str;
    }
    return '';
  } catch {
    return '';
  }
}

const URL_KEYS = new Set([
  'registrationUrl',
  'github',
  'liveDemo',
  'linkedin',
  'url',
  'actionLink',
  'featuredImage',
  'imageUrl',
  'image',
  'photo',
]);

/**
 * Sanitizes a content record before writing to Postgres to preserve data consistency.
 */
export function sanitizeRecordPayload(record) {
  if (!record || Array.isArray(record) || typeof record !== 'object') {
    throw new Error('Record payload must be a plain object.');
  }

  const out = {};
  for (const [key, val] of Object.entries(record)) {
    if (URL_KEYS.has(key)) {
      out[key] = sanitizeSafeUrl(val);
    } else if (key === 'featured') {
      out[key] = Boolean(val);
    } else if (Array.isArray(val)) {
      out[key] = val.map((entry) => {
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          const cleanEntry = { ...entry };
          if ('url' in cleanEntry) cleanEntry.url = sanitizeSafeUrl(cleanEntry.url);
          return cleanEntry;
        }
        return entry;
      });
    } else {
      out[key] = val;
    }
  }
  return out;
}
