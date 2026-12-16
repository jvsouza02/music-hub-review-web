import {
  useIsMutating,
  useMutation,
  useQueryClient,
  type QueryClient,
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
import type { ReviewListQueryData } from '@/features/reviews/types';

import { queryKeys } from '@/lib/query/query-keys';

const PAGE_SIZE = 20;

function invalidateCatalogSearches(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.artists.searches() }),
    queryClient.invalidateQueries({ queryKey: queryKeys.albums.searches() }),
    queryClient.invalidateQueries({ queryKey: queryKeys.tracks.searches() }),
  ]);
}

export function reviewMutationsKey(trackId: string | null) {
  return ['reviews', 'track', trackId ?? 'unavailable'] as const;
}

function getReviewQueryKey(trackId: string | null) {
  return queryKeys.reviews.byTrack(trackId ?? 'unavailable');
}

type CreateMutationContext = {
  previousData: ReviewListQueryData | undefined;
  optimisticId: string | null;
};

type UpdateMutationVariables = {
  reviewId: string;
  payload: UpdateReviewPayload;
};

type UpdateMutationContext = {
  previousData: ReviewListQueryData | undefined;
};

type DeleteMutationContext = {
  previousData: ReviewListQueryData | undefined;
};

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
) {
  const queryClient = useQueryClient();
  const queryKey = getReviewQueryKey(trackId);

  return useMutation<
    ReviewResponse,
    Error,
    CreateReviewPayload,
    CreateMutationContext
  >({
    mutationKey: reviewMutationsKey(trackId),

    mutationFn: createReviewRequest,

    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey });

      const previousData =
        queryClient.getQueryData<ReviewListQueryData>(queryKey);

      let optimisticId: string | null = null;

      if (trackId && currentUserId && previousData) {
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

        queryClient.setQueryData<ReviewListQueryData>(queryKey, {
          reviews: [optimisticReview, ...previousData.reviews].slice(
            0,
            PAGE_SIZE,
          ),
          totalCount: previousData.totalCount + 1,
        });
      }

      return {
        previousData,
        optimisticId,
      };
    },

    onError: (_error, _payload, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },

    onSuccess: (createdReview, _payload, context) => {
      queryClient.setQueryData<ReviewListQueryData>(
        queryKey,
        (currentData) => {
          if (!currentData) {
            return {
              reviews: [createdReview],
              totalCount: 1,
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
            reviews,
            totalCount:
              currentData.totalCount +
              (optimisticIndex >= 0 || alreadyExists ? 0 : 1),
          };
        },
      );
    },

    onSettled: () => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        invalidateCatalogSearches(queryClient),
        invalidateAlbumReviewLists(queryClient),
      ]);
    },
  });
}

export function useUpdateReviewMutation(trackId: string | null) {
  const queryClient = useQueryClient();
  const queryKey = getReviewQueryKey(trackId);

  return useMutation<
    ReviewResponse,
    Error,
    UpdateMutationVariables,
    UpdateMutationContext
  >({
    mutationKey: reviewMutationsKey(trackId),

    mutationFn: ({ reviewId, payload }) =>
      updateReviewRequest(reviewId, payload),

    onMutate: async ({ reviewId, payload }) => {
      await queryClient.cancelQueries({ queryKey });

      const previousData =
        queryClient.getQueryData<ReviewListQueryData>(queryKey);

      if (previousData) {
        queryClient.setQueryData<ReviewListQueryData>(queryKey, {
          ...previousData,
          reviews: previousData.reviews.map((review) =>
            review.id === reviewId
              ? {
                  ...review,
                  score: payload.new_score_value,
                  body: payload.new_body,
                  updated_at: new Date().toISOString(),
                }
              : review,
          ),
        });
      }

      return { previousData };
    },

    onError: (_error, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },

    onSuccess: (updatedReview) => {
      queryClient.setQueryData<ReviewListQueryData>(
        queryKey,
        (currentData) => {
          if (!currentData) return currentData;

          return {
            ...currentData,
            reviews: currentData.reviews.map((review) =>
              review.id === updatedReview.id ? updatedReview : review,
            ),
          };
        },
      );
    },

    onSettled: () => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        invalidateCatalogSearches(queryClient),
        invalidateAlbumReviewLists(queryClient),
      ]);
    },
  });
}

export function useDeleteReviewMutation(trackId: string | null) {
  const queryClient = useQueryClient();
  const queryKey = getReviewQueryKey(trackId);

  return useMutation<
    void,
    Error,
    string,
    DeleteMutationContext
  >({
    mutationKey: reviewMutationsKey(trackId),

    mutationFn: deleteReviewRequest,

    onMutate: async (reviewId) => {
      await queryClient.cancelQueries({ queryKey });

      const previousData =
        queryClient.getQueryData<ReviewListQueryData>(queryKey);

      if (previousData) {
        const reviewExists = previousData.reviews.some(
          (review) => review.id === reviewId,
        );

        if (reviewExists) {
          queryClient.setQueryData<ReviewListQueryData>(queryKey, {
            reviews: previousData.reviews.filter(
              (review) => review.id !== reviewId,
            ),
            totalCount: Math.max(0, previousData.totalCount - 1),
          });
        }
      }

      return { previousData };
    },

    onError: (_error, _reviewId, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },

    onSettled: () => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        invalidateCatalogSearches(queryClient),
        invalidateAlbumReviewLists(queryClient),
      ]);
    },
  });
}


function invalidateAlbumReviewLists(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    queryKey: queryKeys.reviews.albumLists(),
  });
}