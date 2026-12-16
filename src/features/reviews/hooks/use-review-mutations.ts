'use client';

import {
  useIsMutating,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';

import {
  createReviewRequest,
  deleteReviewRequest,
  updateReviewRequest,
} from '@/features/reviews/api/client';

import type {
  CreateReviewPayload,
  UpdateReviewPayload,
} from '@/features/reviews/api/client';

import type { ReviewResponse } from '@/lib/api/generated/types.gen';
import type {
  AlbumReviewPage,
  CommunityReviewItem,
  ReviewListQueryData,
  ReviewTrackSummary,
} from '@/features/reviews/types';

import { queryKeys } from '@/lib/query/query-keys';

const PAGE_SIZE = 20;
const RECENT_PAGE_SIZE = 6;

function invalidateCatalogSearches(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.artists.searches() }),
    queryClient.invalidateQueries({ queryKey: queryKeys.albums.searches() }),
    queryClient.invalidateQueries({ queryKey: queryKeys.tracks.searches() }),
  ]);
}

function invalidateReviewLists(queryClient: QueryClient, trackId: string) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: queryKeys.reviews.byTrack(trackId),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.reviews.albumLists(),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.reviews.recent(),
    }),
    invalidateCatalogSearches(queryClient),
  ]);
}

export function reviewMutationsKey(trackId: string | null) {
  return ['reviews', 'track', trackId ?? 'unavailable'] as const;
}

function getReviewQueryKey(trackId: string | null) {
  return queryKeys.reviews.byTrack(trackId ?? 'unavailable');
}

type AlbumCacheSnapshot = {
  queryKey: QueryKey;
  data: InfiniteData<AlbumReviewPage>;
};

type ReviewMutationContext = {
  previousTrackData: ReviewListQueryData | undefined;
  previousMineReview: ReviewResponse | null | undefined;
  previousAlbumData: AlbumCacheSnapshot[];
  previousRecentReviews: CommunityReviewItem[] | undefined;
  optimisticId?: string;
};

type UpdateMutationVariables = {
  reviewId: string;
  payload: UpdateReviewPayload;
};

function snapshotAlbumCaches(
  queryClient: QueryClient,
  albumId?: string | null,
): AlbumCacheSnapshot[] {
  const queryKey = albumId
    ? queryKeys.reviews.byAlbum(albumId)
    : queryKeys.reviews.albumLists();

  return queryClient
    .getQueriesData<InfiniteData<AlbumReviewPage>>({ queryKey })
    .flatMap(([key, data]) =>
      data ? [{ queryKey: key, data }] : [],
    );
}

function restoreAlbumCaches(
  queryClient: QueryClient,
  snapshots: AlbumCacheSnapshot[],
) {
  for (const snapshot of snapshots) {
    queryClient.setQueryData(snapshot.queryKey, snapshot.data);
  }
}

function transformAlbumReviewPages(
  current: InfiniteData<AlbumReviewPage>,
  transform: (items: AlbumReviewPage['items']) => AlbumReviewPage['items'],
  totalCountDelta = 0,
): InfiniteData<AlbumReviewPage> {
  const flattenedItems = current.pages.flatMap((page) => page.items);
  const transformedItems = transform(flattenedItems);
  const nextPages = current.pages.map((page, index) => ({
    ...page,
    items: transformedItems.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE),
    totalCount:
      page.totalCount === undefined
        ? undefined
        : Math.max(0, page.totalCount + totalCountDelta),
  }));

  return {
    ...current,
    pages: nextPages,
  };
}

type ReviewOptimisticPatch = {
  score?: number;
  body?: string | null;
  updated_at?: string | null;
};

function applyReviewPatch(
  review: ReviewResponse,
  payload: UpdateReviewPayload,
  updatedAt: string,
): ReviewResponse {
  return {
    ...review,
    ...(payload.new_score_value !== undefined && payload.new_score_value !== null
      ? { score: payload.new_score_value }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(payload, 'new_body')
      ? { body: payload.new_body ?? null }
      : {}),
    updated_at: updatedAt,
  };
}

