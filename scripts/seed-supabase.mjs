import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { EVENTS } from '../src/data/events.js';
import { PROJECTS } from '../src/data/projects.js';
import { TEAM_MEMBERS } from '../src/data/team.js';
import { DISCUSSIONS } from '../src/data/discussions.js';
import { RESEARCH_TRACKS, COMPUTE_SPECS } from '../src/data/research.js';
import { AI_NEWS } from '../src/data/aiNews.js';
import { ANNOUNCEMENTS } from '../src/data/announcements.js';
import { BLOG_POSTS } from '../src/data/blog.js';
import { CLUB_INFO } from '../src/data/clubInfo.js';
import { GALLERY_ITEMS } from '../src/data/gallery.js';

function loadEnvLocal() {
  const filePath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

const s = (val, fallback = '') => (val == null ? fallback : String(val));
const arr = (val) => (Array.isArray(val) ? val : []);
const bool = (val) => Boolean(val);

async function upsertRows(sb, table, rows, conflict = 'id') {
  if (!rows.length) {
    console.log(`  ${table.padEnd(18)} skipped (0 rows)`);
    return;
  }
  const { error } = await sb.from(table).upsert(rows, { onConflict: conflict });
  if (error) throw new Error(`Failed seeding "${table}": ${error.message}`);
  console.log(`  ${table.padEnd(18)} seeded ${rows.length} rows`);
}

async function main() {
  loadEnvLocal();
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local');
    process.exit(1);
  }

  const sb = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log('1. Syncing admin_users from auth.users...');
  const { data: authData, error: authErr } = await sb.auth.admin.listUsers();
  if (authErr) throw authErr;
  const adminRows = (authData?.users || []).map((u) => ({
    user_id: u.id,
    email: u.email,
    role: 'admin',
  }));
  if (adminRows.length) {
    await upsertRows(sb, 'admin_users', adminRows, 'user_id');
  }

  console.log('\n2. Seeding content collections...');
  await upsertRows(
    sb,
    'events',
    EVENTS.map((e) => ({
      id: s(e.id),
      slug: s(e.slug || e.id),
      title: s(e.title),
      description: s(e.description),
      date: s(e.date),
      end_date: s(e.endDate),
      time: s(e.time),
      venue: s(e.venue),
      category: s(e.category),
      registration_url: s(e.registrationUrl),
      registration_status: s(e.registrationStatus, 'open'),
      featured: bool(e.featured),
      image_url: s(e.featuredImage || e.imageUrl),
      image_path: s(e.imagePath),
      seats: s(e.seats),
      status: s(e.status, 'upcoming'),
      prerequisites: s(e.prerequisites),
      coordinator: s(e.coordinator),
    }))
  );

  await upsertRows(
    sb,
    'projects',
    PROJECTS.map((p) => ({
      id: s(p.id),
      title: s(p.title),
      description: s(p.description),
      category: s(p.category),
      contributors: arr(p.contributors),
      technologies: arr(p.technologies),
      github: s(p.github),
      live_demo: s(p.liveDemo),
      featured: bool(p.featured),
      status: s(p.status, 'In progress'),
      status_code: s(p.statusCode, 'draft'),
      benchmarks: arr(p.benchmarks),
    }))
  );

  await upsertRows(
    sb,
    'team_members',
    TEAM_MEMBERS.map((m, idx) => ({
      id: s(m.id),
      name: s(m.name),
      role: s(m.role),
      department: s(m.department),
      affiliation: s(m.affiliation),
      bio: s(m.bio),
      initials: s(m.initials),
      domain: s(m.domain),
      category: s(m.category),
      level: s(m.level),
      level_title: s(m.levelTitle),
      github: s(m.github),
      linkedin: s(m.linkedin),
      email: s(m.email),
      featured: bool(m.featured),
      image_url: s(m.imageUrl || m.photo),
      image_path: s(m.imagePath),
      sort_order: idx,
    }))
  );

  await upsertRows(
    sb,
    'discussions',
    DISCUSSIONS.map((d) => ({
      id: s(d.id),
      topic: s(d.topic),
      abstract: s(d.abstract),
      date: s(d.date),
      time: s(d.time),
      venue: s(d.venue),
      category: s(d.category),
      moderator: s(d.moderator),
      registration_url: s(d.registrationUrl),
      registration_status: s(d.registrationStatus, 'open'),
      featured: bool(d.featured),
      status: s(d.status, 'upcoming'),
      resources: arr(d.resources),
      prerequisites: s(d.prerequisites),
      image_url: s(d.imageUrl || d.image),
      image_path: s(d.imagePath),
    }))
  );

  await upsertRows(
    sb,
    'research_tracks',
    RESEARCH_TRACKS.map((r) => ({
      id: s(r.id),
      title: s(r.title),
      lead: s(r.lead),
      focus: s(r.focus),
      publications: arr(r.publications),
      technologies: arr(r.technologies),
      cluster_allocation: s(r.clusterAllocation),
      featured: bool(r.featured ?? true),
    }))
  );

  await upsertRows(
    sb,
    'ai_news',
    AI_NEWS.map((n) => ({
      id: s(n.id),
      headline: s(n.headline),
      summary: s(n.summary),
      source: s(n.source),
      date: s(n.date),
      category: s(n.category),
      url: s(n.url),
      featured: bool(n.featured),
      impact_level: s(n.impactLevel, 'Medium'),
      tags: arr(n.tags),
    }))
  );

  await upsertRows(
    sb,
    'announcements',
    ANNOUNCEMENTS.map((a) => ({
      id: s(a.id),
      title: s(a.title),
      content: s(a.content),
      date: s(a.date),
      expires_at: s(a.expiresAt),
      urgency: s(a.urgency, 'normal'),
      action_text: s(a.actionText),
      action_link: s(a.actionLink),
      featured: bool(a.featured),
      status: s(a.status, 'active'),
    }))
  );

  await upsertRows(
    sb,
    'blog_posts',
    BLOG_POSTS.map((b) => ({
      id: s(b.id),
      slug: s(b.slug || b.id),
      title: s(b.title),
      summary: s(b.summary),
      author: s(b.author),
      author_role: s(b.authorRole),
      publish_date: s(b.publishDate),
      read_time: s(b.readTime),
      category: s(b.category),
      tags: arr(b.tags),
      status: s(b.status, 'draft'),
      featured: bool(b.featured),
      references: arr(b.references),
      body: s(b.body),
    }))
  );

  await upsertRows(
    sb,
    'gallery_items',
    GALLERY_ITEMS.map((g) => ({
      id: s(g.id),
      title: s(g.title),
      category: s(g.category),
      date: s(g.date),
      caption: s(g.caption),
      event_slug: s(g.eventSlug),
      event_title: s(g.eventTitle),
      alt: s(g.alt),
      featured: bool(g.featured),
      image_url: s(g.image || g.imageUrl),
      image_path: s(g.imagePath),
    }))
  );

  await upsertRows(
    sb,
    'site_settings',
    [
      { key: 'club_info', value: CLUB_INFO || {} },
      { key: 'compute_specs', value: COMPUTE_SPECS || {} },
    ],
    'key'
  );

  console.log('\nPhase 2 complete: all existing content seeded idempotently.');
}

main().catch((err) => {
  console.error('Seed error:', err.message || err);
  process.exit(1);
});
