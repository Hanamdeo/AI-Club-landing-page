import { NextResponse } from 'next/server';
import { createSupabaseAdminClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import {
  formatFormFromDb,
  validateRegistrationAnswers,
} from '@/lib/supabase/registrations';
import { getClientIp, verifySameOrigin } from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

// Simple per-IP submission rate limiter (max 15 registrations per 10 min)
const WINDOW_MS = 10 * 60 * 1000;
const MAX_SUBMITS = 15;
const submitAttempts = new Map();

function checkSubmitRateLimit(ip) {
  const now = Date.now();
  const entry = submitAttempts.get(ip);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    submitAttempts.set(ip, { count: 1, firstAt: now });
    return true;
  }
  if (entry.count >= MAX_SUBMITS) return false;
  entry.count += 1;
  return true;
}

async function resolveEventBySlugOrId(admin, slug) {
  const clean = String(slug || '').trim();
  if (!clean) return null;
  const bySlug = await admin
    .from('events')
    .select(
      'id, slug, title, description, date, end_date, time, venue, category, seats, status, prerequisites, coordinator, image_url, registration_enabled, registration_limit, registration_start, registration_end, registration_url, registration_status'
    )
    .eq('slug', clean)
    .maybeSingle();

  if (bySlug.data) return bySlug.data;

  const byId = await admin
    .from('events')
    .select(
      'id, slug, title, description, date, end_date, time, venue, category, seats, status, prerequisites, coordinator, image_url, registration_enabled, registration_limit, registration_start, registration_end, registration_url, registration_status'
    )
    .eq('id', clean)
    .maybeSingle();

  return byId.data || null;
}

function getRegistrationState(event, form, activeCount) {
  const now = Date.now();
  if (!event.registration_enabled) {
    return { open: false, reason: 'Registration is currently disabled for this event.' };
  }
  if (!form || !form.is_published) {
    return { open: false, reason: 'Registration form has not been published yet.' };
  }
  if (event.registration_start && now < new Date(event.registration_start).getTime()) {
    return { open: false, reason: 'Registration has not opened yet.' };
  }
  if (event.registration_end && now > new Date(event.registration_end).getTime()) {
    return { open: false, reason: 'Registration deadline has passed.' };
  }
  if (
    typeof event.registration_limit === 'number' &&
    event.registration_limit > 0 &&
    activeCount >= event.registration_limit
  ) {
    return { open: false, reason: 'All seats for this event have been filled.' };
  }
  return { open: true, reason: '' };
}

export async function GET(_request, { params }) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 500 });
  }

  const admin = createSupabaseAdminClient();
  const event = await resolveEventBySlugOrId(admin, params.slug);
  if (!event) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  }

  const { data: formRow } = await admin
    .from('event_forms')
    .select('*')
    .eq('event_id', event.id)
    .maybeSingle();

  let fieldRows = [];
  if (formRow?.is_published) {
    const { data } = await admin
      .from('event_form_fields')
      .select('*')
      .eq('form_id', formRow.id)
      .order('position', { ascending: true });
    fieldRows = data || [];
  }

  const { count: activeCountRaw } = await admin
    .from('event_registrations')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', event.id)
    .neq('status', 'cancelled');

  const activeCount = activeCountRaw || 0;
  const formattedForm = formRow?.is_published ? formatFormFromDb(formRow, fieldRows) : null;
  const state = getRegistrationState(event, formRow, activeCount);
  const availableSeats =
    typeof event.registration_limit === 'number' && event.registration_limit > 0
      ? Math.max(0, event.registration_limit - activeCount)
      : null;

  return NextResponse.json(
    {
      event: {
        id: event.id,
        slug: event.slug || event.id,
        title: event.title,
        description: event.description,
        date: event.date,
        endDate: event.end_date,
        time: event.time,
        venue: event.venue,
        category: event.category,
        prerequisites: event.prerequisites,
        coordinator: event.coordinator,
        imageUrl: event.image_url,
        registrationEnabled: Boolean(event.registration_enabled),
        registrationLimit: event.registration_limit,
        registrationStart: event.registration_start,
        registrationEnd: event.registration_end,
      },
      form: formattedForm,
      registrationState: {
        ...state,
        activeCount,
        availableSeats,
      },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request, { params }) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  if (!checkSubmitRateLimit(ip)) {
    return NextResponse.json(
      { error: 'Too many submissions from your network. Please wait a few minutes.' },
      { status: 429 }
    );
  }

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: 'Database not configured.' }, { status: 500 });
  }

  const rawText = await request.text();
  if (rawText.length > 128 * 1024) {
    return NextResponse.json({ error: 'Submission payload is too large.' }, { status: 413 });
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  // Honeypot anti-spam field (must stay empty)
  if (body?.website) {
    return NextResponse.json({ error: 'Spam detected.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const event = await resolveEventBySlugOrId(admin, params.slug);
  if (!event) {
    return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
  }

  const { data: formRow } = await admin
    .from('event_forms')
    .select('*')
    .eq('event_id', event.id)
    .eq('is_published', true)
    .maybeSingle();

  if (!formRow) {
    return NextResponse.json(
      { error: 'Registration form is not published yet.' },
      { status: 400 }
    );
  }

  const { data: fieldRows } = await admin
    .from('event_form_fields')
    .select('*')
    .eq('form_id', formRow.id)
    .order('position', { ascending: true });

  const fields = (fieldRows || []).length > 0 ? fieldRows : formRow.fields_snapshot || [];
  const validation = validateRegistrationAnswers(fields, body?.answers || {});
  if (!validation.valid) {
    return NextResponse.json(
      { error: 'Please fix the highlighted fields.', fieldErrors: validation.errors },
      { status: 400 }
    );
  }

  // Extract canonical participant columns
  const cleaned = validation.cleaned;
  const fullName =
    cleaned.full_name || cleaned.name || String(body?.fullName || '').trim();
  const email =
    cleaned.email || cleaned.email_address || String(body?.email || '').trim().toLowerCase();
  const phone =
    cleaned.phone || cleaned.phone_number || cleaned.mobile || String(body?.phone || '').trim();

  if (!fullName || !email) {
    return NextResponse.json(
      {
        error: 'Full Name and Email Address are required.',
        fieldErrors: {
          ...(!fullName ? { full_name: 'Full Name is required.' } : {}),
          ...(!email ? { email: 'Email Address is required.' } : {}),
        },
      },
      { status: 400 }
    );
  }

  const { data: rpcRes, error: rpcErr } = await admin.rpc('submit_event_registration', {
    p_event_id: event.id,
    p_full_name: fullName,
    p_email: email,
    p_phone: phone,
    p_answers: cleaned,
  });

  if (rpcErr) {
    return NextResponse.json(
      { error: rpcErr.message || 'Could not submit registration.' },
      { status: 500 }
    );
  }

  if (!rpcRes?.ok) {
    const code = rpcRes?.code;
    const status =
      code === 'DUPLICATE_REGISTRATION' || code === 'CAPACITY_REACHED'
        ? 409
        : code === 'EVENT_NOT_FOUND'
          ? 404
          : 400;
    return NextResponse.json(
      { error: rpcRes?.error || 'Registration could not be completed.', code },
      { status }
    );
  }

  return NextResponse.json({ ok: true, registration: rpcRes.registration }, { status: 201 });
}
