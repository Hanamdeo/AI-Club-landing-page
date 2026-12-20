import { revalidatePath, revalidateTag } from 'next/cache';
import { createSupabaseAdminClient, requireSupabaseAdmin } from '@/lib/supabase/server';
import { COLLECTION_CONFIG, fromDb, toDb } from '@/lib/supabase/collections';
import { hasPermission } from '@/lib/supabase/permissions';
import {
  adminJson,
  isValidRecordId,
  isValidStoragePath,
  sanitizeRecordPayload,
  verifySameOrigin,
} from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

function revalidatePublic(collection) {
  try {
    revalidateTag(`content:${collection}`);
    revalidateTag('content:all');
    revalidatePath('/');
    const route =
      collection === 'announcements' || collection === 'about' || collection === 'compute'
        ? ''
        : collection;
    if (route) revalidatePath(`/${route}`);
  } catch {
    // Safe no-op
  }
}

export async function PATCH(request, { params }) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }

  const { collection, id } = params;
  const cfg = COLLECTION_CONFIG[collection];
  if (!cfg || cfg.type !== 'list') {
    return adminJson({ error: 'Invalid collection.' }, { status: 400 });
  }
  if (!isValidRecordId(id)) {
    return adminJson({ error: 'Invalid record ID.' }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const admin = createSupabaseAdminClient();

  try {
    let patch = null;
    if (body?.record) {
      if (!hasPermission(auth.adminRecord, 'can_edit', collection)) {
        return adminJson({ error: 'You do not have permission to edit this section.' }, { status: 403 });
      }
      const clean = sanitizeRecordPayload({ ...body.record, id });
      patch = toDb(collection, clean);
    } else if (typeof body?.featured === 'boolean') {
      if (!hasPermission(auth.adminRecord, 'can_feature', collection)) {
        return adminJson({ error: 'You do not have permission to feature/unfeature items.' }, { status: 403 });
      }
      patch = { featured: body.featured };
    }

    if (!patch) {
      return adminJson({ error: 'No valid fields provided to update.' }, { status: 400 });
    }

    const { data, error } = await admin
      .from(cfg.table)
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    revalidatePublic(collection);
    return adminJson({ ok: true, item: fromDb(collection, data) });
  } catch (error) {
    return adminJson({ error: error.message || 'Update failed.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }

  const { collection, id } = params;
  const cfg = COLLECTION_CONFIG[collection];
  if (!cfg || cfg.type !== 'list') {
    return adminJson({ error: 'Invalid collection.' }, { status: 400 });
  }
  if (!isValidRecordId(id)) {
    return adminJson({ error: 'Invalid record ID.' }, { status: 400 });
  }
  if (!hasPermission(auth.adminRecord, 'can_delete', collection)) {
    return adminJson({ error: 'You do not have permission to delete items in this section.' }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();

  try {
    let imagePath = '';
    if (cfg.imageBucket) {
      const { data: existing } = await admin
        .from(cfg.table)
        .select('image_path')
        .eq('id', id)
        .maybeSingle();
      imagePath = existing?.image_path || '';
    }

    const { error } = await admin.from(cfg.table).delete().eq('id', id);
    if (error) throw error;

    if (cfg.imageBucket && imagePath && isValidStoragePath(imagePath)) {
      await admin.storage.from(cfg.imageBucket).remove([imagePath]);
    }

    revalidatePublic(collection);
    return adminJson({ ok: true });
  } catch (error) {
    return adminJson({ error: error.message || 'Delete failed.' }, { status: 500 });
  }
}
