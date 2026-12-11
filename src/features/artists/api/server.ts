import 'server-only';

import {
  getArtistById,
  getArtistByMbid,
  listArtistAlbums,
  listArtistDiscography,
  listArtists,
  searchArtists,
} from '@/lib/api/generated/sdk.gen';

import type { PaginationParams } from '@/lib/api/pagination';

import { normalizePagination } from '@/lib/api/pagination';
import { unwrapApiResult } from '@/lib/api/unwrap';

export async function fetchArtistById(artistId: string) {
  const result = await getArtistById({
    path: {
      artist_id: artistId,
    },
  });

  return unwrapApiResult(result);
}

export async function fetchArtistByMbid(artistMbid: string) {
  const result = await getArtistByMbid({
    path: {
      artist_mbid: artistMbid,
    },
  });

  return unwrapApiResult(result);
}

export async function fetchArtists(params: PaginationParams = {}) {
  const result = await listArtists({
    query: normalizePagination(params),
  });

  return unwrapApiResult(result);
}

export async function fetchArtistAlbums(artistId: string) {
  const result = await listArtistAlbums({
    path: {
      artist_id: artistId,
    },
  });

  return unwrapApiResult(result);
}

export async function fetchArtistDiscography(
  artistId: string,
  params: PaginationParams = {},
) {
  const result = await listArtistDiscography({
    path: {
      artist_id: artistId,
    },
    query: normalizePagination({
      limit: 100,
      ...params,
    }),
  });

  return unwrapApiResult(result);
}

export async function searchArtistsByTerm(
  query: string,
  signal?: AbortSignal,
) {
  const result = await searchArtists({
    query: {
      query,
    },
    signal,
  });

  return unwrapApiResult(result);
}