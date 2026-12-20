import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const ALLOWED_IMAGE_MIMES = [
  'image/avif',
  'image/webp',
  'image/png',
  'image/jpeg',
  'image/gif',
];

function loadEnvLocal() {
  const filePath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  loadEnvLocal();
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !secretKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local');
    process.exit(1);
  }

  const supabase = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const buckets = [
    {
      name: process.env.SUPABASE_TEAM_BUCKET || 'team-photos',
      public: true,
      fileSizeLimit: 5 * 1024 * 1024,
    },
    {
      name: process.env.SUPABASE_GALLERY_BUCKET || 'gallery-images',
      public: true,
      fileSizeLimit: 8 * 1024 * 1024,
    },
    {
      name: process.env.SUPABASE_GD_BUCKET || 'gd-images',
      public: true,
      fileSizeLimit: 8 * 1024 * 1024,
    },
  ];

  const { data: existing, error: listErr } = await supabase.storage.listBuckets();
  if (listErr) throw listErr;
  const existingNames = new Set((existing || []).map((b) => b.name));

  for (const bucket of buckets) {
    if (existingNames.has(bucket.name)) {
      console.log(`Bucket "${bucket.name}" already exists.`);
      continue;
    }
    const { error } = await supabase.storage.createBucket(bucket.name, {
      public: bucket.public,
      fileSizeLimit: bucket.fileSizeLimit,
      allowedMimeTypes: ALLOWED_IMAGE_MIMES,
    });
    if (error) {
      throw new Error(`Failed to create "${bucket.name}": ${error.message}`);
    }
    console.log(`Created bucket "${bucket.name}" (public=${bucket.public}).`);
  }

  console.log('\nAll Supabase Storage buckets are ready.');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
