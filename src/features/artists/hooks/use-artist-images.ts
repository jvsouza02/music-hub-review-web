'use client';

import { useQuery } from '@tanstack/react-query';

import { createApiError } from '@/lib/api/api-error';
import { withBasePath } from '@/lib/app-path';
import { queryKeys } from '@/lib/query/query-keys';
import {
  artistImagesResponseSchema,
  type ArtistImagesResponse,
} from '@/lib/media/artist-images.schema';

const MBID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const IMAGE_STALE_TIME = 6 * 60 * 60 * 1000;
const IMAGE_GC_TIME = 24 * 60 * 60 * 1000;
const EMPTY_ARTIST_IMAGES: ArtistImagesResponse = {};

async function fetchArtistImages(
  mbids: string[],
  signal: AbortSignal,
): Promise<ArtistImagesResponse> {
  const response = await fetch(withBasePath('/api/media/artist-images'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ mbids }),
    cache: 'no-store',
    signal,
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw createApiError(response, payload);
  }

  const parsed = artistImagesResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new Error('O serviço de imagens retornou dados inválidos.');
  }

  return parsed.data;
}

export function useArtistImages(artistMbids: readonly string[]) {
  const mbids = Array.from(
    new Set(
      artistMbids
        .map((mbid) => mbid.trim().toLowerCase())
        .filter((mbid) => MBID_PATTERN.test(mbid)),
    ),
  ).sort();

  const query = useQuery({
    queryKey: queryKeys.media.artistImages(mbids),
    queryFn: ({ signal }) => fetchArtistImages(mbids, signal),
    enabled: mbids.length > 0,
    staleTime: IMAGE_STALE_TIME,
    gcTime: IMAGE_GC_TIME,
  });

  return query.data ?? EMPTY_ARTIST_IMAGES;
}
