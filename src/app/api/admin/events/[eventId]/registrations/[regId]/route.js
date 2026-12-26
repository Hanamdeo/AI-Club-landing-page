import { createSupabaseAdminClient, requireSupabaseAdmin } from '@/lib/supabase/server';
import { hasPermission } from '@/lib/supabase/permissions';
import {
  ALLOWED_REG_STATUSES,
  formatRegistrationFromDb,
} from '@/lib/supabase/registrations';
import { adminJson, isValidRecordId, verifySameOrigin } from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  if (!hasPermission(auth.adminRecord, 'can_edit', 'events')) {
    return adminJson({ error: 'Forbidden' }, { status: 403 });
  }
  if (!isValidRecordId(params.eventId) || !isValidRecordId(params.regId)) {
    return adminJson({ error: 'Invalid ID.' }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const status = String(body?.status || '');
  if (!ALLOWED_REG_STATUSES.has(status)) {
    return adminJson({ error: 'Invalid status. Use pending, verified, or cancelled.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('event_registrations')
    .update({ status })
    .eq('id', params.regId)
    .eq('event_id', params.eventId)
    .select('*')
    .maybeSingle();

  if (error) return adminJson({ error: error.message }, { status: 500 });
  if (!data) return adminJson({ error: 'Registration not found.' }, { status: 404 });

  return adminJson({ ok: true, registration: formatRegistrationFromDb(data) });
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
  if (!hasPermission(auth.adminRecord, 'can_delete', 'events')) {
    return adminJson({ error: 'Forbidden: missing delete permission.' }, { status: 403 });
  }
  if (!isValidRecordId(params.eventId) || !isValidRecordId(params.regId)) {
    return adminJson({ error: 'Invalid ID.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from('event_registrations')
    .delete()
    .eq('id', params.regId)
    .eq('event_id', params.eventId);

  if (error) return adminJson({ error: error.message }, { status: 500 });
  return adminJson({ ok: true });
}
