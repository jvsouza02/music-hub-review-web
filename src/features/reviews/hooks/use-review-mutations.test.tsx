import {
  act,
  renderHook,
  waitFor,
} from '@testing-library/react';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import type { PropsWithChildren } from 'react';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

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

import {
  useCreateReviewMutation,
  useDeleteReviewMutation,
  useUpdateReviewMutation,
} from './use-review-mutations';

vi.mock('@/features/reviews/api/client', () => ({
  createReviewRequest: vi.fn(),
  deleteReviewRequest: vi.fn(),
  updateReviewRequest: vi.fn(),
}));

const TRACK_ID = '2d21e8a4-3a61-4e44-9f1c-8b6a7f3d2c10';

const USER_ID = '8fc127b1-7033-462a-aacd-b76cc3f3a6f3';

const FIRST_REVIEW_ID = '5fc127b1-7033-462a-aacd-b76cc3f3a6f3';

const SECOND_REVIEW_ID = '6fc127b1-7033-462a-aacd-b76cc3f3a6f4';

function createReview(
  overrides: Partial<ReviewResponse> = {},
): ReviewResponse {
  return {
    id: FIRST_REVIEW_ID,
    user_id: USER_ID,
    track_id: TRACK_ID,
    score: 4.5,
    body: 'Original review',
    created_at: '2026-12-04T12:00:00Z',
    updated_at: '2026-12-04T12:00:00Z',
    ...overrides,
  };
}

function createInitialData(): ReviewListQueryData {
  return {
    reviews: [
      createReview(),
      createReview({
        id: SECOND_REVIEW_ID,
        score: 3.5,
        body: 'Second review',
      }),
    ],
    totalCount: 2,
  };
}

function createDeferred<T>() {
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((_resolve, rejectPromise) => {
    reject = rejectPromise;
  });

  return {
    promise,
    reject,
  };
}

function createTestEnvironment(initialData: ReviewListQueryData) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });

  const queryKey = queryKeys.reviews.byTrack(TRACK_ID);

  queryClient.setQueryData(queryKey, initialData);

  function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  }

  return {
    queryClient,
    queryKey,
    Wrapper,
  };
}

function seedAlbumReviewQueries(queryClient: QueryClient) {
  const albumQueryKeys = [
    queryKeys.reviews.byAlbum('7fc127b1-7033-462a-aacd-b76cc3c3a6f5'),
    queryKeys.reviews.byAlbum('8fc127b1-7033-462a-aacd-b76cc3c3a6f6'),
  ];

  albumQueryKeys.forEach((queryKey) => {
    queryClient.setQueryData(queryKey, {
      pages: [],
      pageParams: [],
    });
  });

  return albumQueryKeys;
}