function updateAlbumCaches(
  queryClient: QueryClient,
  reviewId: string,
  patch: ReviewOptimisticPatch,
  operation: 'update' | 'delete' = 'update',
) {
  queryClient.setQueriesData<InfiniteData<AlbumReviewPage>>(
    { queryKey: queryKeys.reviews.albumLists() },
    (current) => {
      if (!current) return current;

      return transformAlbumReviewPages(
        current,
        (items) => operation === 'delete'
          ? items.filter((item) => item.review.id !== reviewId)
          : items.map((item) =>
              item.review.id === reviewId
                ? { ...item, review: { ...item.review, ...patch } }
                : item,
            ),
        operation === 'delete' ? -1 : 0,
      );
    },
  );
}

function updateRecentReview(
  queryClient: QueryClient,
  reviewId: string,
  patch?: ReviewOptimisticPatch,
) {
  queryClient.setQueryData<CommunityReviewItem[]>(
    queryKeys.reviews.recent(),
    (current) => {
      if (!current) return current;

      if (!patch) {
        return current.filter((item) => item.id !== reviewId);
      }

      return current.map((item) =>
        item.id === reviewId
          ? {
              ...item,
              ...(patch.score !== undefined ? { score: patch.score } : {}),
              ...(Object.prototype.hasOwnProperty.call(patch, 'body')
                ? { body: patch.body ?? null }
                : {}),
            }
          : item,
      );
    },
  );
}

function insertOptimisticAlbumReview(
  queryClient: QueryClient,
  albumId: string | null,
  optimisticReview: ReviewResponse,
  userId: string,
) {
  if (!albumId) return;

  queryClient.setQueryData<InfiniteData<AlbumReviewPage>>(
    queryKeys.reviews.byAlbum(albumId),
    (current) => {
      if (!current || current.pages.length === 0) return current;

      return transformAlbumReviewPages(
        current,
        (items) => {
          if (items.some((item) => item.review.id === optimisticReview.id)) {
            return items;
          }

          return [
            {
              review: optimisticReview,
              author: { id: userId, username: 'Você' },
            },
            ...items,
          ];
        },
        1,
      );
    },
  );
}

function buildCommunityReview(
  review: ReviewResponse,
  userId: string,
  track: ReviewTrackSummary,
): CommunityReviewItem {
  return {
    id: review.id,
    score: review.score,
    body: review.body,
    created_at: review.created_at ?? new Date().toISOString(),
    author: {
      id: userId,
      username: 'Você',
    },
    track: {
      id: track.id,
      mbid: track.mbid,
      title: track.title,
      album_title: track.albumTitle,
      album_mbid: track.albumMbid,
      artist_name: track.artistName,
      artist_mbid: track.artistMbid,
    },
  };
}

function insertOptimisticRecentReview(
  queryClient: QueryClient,
  review: ReviewResponse,
  userId: string,
  track: ReviewTrackSummary,
) {
  const queryKey = queryKeys.reviews.recent();

  queryClient.setQueryData<CommunityReviewItem[]>(queryKey, (current) => {
    if (!current) return current;

    const item = buildCommunityReview(review, userId, track);

    return [item, ...current.filter((entry) => entry.id !== review.id)].slice(
      0,
      RECENT_PAGE_SIZE,
    );
  });
}


function snapshotMutationCaches(
  queryClient: QueryClient,
  trackId: string,
  albumId?: string | null,
  currentUserId?: string | null,
): Omit<ReviewMutationContext, 'optimisticId'> {
  return {
    previousTrackData: queryClient.getQueryData<ReviewListQueryData>(
      queryKeys.reviews.byTrack(trackId),
    ),
    previousMineReview: queryClient.getQueryData<ReviewResponse | null>(
      queryKeys.reviews.mineByTrack(trackId, currentUserId),
    ),
    previousAlbumData: snapshotAlbumCaches(queryClient, albumId),
    previousRecentReviews: queryClient.getQueryData<CommunityReviewItem[]>(
      queryKeys.reviews.recent(),
    ),
  };
}

