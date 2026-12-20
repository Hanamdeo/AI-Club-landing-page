import { createSupabaseAdminClient, requireSupabaseAdmin } from '@/lib/supabase/server';
import { ALLOWED_IMAGE_BUCKETS } from '@/lib/supabase/collections';
import { hasPermission } from '@/lib/supabase/permissions';
import {
  adminJson,
  isValidStoragePath,
  verifySameOrigin,
} from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif']);

function safeSlug(value) {
  return (
    String(value || 'upload')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'upload'
  );
}

export async function POST(request) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  if (!hasPermission(auth.adminRecord, 'can_upload')) {
    return adminJson({ error: 'You do not have permission to upload images.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const bucket = String(body?.bucket || '');
  const filename = String(body?.filename || '');
  const recordId = safeSlug(body?.recordId || 'item');
  const contentType = String(body?.contentType || '');

  if (!ALLOWED_IMAGE_BUCKETS.has(bucket)) {
    return adminJson({ error: 'Invalid storage bucket.' }, { status: 400 });
  }
  if (!contentType.startsWith('image/')) {
    return adminJson({ error: 'Only image files are allowed.' }, { status: 400 });
  }

  const ext = filename.split('.').pop()?.toLowerCase() || 'webp';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return adminJson({ error: 'Unsupported image format.' }, { status: 400 });
  }

  const base = safeSlug(filename.replace(/\.[^.]+$/, ''));
  const objectPath = `${recordId}/${Date.now()}-${base}.${ext}`;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(bucket).createSignedUploadUrl(objectPath);

  if (error || !data?.signedUrl) {
    return adminJson(
      { error: error?.message || 'Could not create upload URL.' },
      { status: 500 }
    );
  }

  const { data: publicData } = admin.storage.from(bucket).getPublicUrl(objectPath);

  return adminJson({
    ok: true,
    bucket,
    path: objectPath,
    signedUrl: data.signedUrl,
    token: data.token,
    publicUrl: publicData.publicUrl,
  });
}

export async function DELETE(request) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  if (!hasPermission(auth.adminRecord, 'can_upload')) {
    return adminJson({ error: 'You do not have permission to upload images.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const bucket = String(body?.bucket || '');
  const objectPath = String(body?.path || '');

  if (!ALLOWED_IMAGE_BUCKETS.has(bucket) || !isValidStoragePath(objectPath)) {
    return adminJson({ error: 'Invalid bucket or file path.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.storage.from(bucket).remove([objectPath]);
  if (error) {
    return adminJson({ error: error.message || 'Could not delete file.' }, { status: 500 });
  }

  return adminJson({ ok: true });
}
