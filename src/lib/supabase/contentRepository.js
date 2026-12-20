import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import {
  STATIC_FALLBACKS,
  loadAllCollections,
  loadCollection,
} from './collections';
import { getSupabasePublishableKey, getSupabaseUrl } from './server';

function getPublicClient() {
  const url = getSupabaseUrl();
  const key = getSupabasePublishableKey();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Fetches a single public collection from Supabase with tagged ISR caching.
 * Safely falls back to src/data/*.js if env vars are missing or a request fails.
 */
export async function getPublicCollection(collection) {
  const cached = unstable_cache(
    async () => {
      const sb = getPublicClient();
      if (!sb) return STATIC_FALLBACKS[collection];
      try {
        return await loadCollection(sb, collection);
      } catch {
        return STATIC_FALLBACKS[collection];
      }
    },
    [`public-collection-${collection}`],
    {
      tags: [`content:${collection}`, 'content:all'],
      revalidate: 300,
    }
  );
  return cached();
}

/**
 * Fetches only records marked featured=true for the 3D Facility page.
 */
export async function getFeaturedForFacility(collection) {
  const items = await getPublicCollection(collection);
  if (!Array.isArray(items)) return items;
  return items.filter((item) => Boolean(item?.featured));
}

/**
 * Fetches all public collections at once (used by server components / APIs).
 */
export async function getAllPublicCollections() {
  const cached = unstable_cache(
    async () => {
      const sb = getPublicClient();
      if (!sb) return { ...STATIC_FALLBACKS };
      try {
        return await loadAllCollections(sb);
      } catch {
        return { ...STATIC_FALLBACKS };
      }
    },
    ['public-collections-all'],
    {
      tags: ['content:all'],
      revalidate: 300,
    }
  );
  return cached();
}
