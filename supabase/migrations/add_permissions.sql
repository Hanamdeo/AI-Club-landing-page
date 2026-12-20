-- ============================================================================
-- Add granular permissions & section access to public.admin_users
-- Safe to run multiple times (idempotent).
-- Run in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

alter table public.admin_users
  add column if not exists permissions jsonb not null default '{
    "can_create": true,
    "can_edit": true,
    "can_delete": true,
    "can_feature": true,
    "can_upload": true,
    "can_manage_users": false
  }'::jsonb;

alter table public.admin_users
  add column if not exists allowed_sections text[] not null default '{}';

-- Ensure the primary owner account is superadmin with full permissions
update public.admin_users
set
  role = 'superadmin',
  permissions = '{
    "can_create": true,
    "can_edit": true,
    "can_delete": true,
    "can_feature": true,
    "can_upload": true,
    "can_manage_users": true
  }'::jsonb,
  allowed_sections = '{}'
where lower(email) = 'aiclub@admin.com';

-- If no superadmin exists yet, promote the oldest admin_users row
update public.admin_users
set
  role = 'superadmin',
  permissions = '{
    "can_create": true,
    "can_edit": true,
    "can_delete": true,
    "can_feature": true,
    "can_upload": true,
    "can_manage_users": true
  }'::jsonb
where user_id = (
  select user_id from public.admin_users order by created_at asc limit 1
)
and not exists (
  select 1 from public.admin_users where role = 'superadmin'
);
