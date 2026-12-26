import { NextResponse } from 'next/server';
import { createSupabaseAdminClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import { getClientIp, verifySameOrigin } from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

const BUCKET = process.env.SUPABASE_REGISTRATION_BUCKET || 'registration-uploads';
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);
const ALLOWED_EXT = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp']);

function safeSlug(val) {
  return (
    String(val || 'file')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'file'
  );
}

const uploadRate = new Map();
function allowUpload(ip) {
  const now = Date.now();
  const entry = uploadRate.get(ip);
  if (!entry || now - entry.firstAt > 10 * 60 * 1000) {
    uploadRate.set(ip, { count: 1, firstAt: now });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

export async function POST(request, { params }) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }
  if (!allowUpload(getClientIp(request))) {
    return NextResponse.json({ error: 'Too many file uploads. Try again shortly.' }, { status: 429 });
  }
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: 'Storage not configured.' }, { status: 500 });
  }

  const body = await request.json().catch(() => ({}));
  const filename = String(body?.filename || '');
  const contentType = String(body?.contentType || '');
  const fieldKey = safeSlug(body?.fieldKey || 'attachment');
  const size = Number(body?.size || 0);

  if (!ALLOWED_MIME.has(contentType)) {
    return NextResponse.json(
      { error: 'Only PDF, PNG, JPG, and WEBP files are allowed.' },
      { status: 400 }
    );
  }
  if (size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: 'File must be 5 MB or smaller.' }, { status: 400 });
  }

  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_EXT.has(ext)) {
    return NextResponse.json({ error: 'Unsupported file extension.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: event } = await admin
    .from('events')
    .select('id, registration_enabled')
    .or(`slug.eq.${params.slug},id.eq.${params.slug}`)
    .maybeSingle();

  if (!event || !event.registration_enabled) {
    return NextResponse.json({ error: 'Registration is not open for this event.' }, { status: 400 });
  }

  const { data: form } = await admin
    .from('event_forms')
    .select('id, is_published')
    .eq('event_id', event.id)
    .eq('is_published', true)
    .maybeSingle();

  if (!form) {
    return NextResponse.json({ error: 'Form is not published.' }, { status: 400 });
  }

  // Ensure bucket exists lazily
  const { data: bks } = await admin.storage.listBuckets();
  if (!(bks || []).some((b) => b.name === BUCKET)) {
    await admin.storage.createBucket(BUCKET, {
      public: true,
      fileSizeLimit: 5 * 1024 * 1024,
      allowedMimeTypes: [...ALLOWED_MIME],
    });
  }

  const base = safeSlug(filename.replace(/\.[^.]+$/, ''));
  const objectPath = `${safeSlug(event.id)}/${fieldKey}/${Date.now()}-${base}.${ext}`;

  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(objectPath);
  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: error?.message || 'Could not create upload URL.' }, { status: 500 });
  }

  const { data: pub } = admin.storage.from(BUCKET).getPublicUrl(objectPath);
  return NextResponse.json({
    ok: true,
    path: objectPath,
    signedUrl: data.signedUrl,
    publicUrl: pub.publicUrl,
  });
}
