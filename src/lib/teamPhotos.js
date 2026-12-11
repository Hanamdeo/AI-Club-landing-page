const SUPPORTED_IMAGE_EXTENSIONS = ['.avif', '.webp', '.png', '.jpg', '.jpeg', '.gif'];

/**
 * Normalizes a string (filename stem or member name) into a lowercase hyphenated slug.
 *
 * @param {string} value
 * @returns {string}
 */
export function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Extracts normalized stem, extension, and format priority from a storage object name.
 * Returns null for non-image files or folder placeholders.
 *
 * @param {string} objectName
 * @returns {{ stem: string, ext: string, priority: number } | null}
 */
export function parseImageFilename(objectName) {
  if (!objectName || typeof objectName !== 'string') return null;

  const baseName = objectName.split('/').pop()?.trim();
  if (!baseName || baseName.startsWith('.')) return null;

  const dotIndex = baseName.lastIndexOf('.');
  if (dotIndex <= 0) return null;

  const ext = baseName.slice(dotIndex).toLowerCase();
  const priority = SUPPORTED_IMAGE_EXTENSIONS.indexOf(ext);
  if (priority === -1) return null;

  const stem = slugify(baseName.slice(0, dotIndex));
  if (!stem) return null;

  return { stem, ext, priority };
}

/**
 * Builds a lookup index mapping member IDs and name slugs to canonical member IDs.
 *
 * @param {Array<{ id: string, name?: string }>} members
 * @returns {Map<string, string>}
 */
export function buildMemberLookupIndex(members = []) {
  const index = new Map();

  for (const member of members) {
    if (!member?.id) continue;
    const normalizedId = slugify(member.id);
    if (normalizedId) {
      index.set(normalizedId, member.id);
    }
  }

  for (const member of members) {
    if (!member?.id || !member?.name) continue;
    const nameSlug = slugify(member.name);
    if (nameSlug && !index.has(nameSlug)) {
      index.set(nameSlug, member.id);
    }
  }

  return index;
}

/**
 * Matches Supabase Storage objects to team members by member ID or name.
 * Matching passes (highest confidence first):
 *   1. Exact slug match (`member.id` or `slugify(member.name)`)
 *   2. Collapsed match without hyphens (e.g. `Krishsoni.JPG` -> `krish-soni`)
 *   3. Full-name prefix with extra suffix (e.g. `Harshita_Gupta_Secretory.jpg` -> `harshita-gupta`)
 *   4. Unique first-name match among remaining unmatched members (e.g. `Vidagdh (Research).jpeg`, `Samarth.png`)
 * When multiple image formats match the same member, picks the highest-priority format.
 *
 * @param {Array<{ name: string, id?: string | null, updated_at?: string }>} objects
 * @param {Array<{ id: string, name?: string }>} members
 * @param {(obj: { name: string, updated_at?: string }) => string} buildUrl
 * @returns {Record<string, string>}
 */
