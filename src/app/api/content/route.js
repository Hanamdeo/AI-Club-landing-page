import { NextResponse } from 'next/server';
import { getAllPublicCollections, getPublicCollection } from '@/lib/supabase/contentRepository';
import { COLLECTION_CONFIG } from '@/lib/supabase/collections';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const collection = searchParams.get('collection');
  const featuredOnly = searchParams.get('featured') === 'true';

  try {
    if (collection) {
      if (!COLLECTION_CONFIG[collection]) {
        return NextResponse.json({ error: 'Unknown collection.' }, { status: 400 });
      }
      let data = await getPublicCollection(collection);
      if (featuredOnly && Array.isArray(data)) {
        data = data.filter((item) => Boolean(item?.featured));
      }
      return NextResponse.json(
        { collection, data },
        {
          headers: {
            'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
          },
        }
      );
    }

    const collections = await getAllPublicCollections();
    return NextResponse.json(
      { collections },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error.message || 'Failed to load public content.' },
      { status: 500 }
    );
  }
}
