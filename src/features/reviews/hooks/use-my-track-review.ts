'use client';

import { useQuery } from '@tanstack/react-query';

import { getMyTrackReviewRequest } from '@/features/reviews/api/client';
import { queryKeys } from '@/lib/query/query-keys';

export function useMyTrackReview(
  trackId: string | null,
  userId: string | null,
) {
  return useQuery({
    queryKey: queryKeys.reviews.mineByTrack(trackId ?? 'unavailable', userId),
    queryFn: () => {
      if (!trackId) {
        throw new Error('Não foi possível identificar a faixa.');
      }

      return getMyTrackReviewRequest(trackId);
    },
    enabled: Boolean(trackId && userId),
    staleTime: 30_000,
  });
}