export function matchMemberPhotos(objects = [], members = [], buildUrl) {
  const lookup = buildMemberLookupIndex(members);
  const parsedObjects = [];

  for (const obj of objects) {
    // Supabase list returns folder entries with id === null
    if (!obj || !obj.name || obj.id === null) continue;
    const parsed = parseImageFilename(obj.name);
    if (!parsed) continue;
    parsedObjects.push({ obj, parsed });
  }

  const bestMatches = new Map();
  const matchedObjects = new Set();

  const recordMatch = (memberId, entry) => {
    const existing = bestMatches.get(memberId);
    if (!existing || entry.parsed.priority < existing.priority) {
      bestMatches.set(memberId, {
        priority: entry.parsed.priority,
        obj: entry.obj,
      });
    }
    matchedObjects.add(entry.obj);
  };

  // Pass 1: Exact member.id or slugified full name
  for (const entry of parsedObjects) {
    const memberId = lookup.get(entry.parsed.stem);
    if (memberId) {
      recordMatch(memberId, entry);
    }
  }

  // Build collapsed & prefix descriptors for remaining unmatched members
  const unmatchedMembers = members
    .filter((m) => m?.id && !bestMatches.has(m.id))
    .map((m) => {
      const idSlug = slugify(m.id);
      const nameSlug = slugify(m.name || '');
      const collapsed = new Set(
        [idSlug.replace(/-/g, ''), nameSlug.replace(/-/g, '')].filter(Boolean)
      );
      const firstToken = (nameSlug || idSlug).split('-')[0];
      return { member: m, idSlug, nameSlug, collapsed, firstToken };
    });

  // Pass 2: Collapsed match (e.g., "Krishsoni.JPG" -> "krishsoni" == "krish-soni")
  const collapsedIndex = new Map();
  for (const desc of unmatchedMembers) {
    for (const key of desc.collapsed) {
      const list = collapsedIndex.get(key) || [];
      list.push(desc.member.id);
      collapsedIndex.set(key, list);
    }
  }
  for (const entry of parsedObjects) {
    if (matchedObjects.has(entry.obj)) continue;
    const collapsedStem = entry.parsed.stem.replace(/-/g, '');
    const candidates = collapsedIndex.get(collapsedStem);
    if (candidates && candidates.length === 1) {
      recordMatch(candidates[0], entry);
    }
  }

  // Pass 3: Full name/id prefix followed by extra descriptor (e.g., "Harshita_Gupta_Secretory.jpg")
  for (const entry of parsedObjects) {
    if (matchedObjects.has(entry.obj)) continue;
    const matches = unmatchedMembers.filter(
      (d) =>
        !bestMatches.has(d.member.id) &&
        ((d.idSlug && entry.parsed.stem.startsWith(`${d.idSlug}-`)) ||
          (d.nameSlug && entry.parsed.stem.startsWith(`${d.nameSlug}-`)))
    );
    if (matches.length === 1) {
      recordMatch(matches[0].member.id, entry);
    }
  }

  // Pass 4: Unique first-name match among still-unmatched members (e.g., "Samarth.png", "Vidagdh (Research).jpeg")
  const stillUnmatched = unmatchedMembers.filter((d) => !bestMatches.has(d.member.id));
  const firstTokenCounts = new Map();
  for (const desc of stillUnmatched) {
    if (desc.firstToken && desc.firstToken.length >= 3) {
      firstTokenCounts.set(desc.firstToken, (firstTokenCounts.get(desc.firstToken) || 0) + 1);
    }
  }
  for (const entry of parsedObjects) {
    if (matchedObjects.has(entry.obj)) continue;
    const stemFirst = entry.parsed.stem.split('-')[0];
    if (!stemFirst || firstTokenCounts.get(stemFirst) !== 1) continue;
    const match = stillUnmatched.find(
      (d) => !bestMatches.has(d.member.id) && d.firstToken === stemFirst
    );
    if (match) {
      recordMatch(match.member.id, entry);
    }
  }

  const photos = {};
  for (const [memberId, match] of bestMatches.entries()) {
    const url = buildUrl(match.obj);
    if (url) {
      photos[memberId] = url;
    }
  }

  return photos;
}

