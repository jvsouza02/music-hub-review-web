import { NextResponse } from 'next/server';
import { z } from 'zod';

import { fetchReviewsByAlbum } from '@/features/reviews/api/server';
import { fetchPublicUser } from '@/features/users/api/server';

import {
  createReviewErrorResponse,
} from '@/lib/auth/protected-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

type AlbumReviewsRouteContext = {
  params: Promise<{
    albumId: string;
  }>;
};

const albumIdSchema = z.string().uuid();

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(PAGE_SIZE),
  offset: z.coerce.number().int().min(0).default(0),
});

export async function GET(
  request: Request,
  { params }: AlbumReviewsRouteContext,
) {
  const { albumId } = await params;

  const parsedAlbumId = albumIdSchema.safeParse(albumId);

  if (!parsedAlbumId.success) {
    return NextResponse.json(
      {
        message: 'O identificador do álbum é inválido.',
      },
      {
        status: 400,
        headers: NO_STORE_HEADERS,
      },
    );
  }

  const searchParams = Object.fromEntries(
    new URL(request.url).searchParams.entries(),
  );

  const parsedPagination = paginationSchema.safeParse(searchParams);

  if (!parsedPagination.success) {
    return NextResponse.json(
      {
        message: 'Os parâmetros de paginação são inválidos.',
      },
      {
        status: 400,
        headers: NO_STORE_HEADERS,
      },
    );
  }

  try {
    const { limit, offset } = parsedPagination.data;

    const reviews = await fetchReviewsByAlbum(
      parsedAlbumId.data,
      {
        limit,
        offset,
      },
    );

    const uniqueUserIds = [
      ...new Set(reviews.map((review) => review.user_id)),
    ];

    const authorEntries = await Promise.all(
      uniqueUserIds.map(async (userId) => {
        try {
          const author = await fetchPublicUser(userId);

          return [userId, author] as const;
        } catch {
          return [userId, null] as const;
        }
      }),
    );

    const authors = new Map(authorEntries);

    const items = reviews.map((review) => ({
      review,
      author: authors.get(review.user_id) ?? null,
    }));

    return NextResponse.json(
      {
        items,
        hasMore: reviews.length === limit,
      },
      {
        headers: NO_STORE_HEADERS,
      },
    );
  } catch (error) {
    return createReviewErrorResponse(error);
  }
}