describe('Review mutations optimistic rollback', () => {
  beforeEach(() => {
    vi.mocked(createReviewRequest).mockReset();
    vi.mocked(updateReviewRequest).mockReset();
    vi.mocked(deleteReviewRequest).mockReset();
  });

  it('removes the optimistic review and restores the counter when creation fails', async () => {
    const initialData = createInitialData();

    const { queryClient, queryKey, Wrapper } =
      createTestEnvironment(initialData);

    const deferred = createDeferred<ReviewResponse>();

    vi.mocked(createReviewRequest).mockReturnValue(deferred.promise);

    const { result } = renderHook(
      () => useCreateReviewMutation(TRACK_ID, USER_ID),
      {
        wrapper: Wrapper,
      },
    );

    const payload: CreateReviewPayload = {
      track_mbid: 'a2d5d2f7-3f3c-4e4b-9d2a-8d7b1a2c3d4e',
      score: 4,
      body: 'New review',
    };

    let mutationPromise!: Promise<ReviewResponse>;

    act(() => {
      mutationPromise = result.current.mutateAsync(payload);
    });

    // The optimistic review should appear immediately.
    await waitFor(() => {
      const cachedData =
        queryClient.getQueryData<ReviewListQueryData>(queryKey);

      expect(cachedData?.totalCount).toBe(3);
      expect(cachedData?.reviews).toHaveLength(3);

      expect(cachedData?.reviews[0].id).toMatch(/^optimistic-/);
      expect(cachedData?.reviews[0].score).toBe(4);
      expect(cachedData?.reviews[0].body).toBe('New review');
    });

    const error = new Error('Simulated creation failure');

    await act(async () => {
      deferred.reject(error);

      await expect(mutationPromise).rejects.toThrow(
        'Simulated creation failure',
      );
    });

    // The original list and counter should be restored.
    await waitFor(() => {
      expect(
        queryClient.getQueryData<ReviewListQueryData>(queryKey),
      ).toEqual(initialData);
    });
  });

  it('invalidates catalog search caches after creating a review', async () => {
    const initialData = createInitialData();
    const { queryClient, Wrapper } = createTestEnvironment(initialData);

    const searchKeys = [
      queryKeys.artists.search('Linkin Park'),
      queryKeys.albums.search('Hybrid Theory'),
      queryKeys.tracks.search('In the End'),
    ];

    searchKeys.forEach((searchKey) => {
      queryClient.setQueryData(searchKey, []);
    });

    vi.mocked(createReviewRequest).mockResolvedValue(
      createReview({
        id: '7fc127b1-7033-462a-aacd-b76cc3f3a6f5',
        body: 'New review',
      }),
    );

    const { result } = renderHook(
      () => useCreateReviewMutation(TRACK_ID, USER_ID),
      { wrapper: Wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({
        track_mbid: 'a2d5d2f7-3f3c-4e4b-9d2a-8d7b1a2c3d4e',
        score: 4,
        body: 'New review',
      });
    });

    searchKeys.forEach((searchKey) => {
      expect(queryClient.getQueryState(searchKey)?.isInvalidated).toBe(true);
    });
  });

  it('restores the original score and body when updating fails', async () => {
    const initialData = createInitialData();

    const { queryClient, queryKey, Wrapper } =
      createTestEnvironment(initialData);

    const deferred = createDeferred<ReviewResponse>();

    vi.mocked(updateReviewRequest).mockReturnValue(deferred.promise);

    const { result } = renderHook(
      () => useUpdateReviewMutation(TRACK_ID),
      {
        wrapper: Wrapper,
      },
    );

    const payload: UpdateReviewPayload = {
      new_score_value: 2,
      new_body: 'Optimistically updated review',
    };

    let mutationPromise!: Promise<ReviewResponse>;

    act(() => {
      mutationPromise = result.current.mutateAsync({
        reviewId: FIRST_REVIEW_ID,
        payload,
      });
    });

    // The updated values should appear before the server responds.
    await waitFor(() => {
      const cachedData =
        queryClient.getQueryData<ReviewListQueryData>(queryKey);

      const updatedReview = cachedData?.reviews.find(
        (review) => review.id === FIRST_REVIEW_ID,
      );

      expect(updatedReview?.score).toBe(2);
      expect(updatedReview?.body).toBe('Optimistically updated review');

      // Editing must not change the review counter.
      expect(cachedData?.totalCount).toBe(2);
    });

    const error = new Error('Simulated update failure');

    await act(async () => {
      deferred.reject(error);

      await expect(mutationPromise).rejects.toThrow(
        'Simulated update failure',
      );
    });

    // The original score, body and counter should be restored.
    await waitFor(() => {
      expect(
        queryClient.getQueryData<ReviewListQueryData>(queryKey),
      ).toEqual(initialData);
    });
  });

  it('restores the deleted review and counter when deletion fails', async () => {
    const initialData = createInitialData();

    const { queryClient, queryKey, Wrapper } =
      createTestEnvironment(initialData);

    const deferred = createDeferred<void>();

    vi.mocked(deleteReviewRequest).mockReturnValue(deferred.promise);

    const { result } = renderHook(
      () => useDeleteReviewMutation(TRACK_ID),
      {
        wrapper: Wrapper,
      },
    );

    let mutationPromise!: Promise<void>;

    act(() => {
      mutationPromise = result.current.mutateAsync(FIRST_REVIEW_ID);
    });

    // The review should disappear immediately.
    await waitFor(() => {
      const cachedData =
        queryClient.getQueryData<ReviewListQueryData>(queryKey);

      expect(cachedData?.reviews).toHaveLength(1);

      expect(
        cachedData?.reviews.some(
          (review) => review.id === FIRST_REVIEW_ID,
        ),
      ).toBe(false);

      expect(cachedData?.totalCount).toBe(1);
    });

    const error = new Error('Simulated deletion failure');

    await act(async () => {
      deferred.reject(error);

      await expect(mutationPromise).rejects.toThrow(
        'Simulated deletion failure',
      );
    });

    // The deleted review and original counter should be restored.
    await waitFor(() => {
      expect(
        queryClient.getQueryData<ReviewListQueryData>(queryKey),
      ).toEqual(initialData);
    });
  });

  it('invalidates album review caches after creating a review', async () => {
    const { queryClient, Wrapper } =
      createTestEnvironment(createInitialData());
    const albumQueryKeys = seedAlbumReviewQueries(queryClient);

    vi.mocked(createReviewRequest).mockResolvedValue(
      createReview({
        id: '7fc127b1-7033-462a-aacd-b76cc3c3a6f5',
        body: 'New review',
      }),
    );

    const { result } = renderHook(
      () => useCreateReviewMutation(TRACK_ID, USER_ID),
      { wrapper: Wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({
        track_mbid: 'a2d5d2f7-3f3c-4e4b-9d2a-8d7b1a2c3d4e',
        score: 4,
        body: 'New review',
      });
    });

    albumQueryKeys.forEach((queryKey) => {
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
    });
  });

  it('invalidates album review caches after updating a review', async () => {
    const { queryClient, Wrapper } =
      createTestEnvironment(createInitialData());
    const albumQueryKeys = seedAlbumReviewQueries(queryClient);

    vi.mocked(updateReviewRequest).mockResolvedValue(
      createReview({
        score: 2,
        body: 'Updated review',
      }),
    );

    const { result } = renderHook(
      () => useUpdateReviewMutation(TRACK_ID),
      { wrapper: Wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({
        reviewId: FIRST_REVIEW_ID,
        payload: {
          new_score_value: 2,
          new_body: 'Updated review',
        },
      });
    });

    albumQueryKeys.forEach((queryKey) => {
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
    });
  });

  it('invalidates album review caches after deleting a review', async () => {
    const { queryClient, Wrapper } =
      createTestEnvironment(createInitialData());
    const albumQueryKeys = seedAlbumReviewQueries(queryClient);

    vi.mocked(deleteReviewRequest).mockResolvedValue(undefined);

    const { result } = renderHook(
      () => useDeleteReviewMutation(TRACK_ID),
      { wrapper: Wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync(FIRST_REVIEW_ID);
    });

    albumQueryKeys.forEach((queryKey) => {
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
    });
  });

});