function cleanEnvValue(value) {
  const trimmed = (value || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Extracts the base project origin from a Supabase URL, stripping any copied
 * service paths like `/rest/v1/` or `/storage/v1/`.
 *
 * @param {string | undefined} rawUrl
 * @returns {string}
 */
export function normalizeSupabaseUrl(rawUrl) {
  const cleaned = cleanEnvValue(rawUrl);
  if (!cleaned) return '';
  const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    return new URL(withScheme).origin;
  } catch {
    return withScheme.replace(/\/+$/, '');
  }
}

/**
 * Reads Supabase Storage configuration from environment variables.
 * Uses server-side `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`).
 *
 * @param {Record<string, string | undefined>} env
 */
export function getSupabaseStorageConfig(env = process.env) {
  const url = normalizeSupabaseUrl(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL);
  const apiKey = cleanEnvValue(
    env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY
  );
  const bucket = cleanEnvValue(env.SUPABASE_TEAM_BUCKET) || 'team-photos';
  const prefix = cleanEnvValue(env.SUPABASE_TEAM_PREFIX).replace(/^\/+|\/+$/g, '');
  const isPublic = (cleanEnvValue(env.SUPABASE_BUCKET_PUBLIC) || 'true').toLowerCase() !== 'false';

  return {
    configured: Boolean(url && apiKey && bucket),
    url,
    apiKey,
    bucket,
    prefix,
    isPublic,
  };
}

/**
 * Builds auth headers for Supabase Storage REST APIs.
 * Modern `sb_secret_...` opaque keys must only be sent via `apikey` (sending
 * them as `Authorization: Bearer` triggers a 401 JWT error). Legacy JWT
 * `service_role` keys include both headers.
 *
 * @param {string} apiKey
 * @param {Record<string, string>} [extra]
 * @returns {Record<string, string>}
 */
export function buildSupabaseHeaders(apiKey, extra = {}) {
  const headers = {
    apikey: apiKey,
    ...extra,
  };

  const isJwt = Boolean(apiKey) && !apiKey.startsWith('sb_') && apiKey.split('.').length === 3;
  if (isJwt) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  return headers;
}

function joinObjectPath(prefix, name) {
  return prefix ? `${prefix}/${name}` : name;
}

function encodeStoragePath(objectPath) {
  return objectPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

/**
 * Builds a public Supabase Storage object URL with optional cache-busting version.
 *
 * @param {{ url: string, bucket: string, prefix?: string }} config
 * @param {string} objectName
 * @param {string} [updatedAt]
 * @returns {string}
 */
export function buildPublicObjectUrl(config, objectName, updatedAt) {
  const objectPath = joinObjectPath(config.prefix, objectName);
  const encodedPath = encodeStoragePath(objectPath);
  const base = `${config.url}/storage/v1/object/public/${encodeURIComponent(config.bucket)}/${encodedPath}`;
  return updatedAt ? `${base}?v=${encodeURIComponent(updatedAt)}` : base;
}

function normalizeSignedUrl(baseUrl, signedPath) {
  if (!signedPath) return '';
  if (/^https?:\/\//i.test(signedPath)) return signedPath;
  if (signedPath.startsWith('/storage/v1/')) return `${baseUrl}${signedPath}`;
  const normalized = signedPath.startsWith('/') ? signedPath : `/${signedPath}`;
  return `${baseUrl}/storage/v1${normalized}`;
}

/**
 * Lists all objects under the configured Supabase Storage bucket/prefix.
 *
 * @param {{ url: string, apiKey: string, bucket: string, prefix: string }} config
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<Array<Record<string, any>>>}
 */
export async function listBucketObjects(config, fetchImpl = fetch) {
  const endpoint = `${config.url}/storage/v1/object/list/${encodeURIComponent(config.bucket)}`;
  const limit = 100;
  let offset = 0;
  const allObjects = [];

  while (true) {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: buildSupabaseHeaders(config.apiKey, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        prefix: config.prefix,
        limit,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const details = await response.text().catch(() => '');
      throw new Error(`Supabase list failed (${response.status}): ${details}`);
    }

    const batch = await response.json();
    if (!Array.isArray(batch) || batch.length === 0) break;

    allObjects.push(...batch);
    if (batch.length < limit) break;
    offset += limit;
  }

  return allObjects;
}

/**
 * Generates signed URLs in batch for private Supabase Storage buckets.
 *
 * @param {{ url: string, apiKey: string, bucket: string }} config
 * @param {string[]} objectPaths
 * @param {number} [expiresIn]
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<Map<string, string>>}
 */
export async function createSignedUrls(config, objectPaths, expiresIn = 3600, fetchImpl = fetch) {
  if (!objectPaths.length) return new Map();

  const endpoint = `${config.url}/storage/v1/object/sign/${encodeURIComponent(config.bucket)}`;
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: buildSupabaseHeaders(config.apiKey, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ expiresIn, paths: objectPaths }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const details = await response.text().catch(() => '');
    throw new Error(`Supabase sign failed (${response.status}): ${details}`);
  }

  const items = await response.json();
  const signedMap = new Map();

  if (Array.isArray(items)) {
    for (const item of items) {
      if (item?.path && item?.signedURL && !item.error) {
        signedMap.set(item.path, normalizeSignedUrl(config.url, item.signedURL));
      }
    }
  }

  return signedMap;
}

/**
 * Lists the Supabase Storage bucket and resolves a `{ [memberId]: photoUrl }` map.
 *
 * @param {{ members: Array<{ id: string, name?: string }>, env?: Record<string, string | undefined>, fetchImpl?: typeof fetch }} options
 * @returns {Promise<{ configured: boolean, isPublic: boolean, bucket: string, photos: Record<string, string>, matchedCount: number }>}
 */
export async function fetchTeamPhotos({ members, env = process.env, fetchImpl = fetch }) {
  const config = getSupabaseStorageConfig(env);

  if (!config.configured) {
    return {
      configured: false,
      isPublic: config.isPublic,
      bucket: config.bucket,
      photos: {},
      matchedCount: 0,
    };
  }

  const objects = await listBucketObjects(config, fetchImpl);

  if (config.isPublic) {
    const photos = matchMemberPhotos(objects, members, (obj) =>
      buildPublicObjectUrl(config, obj.name, obj.updated_at)
    );
    return {
      configured: true,
      isPublic: true,
      bucket: config.bucket,
      photos,
      matchedCount: Object.keys(photos).length,
    };
  }

  const matchedPaths = matchMemberPhotos(objects, members, (obj) =>
    joinObjectPath(config.prefix, obj.name)
  );
  const pathsToSign = Object.values(matchedPaths);
  const signedMap = await createSignedUrls(config, pathsToSign, 3600, fetchImpl);

  const photos = {};
  for (const [memberId, path] of Object.entries(matchedPaths)) {
    const signedUrl = signedMap.get(path);
    if (signedUrl) {
      photos[memberId] = signedUrl;
    }
  }

  return {
    configured: true,
    isPublic: false,
    bucket: config.bucket,
    photos,
    matchedCount: Object.keys(photos).length,
  };
}
