import { revalidatePath, revalidateTag } from 'next/cache';
import { createSupabaseAdminClient, requireSupabaseAdmin } from '@/lib/supabase/server';
import { hasPermission } from '@/lib/supabase/permissions';
import {
  DEFAULT_REGISTRATION_FIELDS,
  formatFormFromDb,
  sanitizeFieldConfig,
} from '@/lib/supabase/registrations';
import { adminJson, isValidRecordId, verifySameOrigin } from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  if (!isValidRecordId(params.eventId)) {
    return adminJson({ error: 'Invalid event ID.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: event, error: evErr } = await admin
    .from('events')
    .select(
      'id, slug, title, date, time, venue, registration_enabled, registration_limit, registration_start, registration_end'
    )
    .eq('id', params.eventId)
    .maybeSingle();

  if (evErr) return adminJson({ error: evErr.message }, { status: 500 });
  if (!event) return adminJson({ error: 'Event not found.' }, { status: 404 });

  const { data: formRow } = await admin
    .from('event_forms')
    .select('*')
    .eq('event_id', event.id)
    .maybeSingle();

  let fieldRows = [];
  if (formRow) {
    const { data } = await admin
      .from('event_form_fields')
      .select('*')
      .eq('form_id', formRow.id)
      .order('position', { ascending: true });
    fieldRows = data || [];
  }

  return adminJson({
    ok: true,
    event: {
      id: event.id,
      slug: event.slug || event.id,
      title: event.title,
      date: event.date,
      time: event.time,
      venue: event.venue,
      registrationEnabled: Boolean(event.registration_enabled),
      registrationLimit: event.registration_limit,
      registrationStart: event.registration_start || '',
      registrationEnd: event.registration_end || '',
    },
    form: formRow ? formatFormFromDb(formRow, fieldRows) : null,
    defaultFields: DEFAULT_REGISTRATION_FIELDS,
  });
}

export async function PUT(request, { params }) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  if (!hasPermission(auth.adminRecord, 'can_edit', 'events')) {
    return adminJson({ error: 'Forbidden: missing Events edit permission.' }, { status: 403 });
  }
  if (!isValidRecordId(params.eventId)) {
    return adminJson({ error: 'Invalid event ID.' }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const admin = createSupabaseAdminClient();

  try {
    // 1. Update event registration settings if supplied
    if (body?.settings && typeof body.settings === 'object') {
      const s = body.settings;
      const limitVal =
        s.registrationLimit === '' || s.registrationLimit == null
          ? null
          : Math.max(0, Math.floor(Number(s.registrationLimit) || 0));

      const { error: evErr } = await admin
        .from('events')
        .update({
          registration_enabled: Boolean(s.registrationEnabled),
          registration_limit: limitVal,
          registration_start: s.registrationStart ? new Date(s.registrationStart).toISOString() : null,
          registration_end: s.registrationEnd ? new Date(s.registrationEnd).toISOString() : null,
        })
        .eq('id', params.eventId);

      if (evErr) throw evErr;
    }

    // 2. Upsert event_forms header & bump version if published fields change
    const sanitizedFields = sanitizeFieldConfig(body?.fields || []);
    const isPublished = Boolean(body?.isPublished);

    const { data: existingForm } = await admin
      .from('event_forms')
      .select('*')
      .eq('event_id', params.eventId)
      .maybeSingle();

    const nextVersion = existingForm
      ? isPublished
        ? (existingForm.version || 1) + 1
        : existingForm.version || 1
      : 1;

    const { data: savedForm, error: formErr } = await admin
      .from('event_forms')
      .upsert(
        {
          event_id: params.eventId,
          title: String(body?.title || 'Event Registration').trim().slice(0, 140),
          description: String(body?.description || '').trim().slice(0, 600),
          is_published: isPublished,
          version: nextVersion,
          fields_snapshot: sanitizedFields,
        },
        { onConflict: 'event_id' }
      )
      .select('*')
      .single();

    if (formErr) throw formErr;

    // 3. Replace editable fields for this form cleanly (old registrations keep immutable form_snapshot!)
    const { error: delErr } = await admin
      .from('event_form_fields')
      .delete()
      .eq('form_id', savedForm.id);
    if (delErr) throw delErr;

    let insertedFields = [];
    if (sanitizedFields.length > 0) {
      const { data, error: insErr } = await admin
        .from('event_form_fields')
        .insert(sanitizedFields.map((f) => ({ ...f, form_id: savedForm.id })))
        .select('*');
      if (insErr) throw insErr;
      insertedFields = data || [];
    }

    try {
      revalidateTag('content:events');
      revalidateTag('content:all');
      revalidatePath('/events');
    } catch {
      // Safe no-op
    }

    return adminJson({ ok: true, form: formatFormFromDb(savedForm, insertedFields) });
  } catch (error) {
    return adminJson({ error: error.message || 'Failed to save registration form.' }, { status: 500 });
  }
}
