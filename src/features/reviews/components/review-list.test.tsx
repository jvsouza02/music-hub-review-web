import { afterEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen } from '@testing-library/react';

import type { ReviewResponse } from '@/lib/api/generated/types.gen';

import { ReviewList } from './review-list';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import type { ReactElement } from 'react';

function renderWithQueryClient(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>,
  );
}

const ownerId = '5fc127b1-7033-462a-aacd-b76cc3f3a6f3';
const trackId = '8fc127b1-7033-462a-aacd-b76cc3f3a6f3';

const review: ReviewResponse = {
  id: '9fc127b1-7033-462a-aacd-b76cc3f3a6f3',
  user_id: ownerId,
  track_id: trackId,
  score: 4.5,
  body: 'Excellent track.',
  created_at: '2026-11-30T12:00:00Z',
  updated_at: '2026-11-30T12:00:00Z',
};

describe('ReviewList', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders review content and leaves personal management in the dedicated panel', () => {
    renderWithQueryClient(
      <ReviewList
        trackId={trackId}
        reviews={[review]}
        authors={{ [ownerId]: 'João' }}
        totalCount={1}
        hasMore={false}
        currentUserId={ownerId}
      />,
    );

    expect(screen.getByText('João')).toBeInTheDocument();
    expect(screen.getByText('Excellent track.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nota 4,5 de 5')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Editar avaliação' }),
    ).not.toBeInTheDocument();
  });

  it('loads additional reviews and advances the offset by the loaded count', async () => {
    const nextReview: ReviewResponse = {
      ...review,
      id: 'afc127b1-7033-462a-aacd-b76cc3f3a6f3',
      user_id: 'bfc127b1-7033-462a-aacd-b76cc3f3a6f3',
      body: 'Review from page two.',
      created_at: '2026-12-01T12:00:00Z',
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [nextReview], hasMore: false }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const firstPage = Array.from({ length: 20 }, (_, index) => ({
      ...review,
      id: `9fc127b1-7033-462a-aacd-b76cc3f3a6${String(index).padStart(2, '0')}`,
    }));

    renderWithQueryClient(
      <ReviewList
        trackId={trackId}
        reviews={firstPage}
        authors={{ [ownerId]: 'João' }}
        totalCount={21}
        hasMore
        currentUserId={null}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Carregar mais avaliações' }),
    );

    expect(await screen.findByText('Review from page two.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const requestUrl = new URL(String(fetchMock.mock.calls[0][0]), 'http://localhost');
    expect(requestUrl.pathname).toBe('/api/reviews');
    expect(requestUrl.searchParams.get('trackId')).toBe(trackId);
    expect(requestUrl.searchParams.get('limit')).toBe('20');
    expect(requestUrl.searchParams.get('offset')).toBe('20');

    expect(
      screen.queryByRole('button', { name: 'Carregar mais avaliações' }),
    ).not.toBeInTheDocument();
  });

  it('does not expose another user review management controls', () => {
    renderWithQueryClient(
      <ReviewList
        trackId={trackId}
        reviews={[review]}
        authors={{ [ownerId]: 'João' }}
        totalCount={1}
        hasMore={false}
        currentUserId="bfc127b1-7033-462a-aacd-b76cc3f3a6f3"
      />,
    );

    expect(
      screen.queryByRole('button', { name: 'Editar avaliação' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Excluir avaliação' }),
    ).not.toBeInTheDocument();
  });
});
