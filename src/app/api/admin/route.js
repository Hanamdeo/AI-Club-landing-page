import { revalidatePath, revalidateTag } from 'next/cache';
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isSupabaseServerConfigured,
  requireSupabaseAdmin,
} from '@/lib/supabase/server';
import {
  COLLECTION_CONFIG,
  COLLECTION_NAMES,
  loadAllCollections,
  loadCollection,
  toDb,
} from '@/lib/supabase/collections';
import { hasPermission } from '@/lib/supabase/permissions';
import {
  adminJson,
  checkLoginRateLimit,
  clearLoginFailures,
  getClientIp,
  isValidRecordId,
  recordLoginFailure,
  sanitizeRecordPayload,
  verifySameOrigin,
} from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

function revalidatePublicRoutes(collection) {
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
    // Safe no-op in non-ISR contexts
  }
}

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return adminJson(
      { configured: false, authenticated: false, error: 'Supabase environment variables are missing.' },
      { status: 500 }
    );
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({
      configured: true,
      authenticated: false,
      reason: auth.user ? auth.reason : undefined,
    });
  }

  try {
    const admin = createSupabaseAdminClient();
    const collections = await loadAllCollections(admin);
    return adminJson({
      configured: true,
      authenticated: true,
      user: {
        email: auth.user.email,
        role: auth.adminRecord.role,
        permissions: auth.adminRecord.permissions,
        allowedSections: auth.adminRecord.allowed_sections,
      },
      names: COLLECTION_NAMES,
      collections,
      buckets: {
        events:
          process.env.SUPABASE_EVENT_BUCKET ||
          process.env.SUPABASE_GALLERY_BUCKET ||
          'gallery-images',
        team: process.env.SUPABASE_TEAM_BUCKET || 'team-photos',
        gallery: process.env.SUPABASE_GALLERY_BUCKET || 'gallery-images',
        discussions: process.env.SUPABASE_GD_BUCKET || 'gd-images',
      },
    });
  } catch (error) {
    return adminJson(
      { configured: true, authenticated: true, error: error.message || 'Failed to load content.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  if (!isSupabaseServerConfigured()) {
    return adminJson({ error: 'Supabase is not configured on the server.' }, { status: 500 });
  }

  const body = await request.json().catch(() => ({}));
  const action = body?.action;

  if (action === 'logout') {
    const supabase = createSupabaseServerClient();
    await supabase.auth.signOut();
    return adminJson({ ok: true });
  }

  if (action === 'login') {
    const ip = getClientIp(request);
    const limit = checkLoginRateLimit(ip);
    if (!limit.allowed) {
      return adminJson(
        { error: `Too many failed attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} min.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
      );
    }

    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    if (!email || !password) {
      return adminJson({ error: 'Enter both email and password.' }, { status: 400 });
    }

    const supabase = createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data?.user) {
      recordLoginFailure(ip);
      return adminJson({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const admin = createSupabaseAdminClient();
    const { data: allowRow } = await admin
      .from('admin_users')
      .select('user_id, email, role')
      .eq('user_id', data.user.id)
      .maybeSingle();

    const allowedRoles = new Set(['superadmin', 'admin', 'editor', 'viewer']);
    if (!allowRow || !allowedRoles.has(allowRow.role)) {
      await supabase.auth.signOut();
      recordLoginFailure(ip);
      return adminJson({ error: 'This account does not have admin access.' }, { status: 403 });
    }

    clearLoginFailures(ip);
    return adminJson({ ok: true, user: { email: data.user.email, role: allowRow.role } });
  }

  return adminJson({ error: 'Unsupported action.' }, { status: 400 });
}

export async function PUT(request) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }

  const rawText = await request.text();
  if (rawText.length > 1024 * 1024) {
    return adminJson({ error: 'Payload too large (max 1 MB).' }, { status: 413 });
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return adminJson({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const collection = body?.collection;
  const value = body?.value;
  const cfg = COLLECTION_CONFIG[collection];

  if (!cfg) {
    return adminJson({ error: 'Unknown content collection.' }, { status: 400 });
  }
  if (!hasPermission(auth.adminRecord, 'can_edit', collection)) {
    return adminJson(
      { error: `You do not have permission to edit "${COLLECTION_NAMES[collection] || collection}".` },
      { status: 403 }
    );
  }

  const admin = createSupabaseAdminClient();

  try {
    if (cfg.type === 'singleton') {
      if (!value || Array.isArray(value) || typeof value !== 'object') {
        return adminJson({ error: 'Expected an object value.' }, { status: 400 });
      }
      const { error } = await admin
        .from(cfg.table)
        .upsert({ key: cfg.settingKey, value }, { onConflict: 'key' });
      if (error) throw error;
    } else {
      if (!Array.isArray(value)) {
        return adminJson({ error: 'Expected an array of records.' }, { status: 400 });
      }
      if (value.length > 500) {
        return adminJson({ error: 'Too many records in a single batch (max 500).' }, { status: 400 });
      }

      const seenIds = new Set();
      const rows = value.map((item, idx) => {
        const clean = sanitizeRecordPayload(item);
        if (!isValidRecordId(clean.id)) {
          throw new Error(`Invalid record ID at index ${idx}.`);
        }
        if (seenIds.has(clean.id)) {
          throw new Error(`Duplicate record ID "${clean.id}" in payload.`);
        }
        seenIds.add(clean.id);
        return toDb(collection, clean, idx);
      });

      if (rows.length) {
        const { error } = await admin.from(cfg.table).upsert(rows, { onConflict: 'id' });
        if (error) throw error;
      }
    }

    const fresh = await loadCollection(admin, collection);
    revalidatePublicRoutes(collection);
    return adminJson({ ok: true, value: fresh });
  } catch (error) {
    return adminJson({ error: error.message || 'Failed to save changes.' }, { status: 400 });
  }
}
