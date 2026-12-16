import 'server-only';

import { z } from 'zod';
import type { CommunityReviewItem } from '@/features/reviews/types';

import { createApiError } from '@/lib/api/api-error';
import { getApiUrl } from '@/lib/api/server-url';

const communityReviewSchema = z.object({
  id: z.string().uuid(),
  score: z.number().min(0).max(5),
  body: z.string().nullable(),
  created_at: z.string(),
  author: z
    .object({
      id: z.string().uuid(),
      username: z.string(),
    })
    .nullable(),
  track: z.object({
    id: z.string().uuid(),
    mbid: z.string().uuid(),
    title: z.string(),
    album_title: z.string().nullable(),
    album_mbid: z.string().uuid().nullable(),
    artist_name: z.string().nullable(),
    artist_mbid: z.string().uuid().nullable(),
  }),
});

const communityReviewsSchema = z.array(communityReviewSchema);

export async function fetchRecentCommunityReviews(
  limit = 6,
): Promise<CommunityReviewItem[]> {
  const normalizedLimit = Math.max(1, Math.min(Math.trunc(limit), 20));
  const url = new URL(getApiUrl('/api/v1/reviews/recent'));

  url.searchParams.set('limit', String(normalizedLimit));
  url.searchParams.set('offset', '0');

  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(6_000),
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw createApiError(response, payload);
  }

  const parsed = communityReviewsSchema.safeParse(payload);

  if (!parsed.success) {
    throw new Error('O servidor retornou avaliações recentes em formato inválido.');
  }

  return parsed.data as CommunityReviewItem[];
}
