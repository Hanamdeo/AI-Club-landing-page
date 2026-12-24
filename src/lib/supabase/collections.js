import { EVENTS } from '@/data/events';
import { PROJECTS } from '@/data/projects';
import { TEAM_MEMBERS } from '@/data/team';
import { DISCUSSIONS } from '@/data/discussions';
import { RESEARCH_TRACKS, COMPUTE_SPECS } from '@/data/research';
import { AI_NEWS } from '@/data/aiNews';
import { ANNOUNCEMENTS } from '@/data/announcements';
import { BLOG_POSTS } from '@/data/blog';
import { CLUB_INFO } from '@/data/clubInfo';
import { GALLERY_ITEMS } from '@/data/gallery';

export const COLLECTION_NAMES = {
  events: 'Events',
  projects: 'Projects',
  team: 'Team',
  discussions: 'Discussions',
  research: 'Research tracks',
  compute: 'Compute specs',
  news: 'AI radar',
  announcements: 'Announcements',
  blog: 'Blog posts',
  about: 'About & club info',
  gallery: 'Event gallery',
};

export const COLLECTION_CONFIG = {
  events: { table: 'events', type: 'list', orderBy: 'created_at', ascending: false },
  projects: { table: 'projects', type: 'list', orderBy: 'created_at', ascending: false },
  team: {
    table: 'team_members',
    type: 'list',
    orderBy: 'sort_order',
    ascending: true,
    imageBucket: process.env.SUPABASE_TEAM_BUCKET || 'team-photos',
  },
  discussions: {
    table: 'discussions',
    type: 'list',
    orderBy: 'created_at',
    ascending: false,
    imageBucket: process.env.SUPABASE_GD_BUCKET || 'gd-images',
  },
  research: { table: 'research_tracks', type: 'list', orderBy: 'created_at', ascending: false },
  compute: { table: 'site_settings', type: 'singleton', settingKey: 'compute_specs' },
  news: { table: 'ai_news', type: 'list', orderBy: 'created_at', ascending: false },
  announcements: { table: 'announcements', type: 'list', orderBy: 'created_at', ascending: false },
  blog: { table: 'blog_posts', type: 'list', orderBy: 'created_at', ascending: false },
  about: { table: 'site_settings', type: 'singleton', settingKey: 'club_info' },
  gallery: {
    table: 'gallery_items',
    type: 'list',
    orderBy: 'created_at',
    ascending: false,
    imageBucket: process.env.SUPABASE_GALLERY_BUCKET || 'gallery-images',
  },
};

export const ALLOWED_IMAGE_BUCKETS = new Set([
  process.env.SUPABASE_TEAM_BUCKET || 'team-photos',
  process.env.SUPABASE_GALLERY_BUCKET || 'gallery-images',
  process.env.SUPABASE_GD_BUCKET || 'gd-images',
]);

export const STATIC_FALLBACKS = {
  events: EVENTS,
  projects: PROJECTS,
  team: TEAM_MEMBERS,
  discussions: DISCUSSIONS,
  research: RESEARCH_TRACKS,
  compute: COMPUTE_SPECS,
  news: AI_NEWS,
  announcements: ANNOUNCEMENTS,
  blog: BLOG_POSTS,
  about: CLUB_INFO,
  gallery: GALLERY_ITEMS,
};

const s = (v, fb = '') => (v == null ? fb : String(v));
const arr = (v) => (Array.isArray(v) ? v : []);
const bool = (v) => Boolean(v);

