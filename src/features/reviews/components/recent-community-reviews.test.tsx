import type { ReactElement } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CommunityReviewItem } from '@/features/reviews/types';
import { queryKeys } from '@/lib/query/query-keys';

import { RecentCommunityReviewsClient } from './recent-community-reviews-client';

function renderWithQueryClient(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
    },
  });

  return {
    ...render(
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
    ),
    queryClient,
  };
}

const review: CommunityReviewItem = {
  id: '5fc127b1-7033-462a-aacd-b76cc3f3a6f3',
  score: 4.5,
  body: '<img src=x onerror=alert(1)> This is text, not markup.',
  created_at: '2026-12-10T12:00:00Z',
  author: {
    id: '6fc127b1-7033-462a-aacd-b76cc3f3a6f3',
    username: 'MusicFan',
  },
  track: {
    id: '7fc127b1-7033-462a-aacd-b76cc3f3a6f3',
    mbid: '8fc127b1-7033-462a-aacd-b76cc3f3a6f3',
    title: 'Numb',
    album_title: 'Meteora',
    album_mbid: '9fc127b1-7033-462a-aacd-b76cc3f3a6f3',
    artist_name: 'Linkin Park',
    artist_mbid: null,
  },
};

describe('RecentCommunityReviewsClient', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders recent review details and treats review text as plain text', async () => {
    const { container } = renderWithQueryClient(
      <RecentCommunityReviewsClient initialReviews={[review]} />,
    );

    expect(await screen.findByText('MusicFan')).toBeInTheDocument();
    expect(screen.getByText('Numb')).toBeInTheDocument();
    expect(screen.getByText('Linkin Park')).toBeInTheDocument();
    expect(screen.getByText('Meteora')).toBeInTheDocument();
    expect(
      screen.getByText('<img src=x onerror=alert(1)> This is text, not markup.'),
    ).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByLabelText('Nota 4,5 de 5')).toBeInTheDocument();
  });

  it('renders the empty state when there are no recent reviews', async () => {
    renderWithQueryClient(<RecentCommunityReviewsClient initialReviews={[]} />);

    expect(
      await screen.findByText('Ainda não há avaliações publicadas.'),
    ).toBeInTheDocument();
  });

  it('keeps server-provided reviews visible when refreshing the feed fails', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: async () => ({ message: 'Unavailable' }),
    });

    const { queryClient } = renderWithQueryClient(
      <RecentCommunityReviewsClient initialReviews={[review]} />,
    );

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.reviews.recent(),
      });
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Não foi possível atualizar as avaliações recentes.',
    );
    expect(screen.getByText('Numb')).toBeInTheDocument();
  });
});
