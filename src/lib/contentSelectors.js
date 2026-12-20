/**
 * contentSelectors.js
 * Centralized selector functions, priority sorters, and filtering utilities.
 * Ensures consistent data flow to the UI and BDX-01 Autonomous Projector.
 *
 * Hydrated at runtime from Supabase via ContentProvider (`setLiveContentSnapshot`),
 * with automatic fallback to static `src/data/*.js` modules.
 */

import { EVENTS } from '@/data/events';
import { DISCUSSIONS } from '@/data/discussions';
import { AI_NEWS } from '@/data/aiNews';
import { PROJECTS } from '@/data/projects';
import { RESEARCH_TRACKS } from '@/data/research';
import { ANNOUNCEMENTS } from '@/data/announcements';
import { TEAM_MEMBERS } from '@/data/team';
import { CLUB_INFO } from '@/data/clubInfo';
import { isPast, getNow } from './dateUtils';

let liveSnapshot = null;

export function setLiveContentSnapshot(collections) {
  if (collections && typeof collections === 'object') {
    liveSnapshot = collections;
  }
}

const getEventsSource = () =>
  Array.isArray(liveSnapshot?.events) ? liveSnapshot.events : EVENTS;
const getDiscussionsSource = () =>
  Array.isArray(liveSnapshot?.discussions) ? liveSnapshot.discussions : DISCUSSIONS;
const getNewsSource = () =>
  Array.isArray(liveSnapshot?.news) ? liveSnapshot.news : AI_NEWS;
const getProjectsSource = () =>
  Array.isArray(liveSnapshot?.projects) ? liveSnapshot.projects : PROJECTS;
const getResearchSource = () =>
  Array.isArray(liveSnapshot?.research) ? liveSnapshot.research : RESEARCH_TRACKS;
const getAnnouncementsSource = () =>
  Array.isArray(liveSnapshot?.announcements) ? liveSnapshot.announcements : ANNOUNCEMENTS;
const getTeamSource = () =>
  Array.isArray(liveSnapshot?.team) ? liveSnapshot.team : TEAM_MEMBERS;
const getClubInfoSource = () =>
  liveSnapshot?.about && typeof liveSnapshot.about === 'object' ? liveSnapshot.about : CLUB_INFO;

/**
 * Resolve event status dynamically based on current date
 */
function resolveEventStatus(event) {
  if (event.status === 'cancelled') return 'cancelled';
  if (isPast(event.date)) return 'past';
  return 'upcoming';
}

/**
 * Resolve discussion status dynamically
 */
function resolveDiscussionStatus(gd) {
  if (isPast(gd.date)) return 'past';
  return 'upcoming';
}

/**
 * Get all events with dynamic statuses (newest created first, preserving DB order)
 */
export function getAllEvents() {
  return getEventsSource().map((ev) => ({
    ...ev,
    status: resolveEventStatus(ev),
  }));
}

/**
 * Get upcoming events, prioritizing featured items first
 */
export function getUpcomingEvents() {
  return getAllEvents()
    .filter((ev) => ev.status === 'upcoming')
    .sort((a, b) => {
      if (a.featured && !b.featured) return -1;
      if (!a.featured && b.featured) return 1;
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    });
}

/**
 * Get past events
 */
export function getPastEvents() {
  return getAllEvents()
    .filter((ev) => ev.status === 'past')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/**
 * Find event by slug or id
 */
export function getEventBySlug(slug) {
  if (!slug) return null;
  const all = getAllEvents();
  return (
    all.find((ev) => ev.slug === slug || ev.id === slug) ||
    all.find((ev) => ev.id.toLowerCase() === slug.toLowerCase()) ||
    null
  );
}

/**
 * Get all discussions with dynamic statuses (newest created first, preserving DB order)
 */
export function getAllDiscussions() {
  return getDiscussionsSource().map((gd) => ({
    ...gd,
    status: resolveDiscussionStatus(gd),
  }));
}

/**
 * Get upcoming discussions, featured first
 */
export function getUpcomingDiscussions() {
  return getAllDiscussions()
    .filter((gd) => gd.status === 'upcoming')
    .sort((a, b) => {
      if (a.featured && !b.featured) return -1;
      if (!a.featured && b.featured) return 1;
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    });
}

/**
 * Get past discussions
 */
export function getPastDiscussions() {
  return getAllDiscussions()
    .filter((gd) => gd.status === 'past')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/**
 * Get curated AI news (featured first, preserving newest-created DB order)
 */
export function getCuratedNews() {
  return [...getNewsSource()].sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return 0;
  });
}

/**
 * Get projects with featured items first
 */
export function getAllProjects() {
  return [...getProjectsSource()].sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return 0;
  });
}

/**
 * Get active announcements (not expired)
 */
