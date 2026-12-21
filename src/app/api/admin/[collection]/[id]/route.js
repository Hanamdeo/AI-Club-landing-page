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

  const rawText = await request.text();
  if (rawText.length > 512 * 1024) {
    return adminJson({ error: 'Payload too large (max 512 KB).' }, { status: 413 });
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return adminJson({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();

  try {
    // 1. Create a brand-new single record (atomic insert, never overwrites existing rows)
    if (body?.isNew && body?.record) {
      if (!hasPermission(auth.adminRecord, 'can_create', collection)) {
        return adminJson(
          { error: 'You do not have permission to create items in this section.' },
          { status: 403 }
        );
      }
      const clean = sanitizeRecordPayload({ ...body.record, id });
      delete clean._isNew;
      delete clean.updatedAt;
      const row = toDb(collection, clean);
      const { data, error } = await admin.from(cfg.table).insert(row).select('*').single();
      if (error) {
        if (error.code === '23505') {
          return adminJson(
            { error: 'A record with this ID or slug already exists.' },
            { status: 409 }
          );
        }
        throw error;
      }
      revalidatePublic(collection);
      return adminJson({ ok: true, item: fromDb(collection, data) }, { status: 201 });
    }

    // 2. Single-record update (full record edit or instant featured star toggle)
    let patch = null;
    if (body?.record) {
      if (!hasPermission(auth.adminRecord, 'can_edit', collection)) {
        return adminJson(
          { error: 'You do not have permission to edit this section.' },
          { status: 403 }
        );
      }
      const clean = sanitizeRecordPayload({ ...body.record, id });
      delete clean._isNew;
      delete clean.updatedAt;
      patch = toDb(collection, clean);
    } else if (typeof body?.featured === 'boolean') {
      if (!hasPermission(auth.adminRecord, 'can_feature', collection)) {
        return adminJson(
          { error: 'You do not have permission to feature/unfeature items.' },
          { status: 403 }
        );
      }
      patch = { featured: body.featured };
    }

    if (!patch) {
      return adminJson({ error: 'No valid fields provided to update.' }, { status: 400 });
    }

    const expectedUpdatedAt =
      typeof body?.expectedUpdatedAt === 'string' && body.expectedUpdatedAt.trim()
        ? body.expectedUpdatedAt.trim()
        : null;

    // Atomic optimistic locking: only update if updated_at still matches what the client loaded
    let query = admin.from(cfg.table).update(patch).eq('id', id);
    if (expectedUpdatedAt) {
      query = query.eq('updated_at', expectedUpdatedAt);
    }

    const { data, error } = await query.select('*').maybeSingle();
    if (error) throw error;

    if (!data) {
      // Determine whether the row was deleted or modified concurrently by another admin
      const { data: current } = await admin
        .from(cfg.table)
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (!current) {
        return adminJson(
          { error: 'This record was deleted by another admin.', deleted: true },
          { status: 404 }
        );
      }

      return adminJson(
        {
          error:
            'This record was updated by another admin while you were editing. Please review the latest version before saving.',
          conflict: true,
          latestItem: fromDb(collection, current),
        },
        { status: 409 }
      );
    }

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
    return adminJson(
      { error: 'You do not have permission to delete items in this section.' },
      { status: 403 }
    );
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
