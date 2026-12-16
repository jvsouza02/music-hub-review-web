import { NextResponse } from 'next/server';
import { z } from 'zod';

import { createReviewSchema } from '@/features/reviews/schemas/review.schema';

import {
  createUserReview,
  fetchReviewsByTrack,
} from '@/features/reviews/api/server';

import {
  createReviewErrorResponse,
  requireAuthenticatedMutation,
} from '@/lib/auth/protected-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

const listReviewsQuerySchema = z.object({
  trackId: z.string().uuid(),
  limit: z.coerce.number().int().min(1).max(99).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export async function GET(request: Request) {
  const searchParams = Object.fromEntries(
    new URL(request.url).searchParams.entries(),
  );

  const parsedParams = listReviewsQuerySchema.safeParse(searchParams);

  if (!parsedParams.success) {
    return NextResponse.json(
      { message: 'Os parâmetros da consulta são inválidos.' },
      {
        status: 400,
        headers: NO_STORE_HEADERS,
      },
    );
  }

  try {
    const { limit, offset, trackId } = parsedParams.data;
    const reviews = await fetchReviewsByTrack(trackId, {
      limit: Math.min(limit + 1, 100),
      offset,
    });

    return NextResponse.json(
      {
        items: reviews.slice(0, limit),
        hasMore: reviews.length > limit,
      },
      {
        headers: NO_STORE_HEADERS,
      },
    );
  } catch (error) {
    return createReviewErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const authorization = await requireAuthenticatedMutation(request);

  if (!authorization.authenticated) {
    return authorization.response;
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: 'O corpo da solicitação é inválido.' },
      { status: 400 },
    );
  }

  const parsedInput = createReviewSchema.safeParse(body);

  if (!parsedInput.success) {
    return NextResponse.json(
      { message: 'Confira os dados informados na avaliação.' },
      { status: 422 },
    );
  }

  try {
    const review = await createUserReview(parsedInput.data, {
      accessToken: authorization.session.accessToken,
    });

    return NextResponse.json(review, {
      status: 201,
      headers: NO_STORE_HEADERS,
    });
  } catch (error) {
    return createReviewErrorResponse(error);
  }
}