export function fromDb(collection, row) {
  if (!row) return row;
  const meta = row.updated_at ? { updatedAt: row.updated_at } : {};
  switch (collection) {
    case 'events':
      return {
        ...meta,
        id: row.id,
        slug: row.slug || row.id,
        title: row.title,
        description: row.description,
        date: row.date,
        endDate: row.end_date,
        time: row.time,
        venue: row.venue,
        category: row.category,
        registrationUrl: row.registration_url,
        registrationStatus: row.registration_status,
        featured: bool(row.featured),
        featuredImage: row.image_url,
        imagePath: row.image_path,
        seats: row.seats,
        status: row.status,
        prerequisites: row.prerequisites,
        coordinator: row.coordinator,
        registrationEnabled: bool(row.registration_enabled),
        registrationLimit:
          typeof row.registration_limit === 'number' ? row.registration_limit : null,
        registrationStart: row.registration_start || '',
        registrationEnd: row.registration_end || '',
      };
    case 'projects':
      return {
        ...meta,
        id: row.id,
        title: row.title,
        description: row.description,
        category: row.category,
        contributors: arr(row.contributors),
        technologies: arr(row.technologies),
        github: row.github,
        liveDemo: row.live_demo,
        featured: bool(row.featured),
        status: row.status,
        statusCode: row.status_code,
        benchmarks: arr(row.benchmarks),
      };
    case 'team':
      return {
        ...meta,
        id: row.id,
        name: row.name,
        role: row.role,
        department: row.department,
        affiliation: row.affiliation,
        bio: row.bio,
        initials: row.initials,
        domain: row.domain,
        category: row.category,
        level: row.level,
        levelTitle: row.level_title,
        github: row.github,
        linkedin: row.linkedin,
        email: row.email,
        featured: bool(row.featured),
        imageUrl: row.image_url,
        imagePath: row.image_path,
        sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
      };
    case 'discussions':
      return {
        ...meta,
        id: row.id,
        topic: row.topic,
        abstract: row.abstract,
        date: row.date,
        time: row.time,
        venue: row.venue,
        category: row.category,
        moderator: row.moderator,
        registrationUrl: row.registration_url,
        registrationStatus: row.registration_status,
        featured: bool(row.featured),
        status: row.status,
        resources: arr(row.resources),
        prerequisites: row.prerequisites,
        imageUrl: row.image_url,
        imagePath: row.image_path,
      };
    case 'research':
      return {
        ...meta,
        id: row.id,
        title: row.title,
        lead: row.lead,
        focus: row.focus,
        publications: arr(row.publications),
        technologies: arr(row.technologies),
        clusterAllocation: row.cluster_allocation,
        featured: bool(row.featured),
      };
    case 'news':
      return {
        ...meta,
        id: row.id,
        headline: row.headline,
        summary: row.summary,
        source: row.source,
        date: row.date,
        category: row.category,
        url: row.url,
        featured: bool(row.featured),
        impactLevel: row.impact_level,
        tags: arr(row.tags),
      };
    case 'announcements':
      return {
        ...meta,
        id: row.id,
        title: row.title,
        content: row.content,
        date: row.date,
        expiresAt: row.expires_at,
        urgency: row.urgency,
        actionText: row.action_text,
        actionLink: row.action_link,
        featured: bool(row.featured),
        status: row.status,
      };
    case 'blog':
      return {
        ...meta,
        id: row.id,
        slug: row.slug || row.id,
        title: row.title,
        summary: row.summary,
        author: row.author,
        authorRole: row.author_role,
        publishDate: row.publish_date,
        readTime: row.read_time,
        category: row.category,
        tags: arr(row.tags),
        status: row.status,
        featured: bool(row.featured),
        references: arr(row.references),
        body: row.body,
      };
    case 'gallery':
      return {
        ...meta,
        id: row.id,
        title: row.title,
        category: row.category,
        date: row.date,
        caption: row.caption,
        eventSlug: row.event_slug,
        eventTitle: row.event_title,
        alt: row.alt,
        featured: bool(row.featured),
        image: row.image_url,
        imagePath: row.image_path,
      };
    default:
      return row;
  }
}

