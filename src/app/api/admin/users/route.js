import { createSupabaseAdminClient, requireSupabaseAdmin } from '@/lib/supabase/server';
import {
  ALLOWED_ROLES,
  hasPermission,
  normalizeAllowedSections,
  normalizePermissions,
} from '@/lib/supabase/permissions';
import { adminJson, verifySameOrigin } from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

function formatUserRow(row) {
  return {
    userId: row.user_id,
    email: row.email,
    role: row.role,
    permissions: normalizePermissions(row.role, row.permissions),
    allowedSections: normalizeAllowedSections(row.allowed_sections),
    createdAt: row.created_at,
  };
}

function isMissingColumnError(error) {
  return /column .* does not exist/i.test(error?.message || '');
}

export async function GET() {
  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  if (!hasPermission(auth.adminRecord, 'can_manage_users')) {
    return adminJson({ error: 'Only users with Manage Users permission can view access control.' }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  let res = await admin
    .from('admin_users')
    .select('user_id, email, role, permissions, allowed_sections, created_at')
    .order('created_at', { ascending: true });

  let migrationNeeded = false;
  if (res.error && isMissingColumnError(res.error)) {
    migrationNeeded = true;
    res = await admin
      .from('admin_users')
      .select('user_id, email, role, created_at')
      .order('created_at', { ascending: true });
  }

  if (res.error) {
    return adminJson({ error: res.error.message || 'Failed to load users.' }, { status: 500 });
  }

  return adminJson({
    ok: true,
    migrationNeeded,
    users: (res.data || []).map(formatUserRow),
  });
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
  if (!hasPermission(auth.adminRecord, 'can_manage_users')) {
    return adminJson({ error: 'Forbidden: missing Manage Users permission.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  const role = ALLOWED_ROLES.has(body?.role) ? body.role : 'editor';

  if (!email || !email.includes('@')) {
    return adminJson({ error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (password.length < 8) {
    return adminJson({ error: 'Temporary password must be at least 8 characters.' }, { status: 400 });
  }
  if (role === 'superadmin' && auth.adminRecord.role !== 'superadmin') {
    return adminJson({ error: 'Only a superadmin can assign the superadmin role.' }, { status: 403 });
  }

  const permissions = normalizePermissions(role, body?.permissions);
  const allowedSections = normalizeAllowedSections(body?.allowedSections);
  const admin = createSupabaseAdminClient();

  try {
    // Check if auth user already exists; otherwise create one
    const { data: listData } = await admin.auth.admin.listUsers();
    let targetUser = (listData?.users || []).find(
      (u) => String(u.email || '').toLowerCase() === email
    );

    if (!targetUser) {
      const created = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (created.error || !created.data?.user) {
        return adminJson(
          { error: created.error?.message || 'Could not create auth user.' },
          { status: 400 }
        );
      }
      targetUser = created.data.user;
    }

    let upsertRes = await admin
      .from('admin_users')
      .upsert(
        {
          user_id: targetUser.id,
          email,
          role,
          permissions,
          allowed_sections: allowedSections,
        },
        { onConflict: 'user_id' }
      )
      .select('user_id, email, role, permissions, allowed_sections, created_at')
      .single();

    if (upsertRes.error && isMissingColumnError(upsertRes.error)) {
      upsertRes = await admin
        .from('admin_users')
        .upsert({ user_id: targetUser.id, email, role }, { onConflict: 'user_id' })
        .select('user_id, email, role, created_at')
        .single();
    }

    if (upsertRes.error) {
      return adminJson({ error: upsertRes.error.message }, { status: 500 });
    }

    return adminJson({ ok: true, user: formatUserRow(upsertRes.data) });
  } catch (error) {
    return adminJson({ error: error.message || 'Failed to add user.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  if (!hasPermission(auth.adminRecord, 'can_manage_users')) {
    return adminJson({ error: 'Forbidden: missing Manage Users permission.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const userId = String(body?.userId || '').trim();
  const role = ALLOWED_ROLES.has(body?.role) ? body.role : null;

  if (!userId || !role) {
    return adminJson({ error: 'Valid userId and role are required.' }, { status: 400 });
  }
  if (userId === auth.user.id && role !== 'superadmin' && auth.adminRecord.role === 'superadmin') {
    return adminJson({ error: 'You cannot downgrade your own superadmin account.' }, { status: 400 });
  }
  if (role === 'superadmin' && auth.adminRecord.role !== 'superadmin') {
    return adminJson({ error: 'Only a superadmin can promote to superadmin.' }, { status: 403 });
  }

  const permissions = normalizePermissions(role, body?.permissions);
  const allowedSections = normalizeAllowedSections(body?.allowedSections);
  const admin = createSupabaseAdminClient();

  let updateRes = await admin
    .from('admin_users')
    .update({
      role,
      permissions,
      allowed_sections: allowedSections,
    })
    .eq('user_id', userId)
    .select('user_id, email, role, permissions, allowed_sections, created_at')
    .single();

  if (updateRes.error && isMissingColumnError(updateRes.error)) {
    updateRes = await admin
      .from('admin_users')
      .update({ role })
      .eq('user_id', userId)
      .select('user_id, email, role, created_at')
      .single();
  }

  if (updateRes.error) {
    return adminJson({ error: updateRes.error.message || 'Could not update user.' }, { status: 500 });
  }

  return adminJson({ ok: true, user: formatUserRow(updateRes.data) });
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
  if (!hasPermission(auth.adminRecord, 'can_manage_users')) {
    return adminJson({ error: 'Forbidden: missing Manage Users permission.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const userId = String(body?.userId || '').trim();
  if (!userId) {
    return adminJson({ error: 'userId is required.' }, { status: 400 });
  }
  if (userId === auth.user.id) {
    return adminJson({ error: 'You cannot revoke your own access.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: target } = await admin
    .from('admin_users')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (target?.role === 'superadmin' && auth.adminRecord.role !== 'superadmin') {
    return adminJson({ error: 'Only a superadmin can revoke another superadmin.' }, { status: 403 });
  }

  const { error } = await admin.from('admin_users').delete().eq('user_id', userId);
  if (error) {
    return adminJson({ error: error.message || 'Failed to revoke access.' }, { status: 500 });
  }

  return adminJson({ ok: true });
}