export function getActiveAnnouncements() {
  const now = getNow().getTime();
  return getAnnouncementsSource()
    .filter((ann) => {
      if (ann.status === 'expired') return false;
      if (ann.expiresAt && new Date(ann.expiresAt).getTime() < now) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.urgency === 'high' && b.urgency !== 'high') return -1;
      if (a.urgency !== 'high' && b.urgency === 'high') return 1;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
}

/**
 * Get team members
 */
export function getTeamMembers() {
  return getTeamSource();
}

/**
 * Centralized BDX-01 Autonomous Projector Payload Builder (3D Facility Page).
 * Strictly shows `featured === true` records from each respective section so
 * admins control Facility visibility directly from `/manali`.
 */
export function getBdxProjectionPayload(mode, maxItems = 4) {
  switch (mode) {
    case 'EVENTS': {
      const featured = getAllEvents().filter((ev) => ev.status !== 'cancelled' && Boolean(ev.featured));
      return {
        mode: 'EVENTS',
        title: 'OPERATIONAL FLIGHT BOARD',
        badge: 'Featured Events',
        items: featured.slice(0, maxItems).map((ev) => ({
          id: ev.id,
          title: ev.title,
          subtitle: `${ev.date} • ${ev.time}`,
          description: ev.description,
          detail: ev.venue,
          tag: ev.category,
          featured: true,
          actionLabel: 'Register',
          actionUrl: ev.registrationUrl,
        })),
        totalCount: featured.length,
      };
    }

    case 'GD_SCHEDULE': {
      const featured = getAllDiscussions().filter((gd) => Boolean(gd.featured));
      return {
        mode: 'GD_SCHEDULE',
        title: 'DISCUSSION COHORTS',
        badge: 'Featured Sessions',
        items: featured.slice(0, maxItems).map((gd) => ({
          id: gd.id,
          title: gd.topic,
          subtitle: `${gd.date} • ${gd.time}`,
          description: gd.abstract,
          detail: `Moderator: ${gd.moderator}`,
          tag: gd.category,
          featured: true,
          actionLabel: 'Reserve Seat',
          actionUrl: gd.registrationUrl,
        })),
        totalCount: featured.length,
      };
    }

    case 'AI_NEWS': {
      const featured = getCuratedNews().filter((item) => Boolean(item.featured));
      return {
        mode: 'AI_NEWS',
        title: 'RADAR DISPATCHES',
        badge: 'Featured Breakthroughs',
        items: featured.slice(0, maxItems).map((item) => ({
          id: item.id,
          title: item.headline,
          subtitle: `${item.source} • ${item.date}`,
          description: item.summary,
          detail: `Category: ${item.category}`,
          tag: item.category,
          featured: true,
          actionLabel: 'Read Source',
          actionUrl: item.url,
        })),
        totalCount: featured.length,
      };
    }

    case 'FEATURED_PROJECTS': {
      const featured = getAllProjects().filter((p) => Boolean(p.featured));
      return {
        mode: 'FEATURED_PROJECTS',
        title: 'SYSTEMS ARCHIVE',
        badge: 'Featured Builds',
        items: featured.slice(0, maxItems).map((p) => ({
          id: p.id,
          title: p.title,
          subtitle: (p.technologies || []).slice(0, 3).join(' • '),
          description: p.description,
          detail: p.benchmarks?.[0] ? `${p.benchmarks[0].metric}: ${p.benchmarks[0].value}` : p.status,
          tag: p.category,
          featured: true,
          actionLabel: p.liveDemo ? 'Live Demo' : 'GitHub Repo',
          actionUrl: p.liveDemo || p.github,
        })),
        totalCount: featured.length,
      };
    }

    case 'RESEARCH_UPDATES': {
      const tracks = getResearchSource().filter((r) => Boolean(r.featured));
      return {
        mode: 'RESEARCH_UPDATES',
        title: 'LAB COGNITIVE TRACKS',
        badge: 'Featured Research',
        items: tracks.slice(0, maxItems).map((r) => ({
          id: r.id,
          title: r.title,
          subtitle: `Lead: ${r.lead}`,
          description: r.focus,
          detail: r.clusterAllocation,
          tag: 'Research',
          featured: true,
          actionLabel: 'Explore Lab',
          actionUrl: '#intelligence-core',
        })),
        totalCount: tracks.length,
      };
    }

    case 'RECRUITMENT': {
      const clubInfo = getClubInfoSource();
      const domains = Array.isArray(clubInfo?.domains) ? clubInfo.domains : [];
      return {
        mode: 'RECRUITMENT',
        title: 'JOIN THE NETWORK',
        badge: 'Admissions Open',
        items: domains.slice(0, maxItems).map((d) => ({
          id: d.id,
          title: d.name,
          subtitle: d.badge,
          description: d.description,
          detail: (d.keywords || []).join(', '),
          tag: 'Domain',
          featured: true,
          actionLabel: 'Apply Now',
          actionUrl: '#join-network',
        })),
        totalCount: domains.length,
      };
    }

    case 'ANNOUNCEMENTS':
    default: {
      const featured = getActiveAnnouncements().filter((a) => Boolean(a.featured));
      return {
        mode: 'ANNOUNCEMENTS',
        title: 'FACILITY ANNOUNCEMENTS',
        badge: 'Featured Bulletins',
        items: featured.slice(0, maxItems).map((a) => ({
          id: a.id,
          title: a.title,
          subtitle: a.date,
          description: a.content,
          detail: `Priority: ${String(a.urgency || 'normal').toUpperCase()}`,
          tag: a.urgency === 'high' ? 'High Priority' : 'Bulletin',
          featured: true,
          actionLabel: a.actionText,
          actionUrl: a.actionLink,
        })),
        totalCount: featured.length,
      };
    }
  }
}
