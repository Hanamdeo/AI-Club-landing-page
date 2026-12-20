import { NextResponse } from 'next/server';
import { getPublicCollection } from '@/lib/supabase/contentRepository';
import { fetchTeamPhotos } from '@/lib/teamPhotos';

export const dynamic = 'force-dynamic';

/**
 * Lists the configured Supabase Storage bucket and returns a memberId -> photoUrl map.
 */
export async function GET() {
  try {
    const members = await getPublicCollection('team');
    const result = await fetchTeamPhotos({ members: Array.isArray(members) ? members : [] });

    const cacheHeader =
      result.configured && result.isPublic
        ? 'public, max-age=30, s-maxage=30, stale-while-revalidate=120'
        : 'no-store';

    return NextResponse.json(
      {
        configured: result.configured,
        bucket: result.bucket,
        count: result.matchedCount,
        photos: result.photos,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': cacheHeader,
        },
      }
    );
  } catch (error) {
    console.error('[api/team-photos] Failed to list Supabase Storage bucket:', error);
    const detail =
      error instanceof Error ? error.message.slice(0, 200) : 'Unknown storage error';
    return NextResponse.json(
      {
        configured: true,
        count: 0,
        photos: {},
        error: 'Failed to load team photos from storage bucket.',
        detail,
      },
      {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }
}