async function cancelMutationQueries(
  queryClient: QueryClient,
  trackId: string,
  albumId?: string | null,
) {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: queryKeys.reviews.byTrack(trackId) }),
    queryClient.cancelQueries({ queryKey: queryKeys.reviews.mineByTrack(trackId) }),
    queryClient.cancelQueries({ queryKey: queryKeys.reviews.recent() }),
    queryClient.cancelQueries({
      queryKey: albumId
        ? queryKeys.reviews.byAlbum(albumId)
        : queryKeys.reviews.albumLists(),
    }),
  ]);
}

function rollbackMutationCaches(
  queryClient: QueryClient,
  trackId: string,
  context: ReviewMutationContext | undefined,
  currentUserId?: string | null,
) {
  if (!context) return;

  if (context.previousTrackData !== undefined) {
    queryClient.setQueryData(
      queryKeys.reviews.byTrack(trackId),
      context.previousTrackData,
    );
  }

  if (context.previousMineReview !== undefined) {
    queryClient.setQueryData(
      queryKeys.reviews.mineByTrack(trackId, currentUserId),
      context.previousMineReview,
    );
  }

  restoreAlbumCaches(queryClient, context.previousAlbumData);

  if (context.previousRecentReviews !== undefined) {
    queryClient.setQueryData(
      queryKeys.reviews.recent(),
      context.previousRecentReviews,
    );
  }
}

export function useReviewMutationsPending(trackId: string | null) {
  return (
    useIsMutating({
      mutationKey: reviewMutationsKey(trackId),
    }) > 0
  );
}

export function useCreateReviewMutation(
  trackId: string | null,
  currentUserId: string | null,
  trackSummary?: ReviewTrackSummary,
) {
  const queryClient = useQueryClient();
  const queryKey = getReviewQueryKey(trackId);
  const mineQueryKey = trackId
    ? queryKeys.reviews.mineByTrack(trackId, currentUserId)
    : queryKeys.reviews.mineByTrack('unavailable', currentUserId);

  return useMutation<
    ReviewResponse,
    Error,
    CreateReviewPayload,
    ReviewMutationContext
  >({
    mutationKey: reviewMutationsKey(trackId),
    mutationFn: createReviewRequest,

    onMutate: async (payload) => {
      if (!trackId) {
        return {
          previousTrackData: undefined,
          previousMineReview: undefined,
          previousAlbumData: [],
          previousRecentReviews: undefined,
        };
      }

      await cancelMutationQueries(
        queryClient,
        trackId,
        trackSummary?.albumId,
      );

      const context = snapshotMutationCaches(
        queryClient,
        trackId,
        trackSummary?.albumId,
        currentUserId,
      );

      let optimisticId: string | undefined;

      if (currentUserId) {
        optimisticId = `optimistic-${crypto.randomUUID()}`;
        const now = new Date().toISOString();
        const optimisticReview: ReviewResponse = {
          id: optimisticId,
          user_id: currentUserId,
          track_id: trackId,
          score: payload.score,
          body: payload.body,
          created_at: now,
          updated_at: now,
        };

        if (context.previousTrackData) {
          queryClient.setQueryData<ReviewListQueryData>(queryKey, {
            ...context.previousTrackData,
            reviews: [optimisticReview, ...context.previousTrackData.reviews].slice(
              0,
              PAGE_SIZE,
            ),
            totalCount: context.previousTrackData.totalCount + 1,
          });
        }

        if (trackSummary) {
          insertOptimisticAlbumReview(
            queryClient,
            trackSummary.albumId,
            optimisticReview,
            currentUserId,
          );
          insertOptimisticRecentReview(
            queryClient,
            optimisticReview,
            currentUserId,
            trackSummary,
          );
        }
      }

      return {
        ...context,
        optimisticId,
      };
    },

    onError: (_error, _payload, context) => {
      if (trackId) rollbackMutationCaches(queryClient, trackId, context, currentUserId);
    },

    onSuccess: (createdReview, _payload, context) => {
      queryClient.setQueryData<ReviewListQueryData>(queryKey, (currentData) => {
        if (!currentData) {
          return {
            reviews: [createdReview],
            totalCount: 1,
            hasMore: false,
          };
        }

        const optimisticIndex = context?.optimisticId
          ? currentData.reviews.findIndex(
              (review) => review.id === context.optimisticId,
            )
          : -1;
        const alreadyExists = currentData.reviews.some(
          (review) => review.id === createdReview.id,
        );

        let reviews = currentData.reviews;
        if (optimisticIndex >= 0) {
          reviews = [...reviews];
          reviews[optimisticIndex] = createdReview;
        } else if (!alreadyExists) {
          reviews = [createdReview, ...reviews].slice(0, PAGE_SIZE);
        }

        return {
          ...currentData,
          reviews,
          totalCount:
            currentData.totalCount +
            (optimisticIndex >= 0 || alreadyExists ? 0 : 1),
        };
      });

      if (trackId) {
        queryClient.setQueryData(mineQueryKey, createdReview);
      }

      if (currentUserId) {
        if (context?.optimisticId && trackSummary?.albumId) {
          queryClient.setQueryData<InfiniteData<AlbumReviewPage>>(
            queryKeys.reviews.byAlbum(trackSummary.albumId),
            (current) => {
              if (!current) return current;
              return transformAlbumReviewPages(
                current,
                (items) => items.map((item) =>
                  item.review.id === context.optimisticId
                    ? {
                        review: createdReview,
                        author: item.author,
                      }
                    : item,
                ),
              );
            },
          );
        }

        if (context?.optimisticId && trackSummary) {
          queryClient.setQueryData<CommunityReviewItem[]>(
            queryKeys.reviews.recent(),
            (current) => current?.map((item) =>
              item.id === context.optimisticId
                ? buildCommunityReview(createdReview, currentUserId, trackSummary)
                : item,
            ),
          );
        }
      }
    },

    onSettled: () =>
      trackId
        ? invalidateReviewLists(queryClient, trackId)
        : Promise.resolve(),
  });
}

