import { NextResponse } from 'next/server';

import { fetchRecentCommunityReviews } from '@/features/reviews/api/community.server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export async function GET() {
  try {
    const reviews = await fetchRecentCommunityReviews(6);

    return NextResponse.json(reviews, {
      headers: NO_STORE_HEADERS,
    });
  } catch {
    return NextResponse.json(
      { message: 'Não foi possível carregar as avaliações recentes.' },
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }
}