export function toDb(collection, item, index = 0) {
  const id = s(item?.id || `${collection}-${Date.now()}`);
  switch (collection) {
    case 'events':
      return {
        id,
        slug: s(item.slug || id),
        title: s(item.title),
        description: s(item.description),
        date: s(item.date),
        end_date: s(item.endDate),
        time: s(item.time),
        venue: s(item.venue),
        category: s(item.category),
        registration_url: s(item.registrationUrl),
        registration_status: s(item.registrationStatus, 'open'),
        featured: bool(item.featured),
        image_url: s(item.featuredImage || item.imageUrl),
        image_path: s(item.imagePath),
        seats: s(item.seats),
        status: s(item.status, 'upcoming'),
        prerequisites: s(item.prerequisites),
        coordinator: s(item.coordinator),
        ...(item.registrationEnabled !== undefined
          ? { registration_enabled: bool(item.registrationEnabled) }
          : {}),
        ...(item.registrationLimit !== undefined
          ? {
              registration_limit:
                item.registrationLimit === '' || item.registrationLimit == null
                  ? null
                  : Math.max(0, Number(item.registrationLimit) || 0),
            }
          : {}),
        ...(item.registrationStart !== undefined
          ? { registration_start: item.registrationStart || null }
          : {}),
        ...(item.registrationEnd !== undefined
          ? { registration_end: item.registrationEnd || null }
          : {}),
      };
    case 'projects':
      return {
        id,
        title: s(item.title),
        description: s(item.description),
        category: s(item.category),
        contributors: arr(item.contributors),
        technologies: arr(item.technologies),
        github: s(item.github),
        live_demo: s(item.liveDemo),
        featured: bool(item.featured),
        status: s(item.status, 'In progress'),
        status_code: s(item.statusCode, 'draft'),
        benchmarks: arr(item.benchmarks),
      };
    case 'team':
      return {
        id,
        name: s(item.name),
        role: s(item.role),
        department: s(item.department),
        affiliation: s(item.affiliation),
        bio: s(item.bio),
        initials: s(item.initials),
        domain: s(item.domain),
        category: s(item.category),
        level: s(item.level),
        level_title: s(item.levelTitle),
        github: s(item.github),
        linkedin: s(item.linkedin),
        email: s(item.email),
        featured: bool(item.featured),
        image_url: s(item.imageUrl || item.photo),
        image_path: s(item.imagePath),
        sort_order: typeof item.sortOrder === 'number' ? item.sortOrder : index,
      };
    case 'discussions':
      return {
        id,
        topic: s(item.topic),
        abstract: s(item.abstract),
        date: s(item.date),
        time: s(item.time),
        venue: s(item.venue),
        category: s(item.category),
        moderator: s(item.moderator),
        registration_url: s(item.registrationUrl),
        registration_status: s(item.registrationStatus, 'open'),
        featured: bool(item.featured),
        status: s(item.status, 'upcoming'),
        resources: arr(item.resources),
        prerequisites: s(item.prerequisites),
        image_url: s(item.imageUrl || item.image),
        image_path: s(item.imagePath),
      };
    case 'research':
      return {
        id,
        title: s(item.title),
        lead: s(item.lead),
        focus: s(item.focus),
        publications: arr(item.publications),
        technologies: arr(item.technologies),
        cluster_allocation: s(item.clusterAllocation),
        featured: bool(item.featured),
      };
    case 'news':
      return {
        id,
        headline: s(item.headline),
        summary: s(item.summary),
        source: s(item.source),
        date: s(item.date),
        category: s(item.category),
        url: s(item.url),
        featured: bool(item.featured),
        impact_level: s(item.impactLevel, 'Medium'),
        tags: arr(item.tags),
      };
    case 'announcements':
      return {
        id,
        title: s(item.title),
        content: s(item.content),
        date: s(item.date),
        expires_at: s(item.expiresAt),
        urgency: s(item.urgency, 'normal'),
        action_text: s(item.actionText),
        action_link: s(item.actionLink),
        featured: bool(item.featured),
        status: s(item.status, 'active'),
      };
    case 'blog':
      return {
        id,
        slug: s(item.slug || id),
        title: s(item.title),
        summary: s(item.summary),
        author: s(item.author),
        author_role: s(item.authorRole),
        publish_date: s(item.publishDate),
        read_time: s(item.readTime),
        category: s(item.category),
        tags: arr(item.tags),
        status: s(item.status, 'draft'),
        featured: bool(item.featured),
        references: arr(item.references),
        body: s(item.body),
      };
    case 'gallery':
      return {
        id,
        title: s(item.title),
        category: s(item.category),
        date: s(item.date),
        caption: s(item.caption),
        event_slug: s(item.eventSlug),
        event_title: s(item.eventTitle),
        alt: s(item.alt),
        featured: bool(item.featured),
        image_url: s(item.image || item.imageUrl),
        image_path: s(item.imagePath),
      };
    default:
      return item;
  }
}

export async function loadCollection(sb, collection) {
  const cfg = COLLECTION_CONFIG[collection];
  if (!cfg) throw new Error(`Unknown collection: ${collection}`);

  if (cfg.type === 'singleton') {
    const { data, error } = await sb
      .from(cfg.table)
      .select('value')
      .eq('key', cfg.settingKey)
      .maybeSingle();
    if (error) throw error;
    return data?.value || STATIC_FALLBACKS[collection];
  }

  const { data, error } = await sb
    .from(cfg.table)
    .select('*')
    .order(cfg.orderBy, { ascending: cfg.ascending })
    .order('id', { ascending: true });
  if (error) throw error;
  return (data || []).map((row) => fromDb(collection, row));
}

export async function loadAllCollections(sb) {
  const keys = Object.keys(COLLECTION_CONFIG);
  const results = await Promise.all(keys.map((key) => loadCollection(sb, key)));
  return Object.fromEntries(keys.map((key, i) => [key, results[i]]));
}