export function useUpdateReviewMutation(
  trackId: string | null,
  currentUserId?: string | null,
) {
  const queryClient = useQueryClient();
  const queryKey = getReviewQueryKey(trackId);
  const mineQueryKey = trackId
    ? queryKeys.reviews.mineByTrack(trackId, currentUserId)
    : queryKeys.reviews.mineByTrack('unavailable', currentUserId);

  return useMutation<
    ReviewResponse,
    Error,
    UpdateMutationVariables,
    ReviewMutationContext
  >({
    mutationKey: reviewMutationsKey(trackId),
    mutationFn: ({ reviewId, payload }) =>
      updateReviewRequest(reviewId, payload),

    onMutate: async ({ reviewId, payload }) => {
      if (!trackId) {
        return {
          previousTrackData: undefined,
          previousMineReview: undefined,
          previousAlbumData: [],
          previousRecentReviews: undefined,
        };
      }

      await cancelMutationQueries(queryClient, trackId);
      const context = snapshotMutationCaches(queryClient, trackId, undefined, currentUserId);
      const updatedAt = new Date().toISOString();

      queryClient.setQueryData<ReviewListQueryData>(queryKey, (current) =>
        current
          ? {
              ...current,
              reviews: current.reviews.map((review) =>
                review.id === reviewId
                  ? applyReviewPatch(review, payload, updatedAt)
                  : review,
              ),
            }
          : current,
      );

      const previousReview =
        context.previousTrackData?.reviews.find((review) => review.id === reviewId) ??
        (context.previousMineReview?.id === reviewId
          ? context.previousMineReview
          : undefined);

      if (previousReview) {
        const updated = applyReviewPatch(previousReview, payload, updatedAt);
        queryClient.setQueryData<ReviewResponse | null>(
          mineQueryKey,
          (current) => current?.id === reviewId ? updated : current,
        );
        updateAlbumCaches(queryClient, reviewId, {
          score: updated.score,
          body: updated.body,
          updated_at: updated.updated_at,
        });
        updateRecentReview(queryClient, reviewId, {
          score: updated.score,
          body: updated.body,
          updated_at: updated.updated_at,
        });
      } else {
        // The review may no longer be in the first track page. Update any
        // album/recent cache that contains it without fabricating a ReviewResponse.
        const patch: ReviewOptimisticPatch = {
          ...(payload.new_score_value !== undefined && payload.new_score_value !== null
            ? { score: payload.new_score_value }
            : {}),
          ...(Object.prototype.hasOwnProperty.call(payload, 'new_body')
            ? { body: payload.new_body ?? null }
            : {}),
          updated_at: updatedAt,
        };
        updateAlbumCaches(queryClient, reviewId, patch);
        updateRecentReview(queryClient, reviewId, patch);
      }

      return context;
    },

    onError: (_error, _variables, context) => {
      if (trackId) rollbackMutationCaches(queryClient, trackId, context, currentUserId);
    },

    onSuccess: (updatedReview) => {
      queryClient.setQueryData<ReviewListQueryData>(queryKey, (current) =>
        current
          ? {
              ...current,
              reviews: current.reviews.map((review) =>
                review.id === updatedReview.id ? updatedReview : review,
              ),
            }
          : current,
      );

      if (trackId) {
        queryClient.setQueryData<ReviewResponse | null>(
          mineQueryKey,
          (current) => current?.id === updatedReview.id ? updatedReview : current,
        );
      }

      updateAlbumCaches(queryClient, updatedReview.id, {
        score: updatedReview.score,
        body: updatedReview.body,
        updated_at: updatedReview.updated_at,
      });
      updateRecentReview(queryClient, updatedReview.id, {
        score: updatedReview.score,
        body: updatedReview.body,
        updated_at: updatedReview.updated_at,
      });
    },

    onSettled: () =>
      trackId
        ? invalidateReviewLists(queryClient, trackId)
        : Promise.resolve(),
  });
}

