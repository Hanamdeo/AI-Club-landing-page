-- ============================================================================
-- AI Club Web — Supabase Postgres Schema & Row-Level Security (RLS)
-- Run this entire script in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- Helper trigger to automatically keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Admin Allowlist (links Supabase Auth users who can manage /manali)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

drop policy if exists "Admins can read own membership" on public.admin_users;
create policy "Admins can read own membership"
  on public.admin_users for select
  to authenticated
  using (auth.uid() = user_id);

-- Helper function for RLS checks
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. Events
-- ----------------------------------------------------------------------------
create table if not exists public.events (
  id text primary key,
  slug text unique,
  title text not null default '',
  description text not null default '',
  date text not null default '',
  end_date text not null default '',
  time text not null default '',
  venue text not null default '',
  category text not null default '',
  registration_url text not null default '',
  registration_status text not null default 'open',
  featured boolean not null default false,
  image_url text not null default '',
  image_path text not null default '',
  seats text not null default '',
  status text not null default 'upcoming',
  prerequisites text not null default '',
  coordinator text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_events_featured on public.events (featured);
create index if not exists idx_events_date on public.events (date);

-- ----------------------------------------------------------------------------
-- 3. Projects
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id text primary key,
  title text not null default '',
  description text not null default '',
  category text not null default '',
  contributors text[] not null default '{}',
  technologies text[] not null default '{}',
  github text not null default '',
  live_demo text not null default '',
  featured boolean not null default false,
  status text not null default 'In progress',
  status_code text not null default 'draft',
  benchmarks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_projects_featured on public.projects (featured);

-- ----------------------------------------------------------------------------
-- 4. Team Members (uses Storage bucket: team-photos)
-- ----------------------------------------------------------------------------
create table if not exists public.team_members (
  id text primary key,
  name text not null default '',
  role text not null default '',
  department text not null default '',
  affiliation text not null default '',
  bio text not null default '',
  initials text not null default '',
  domain text not null default '',
  category text not null default '',
  level text not null default '',
  level_title text not null default '',
  github text not null default '',
  linkedin text not null default '',
  email text not null default '',
  featured boolean not null default false,
  image_url text not null default '',
  image_path text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_team_featured on public.team_members (featured);
create index if not exists idx_team_sort on public.team_members (sort_order);

-- ----------------------------------------------------------------------------
-- 5. Discussions / GD Archive (uses Storage bucket: gd-images)
-- ----------------------------------------------------------------------------
create table if not exists public.discussions (
  id text primary key,
  topic text not null default '',
  abstract text not null default '',
  date text not null default '',
  time text not null default '',
  venue text not null default '',
  category text not null default '',
  moderator text not null default '',
  registration_url text not null default '',
  registration_status text not null default 'open',
  featured boolean not null default false,
  status text not null default 'upcoming',
  resources jsonb not null default '[]'::jsonb,
  prerequisites text not null default '',
  image_url text not null default '',
  image_path text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_discussions_featured on public.discussions (featured);
create index if not exists idx_discussions_date on public.discussions (date);

-- ----------------------------------------------------------------------------
-- 6. Research Tracks
-- ----------------------------------------------------------------------------
create table if not exists public.research_tracks (
  id text primary key,
  title text not null default '',
  lead text not null default '',
  focus text not null default '',
  publications text[] not null default '{}',
  technologies text[] not null default '{}',
  cluster_allocation text not null default '',
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_research_featured on public.research_tracks (featured);

-- ----------------------------------------------------------------------------
-- 7. AI Radar / News
-- ----------------------------------------------------------------------------
create table if not exists public.ai_news (
  id text primary key,
  headline text not null default '',
  summary text not null default '',
  source text not null default '',
  date text not null default '',
  category text not null default '',
  url text not null default '',
  featured boolean not null default false,
  impact_level text not null default 'Medium',
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ai_news_featured on public.ai_news (featured);
create index if not exists idx_ai_news_date on public.ai_news (date);

-- ----------------------------------------------------------------------------
-- 8. Announcements
-- ----------------------------------------------------------------------------
create table if not exists public.announcements (
  id text primary key,
  title text not null default '',
  content text not null default '',
  date text not null default '',
  expires_at text not null default '',
  urgency text not null default 'normal',
  action_text text not null default '',
  action_link text not null default '',
  featured boolean not null default false,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_announcements_featured on public.announcements (featured);

-- ----------------------------------------------------------------------------
-- 9. Blog Posts
-- ----------------------------------------------------------------------------
create table if not exists public.blog_posts (
  id text primary key,
  slug text unique,
  title text not null default '',
  summary text not null default '',
  author text not null default '',
  author_role text not null default '',
  publish_date text not null default '',
  read_time text not null default '',
  category text not null default '',
  tags text[] not null default '{}',
  status text not null default 'draft',
  featured boolean not null default false,
  "references" jsonb not null default '[]'::jsonb,
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_blog_featured on public.blog_posts (featured);
create index if not exists idx_blog_status on public.blog_posts (status);

-- ----------------------------------------------------------------------------
-- 10. Event Gallery (uses Storage bucket: gallery-images)
-- ----------------------------------------------------------------------------
create table if not exists public.gallery_items (
  id text primary key,
  title text not null default '',
  category text not null default '',
  date text not null default '',
  caption text not null default '',
  event_slug text not null default '',
  event_title text not null default '',
  alt text not null default '',
  featured boolean not null default false,
  image_url text not null default '',
  image_path text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_gallery_featured on public.gallery_items (featured);

-- ----------------------------------------------------------------------------
-- 11. Site Settings (singletons: 'club_info' and 'compute_specs')
-- ----------------------------------------------------------------------------
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Apply updated_at triggers + RLS policies uniformly
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'events',
    'projects',
    'team_members',
    'discussions',
    'research_tracks',
    'ai_news',
    'announcements',
    'blog_posts',
    'gallery_items',
    'site_settings'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl, tbl
    );

    execute format('alter table public.%I enable row level security', tbl);

    execute format('drop policy if exists "Public read %I" on public.%I', tbl, tbl);
    execute format(
      'create policy "Public read %I" on public.%I for select to anon, authenticated using (true)',
      tbl, tbl
    );

    execute format('drop policy if exists "Admin write %I" on public.%I', tbl, tbl);
    execute format(
      'create policy "Admin write %I" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      tbl, tbl
    );
  end loop;
end $$;
