import { NextResponse } from 'next/server';
import { createSupabaseAdminClient, requireSupabaseAdmin } from '@/lib/supabase/server';
import { hasPermission } from '@/lib/supabase/permissions';
import {
  ALLOWED_REG_STATUSES,
  buildRegistrationsCsv,
  formatRegistrationFromDb,
} from '@/lib/supabase/registrations';
import { adminJson, isValidRecordId } from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  if (!hasPermission(auth.adminRecord, 'can_edit', 'events') && auth.adminRecord.role !== 'viewer') {
    return adminJson({ error: 'Forbidden' }, { status: 403 });
  }
  if (!isValidRecordId(params.eventId)) {
    return adminJson({ error: 'Invalid event ID.' }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get('status') || 'all';
  const search = String(searchParams.get('q') || '').trim().toLowerCase();
  const format = searchParams.get('format') || 'json';

  const admin = createSupabaseAdminClient();
  const { data: event } = await admin
    .from('events')
    .select('id, slug, title, registration_limit')
    .eq('id', params.eventId)
    .maybeSingle();

  if (!event) {
    return adminJson({ error: 'Event not found.' }, { status: 404 });
  }

  const { data: allRows, error } = await admin
    .from('event_registrations')
    .select('*')
    .eq('event_id', event.id)
    .order('created_at', { ascending: false });

  if (error) {
    return adminJson({ error: error.message || 'Failed to load registrations.' }, { status: 500 });
  }

  const all = (allRows || []).map(formatRegistrationFromDb);
  const stats = {
    total: all.length,
    verified: all.filter((r) => r.status === 'verified').length,
    pending: all.filter((r) => r.status === 'pending').length,
    cancelled: all.filter((r) => r.status === 'cancelled').length,
    limit: typeof event.registration_limit === 'number' ? event.registration_limit : null,
    availableSeats:
      typeof event.registration_limit === 'number' && event.registration_limit > 0
        ? Math.max(0, event.registration_limit - all.filter((r) => r.status !== 'cancelled').length)
        : null,
  };

  const filtered = all.filter((reg) => {
    if (statusFilter !== 'all' && ALLOWED_REG_STATUSES.has(statusFilter) && reg.status !== statusFilter) {
      return false;
    }
    if (search) {
      const hay = `${reg.registrationNumber} ${reg.fullName} ${reg.email} ${reg.phone}`.toLowerCase();
      return hay.includes(search);
    }
    return true;
  });

  if (format === 'csv') {
    const { data: formRow } = await admin
      .from('event_forms')
      .select('id')
      .eq('event_id', event.id)
      .maybeSingle();
    let formFields = [];
    if (formRow) {
      const { data } = await admin
        .from('event_form_fields')
        .select('field_key, label')
        .eq('form_id', formRow.id)
        .order('position', { ascending: true });
      formFields = data || [];
    }

    const csv = buildRegistrationsCsv(filtered, formFields);
    const filename = `${(event.slug || event.id).replace(/[^a-z0-9-]+/gi, '-')}-registrations.csv`;
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, private',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  return adminJson({
    ok: true,
    stats,
    registrations: filtered,
  });
}