export function useDeleteReviewMutation(
  trackId: string | null,
  currentUserId?: string | null,
) {
  const queryClient = useQueryClient();
  const queryKey = getReviewQueryKey(trackId);
  const mineQueryKey = trackId
    ? queryKeys.reviews.mineByTrack(trackId, currentUserId)
    : queryKeys.reviews.mineByTrack('unavailable', currentUserId);

  return useMutation<void, Error, string, ReviewMutationContext>({
    mutationKey: reviewMutationsKey(trackId),
    mutationFn: deleteReviewRequest,

    onMutate: async (reviewId) => {
      if (!trackId) {
        return {
          previousTrackData: undefined,
          previousMineReview: undefined,
          previousAlbumData: [],
          previousRecentReviews: undefined,
        };
      }

      await cancelMutationQueries(queryClient, trackId);
      const context = snapshotMutationCaches(queryClient, trackId, undefined, currentUserId);

      queryClient.setQueryData<ReviewListQueryData>(queryKey, (current) =>
        current
          ? {
              ...current,
              reviews: current.reviews.filter((review) => review.id !== reviewId),
              totalCount: Math.max(0, current.totalCount - 1),
            }
          : current,
      );
      updateAlbumCaches(queryClient, reviewId, {}, 'delete');
      updateRecentReview(queryClient, reviewId);

      return context;
    },

    onError: (_error, _reviewId, context) => {
      if (trackId) rollbackMutationCaches(queryClient, trackId, context, currentUserId);
    },

    onSuccess: (_data, reviewId) => {
      if (trackId) {
        queryClient.setQueryData<ReviewResponse | null>(
          mineQueryKey,
          (current) => current?.id === reviewId ? null : current,
        );
      }
    },

    onSettled: () =>
      trackId
        ? invalidateReviewLists(queryClient, trackId)
        : Promise.resolve(),
  });
}
