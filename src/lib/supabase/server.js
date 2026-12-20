import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import {
  ALLOWED_ROLES,
  normalizeAllowedSections,
  normalizePermissions,
} from './permissions';

export function getSupabaseUrl() {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
}

export function getSupabasePublishableKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  );
}

export function getSupabaseSecretKey() {
  return (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  );
}

export function isSupabaseServerConfigured() {
  return Boolean(getSupabaseUrl() && getSupabaseSecretKey());
}

/**
 * SSR client that reads/writes Auth session cookies (uses publishable key + RLS).
 */
export function createSupabaseServerClient() {
  const cookieStore = cookies();
  return createServerClient(getSupabaseUrl(), getSupabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where setting cookies is a no-op
        }
      },
    },
  });
}

/**
 * Server-only privileged client (bypasses RLS). NEVER import in client components.
 */
export function createSupabaseAdminClient() {
  const url = getSupabaseUrl();
  const key = getSupabaseSecretKey();
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in server environment.');
  }
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Verifies the caller is signed in via Supabase Auth AND present in public.admin_users.
 */
export async function requireSupabaseAdmin() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false, status: 401, user: null, reason: 'Not authenticated' };
  }

  const admin = createSupabaseAdminClient();
  let row = null;
  let roleError = null;

  const fullRes = await admin
    .from('admin_users')
    .select('user_id, email, role, permissions, allowed_sections')
    .eq('user_id', user.id)
    .maybeSingle();

  if (fullRes.error && /column .* does not exist/i.test(fullRes.error.message || '')) {
    const basicRes = await admin
      .from('admin_users')
      .select('user_id, email, role')
      .eq('user_id', user.id)
      .maybeSingle();
    row = basicRes.data;
    roleError = basicRes.error;
  } else {
    row = fullRes.data;
    roleError = fullRes.error;
  }

  if (roleError || !row || !ALLOWED_ROLES.has(row.role)) {
    return {
      ok: false,
      status: 403,
      user,
      reason: 'Account is not authorized as an admin',
    };
  }

  const normalizedRecord = {
    ...row,
    permissions: normalizePermissions(row.role, row.permissions),
    allowed_sections: normalizeAllowedSections(row.allowed_sections),
  };

  return { ok: true, status: 200, user, adminRecord: normalizedRecord };
}
