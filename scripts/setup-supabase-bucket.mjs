import fs from 'node:fs';
import path from 'node:path';
import { TEAM_MEMBERS } from '../src/data/team.js';
import {
  buildSupabaseHeaders,
  fetchTeamPhotos,
  getSupabaseStorageConfig,
  parseImageFilename,
} from '../src/lib/teamPhotos.js';

const MIME_BY_EXT = {
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
};

function loadEnvFile(filePath, target) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    target[key] = value;
  }
}

function buildMergedEnv() {
  const root = process.cwd();
  const merged = {};
  loadEnvFile(path.join(root, '.env'), merged);
  loadEnvFile(path.join(root, '.env.local'), merged);
  return { ...merged, ...process.env };
}

function parseArgs(argv) {
  const args = { uploadDir: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--upload' && argv[i + 1]) {
      args.uploadDir = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function ensureBucketExists(config) {
  const bucketUrl = `${config.url}/storage/v1/bucket/${encodeURIComponent(config.bucket)}`;
  const inspectRes = await fetch(bucketUrl, {
    headers: buildSupabaseHeaders(config.apiKey),
  });

  if (inspectRes.ok) {
    const existing = await inspectRes.json();
    if (Boolean(existing.public) !== config.isPublic) {
      const updateRes = await fetch(bucketUrl, {
        method: 'PUT',
        headers: buildSupabaseHeaders(config.apiKey, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          public: config.isPublic,
          file_size_limit: 5 * 1024 * 1024,
          allowed_mime_types: Object.values(MIME_BY_EXT),
        }),
      });
      if (!updateRes.ok) {
        throw new Error(`Failed to update bucket visibility (${updateRes.status}): ${await updateRes.text()}`);
      }
      console.log(`Updated bucket "${config.bucket}" visibility -> public=${config.isPublic}`);
    } else {
      console.log(`Bucket "${config.bucket}" already exists (public=${existing.public}).`);
    }
    return;
  }

  const errBody = await inspectRes.text();
  if (inspectRes.status !== 404 && !/not found/i.test(errBody)) {
    throw new Error(`Failed to inspect bucket "${config.bucket}" (${inspectRes.status}): ${errBody}`);
  }

  const createRes = await fetch(`${config.url}/storage/v1/bucket`, {
    method: 'POST',
    headers: buildSupabaseHeaders(config.apiKey, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      id: config.bucket,
      name: config.bucket,
      public: config.isPublic,
      file_size_limit: 5 * 1024 * 1024,
      allowed_mime_types: Object.values(MIME_BY_EXT),
    }),
  });

  if (!createRes.ok) {
    throw new Error(`Failed to create bucket "${config.bucket}" (${createRes.status}): ${await createRes.text()}`);
  }

  console.log(`Created Supabase Storage bucket "${config.bucket}" (public=${config.isPublic}).`);
}

async function uploadLocalPhotos(config, uploadDir) {
  const resolvedDir = path.resolve(process.cwd(), uploadDir);
  if (!fs.existsSync(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) {
    throw new Error(`Upload directory does not exist: ${resolvedDir}`);
  }

  const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  let uploaded = 0;

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const parsed = parseImageFilename(entry.name);
    if (!parsed) continue;

    const objectPath = config.prefix ? `${config.prefix}/${entry.name}` : entry.name;
    const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
    const uploadUrl = `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodedPath}`;
    const bytes = fs.readFileSync(path.join(resolvedDir, entry.name));

    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: buildSupabaseHeaders(config.apiKey, {
        'Content-Type': MIME_BY_EXT[parsed.ext] || 'application/octet-stream',
        'x-upsert': 'true',
        'cache-control': 'max-age=31536000',
      }),
      body: bytes,
    });

    if (!res.ok) {
      throw new Error(`Failed to upload ${entry.name} (${res.status}): ${await res.text()}`);
    }

    uploaded += 1;
    console.log(`Uploaded ${objectPath}`);
  }

  console.log(`Upload complete: ${uploaded} image(s) pushed to "${config.bucket}".`);
}

async function main() {
  const env = buildMergedEnv();
  const config = getSupabaseStorageConfig(env);
  const { uploadDir } = parseArgs(process.argv.slice(2));

  if (!config.configured) {
    console.error('Supabase Storage is not configured yet.');
    console.error('1. Copy .env.example to .env.local');
    console.error('2. Set SUPABASE_URL and SUPABASE_SECRET_KEY (sb_secret_...) from Supabase Dashboard -> Project Settings -> API Keys');
    console.error('3. Re-run: node scripts/setup-supabase-bucket.mjs');
    process.exit(1);
  }

  await ensureBucketExists(config);

  if (uploadDir) {
    await uploadLocalPhotos(config, uploadDir);
  }

  const result = await fetchTeamPhotos({ members: TEAM_MEMBERS, env });
  const missing = TEAM_MEMBERS.filter((m) => !result.photos[m.id]);

  console.log(`\nMatched ${result.matchedCount}/${TEAM_MEMBERS.length} team member photos in "${config.bucket}".`);
  if (missing.length > 0) {
    console.log('\nUpload photos named by member ID (e.g. <id>.jpg / .png / .webp) for:');
    for (const member of missing) {
      console.log(`  - ${member.id}  (${member.name} — ${member.role})`);
    }
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
