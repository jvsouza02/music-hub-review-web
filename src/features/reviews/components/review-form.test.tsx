import type { ReactElement } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReviewResponse } from '@/lib/api/generated/types.gen';

import { ReviewForm } from './review-form';

const { refreshMock } = vi.hoisted(() => ({ refreshMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

const TRACK_ID = '8fc127b1-7033-462a-aacd-b76cc3f3a6f3';
const TRACK_MBID = '9fc127b1-7033-462a-aacd-b76cc3f3a6f3';
const USER_ID = '6fc127b1-7033-462a-aacd-b76cc3f3a6f3';
const CSRF_TOKEN = 'test-csrf-token';

const trackSummary = {
  id: TRACK_ID,
  mbid: TRACK_MBID,
  title: 'Numb',
  albumId: '7fc127b1-7033-462a-aacd-b76cc3f3a6f3',
  albumTitle: 'Meteora',
  albumMbid: '5fc127b1-7033-462a-aacd-b76cc3f3a6f3',
  artistName: 'Linkin Park',
  artistMbid: null,
};

function createReview(overrides: Partial<ReviewResponse> = {}): ReviewResponse {
  return {
    id: '4fc127b1-7033-462a-aacd-b76cc3f3a6f3',
    user_id: USER_ID,
    track_id: TRACK_ID,
    score: 4.5,
    body: 'Original review',
    created_at: '2026-12-10T12:00:00Z',
    updated_at: '2026-12-10T12:00:00Z',
    ...overrides,
  };
}

function renderWithQueryClient(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

function createResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(payload),
  } as unknown as Response;
}

describe('ReviewForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the create form for an unauthenticated visitor', () => {
    renderWithQueryClient(
      <ReviewForm
        trackMbid={TRACK_MBID}
        trackId={TRACK_ID}
        currentUserId={null}
        trackSummary={trackSummary}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Avalie esta faixa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publicar avaliação' })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the existing review controls instead of a duplicate create form', async () => {
    fetchMock.mockResolvedValueOnce(createResponse(createReview()));

    renderWithQueryClient(
      <ReviewForm
        trackMbid={TRACK_MBID}
        trackId={TRACK_ID}
        currentUserId={USER_ID}
        trackSummary={trackSummary}
      />,
    );

    expect(
      await screen.findByRole('button', { name: 'Editar avaliação' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sua avaliação' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Excluir avaliação' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Avalie esta faixa' })).not.toBeInTheDocument();
  });

  it('does not allow creating a potentially duplicate review when the lookup fails', async () => {
    fetchMock.mockResolvedValueOnce(createResponse({ message: 'Unavailable' }, 502));

    renderWithQueryClient(
      <ReviewForm
        trackMbid={TRACK_MBID}
        trackId={TRACK_ID}
        currentUserId={USER_ID}
        trackSummary={trackSummary}
      />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível verificar se você já avaliou esta faixa.',
    );
    expect(screen.queryByRole('button', { name: 'Publicar avaliação' })).not.toBeInTheDocument();
  });

  it('shows an authentication message when the create request returns 401', async () => {
    fetchMock
      .mockResolvedValueOnce(createResponse(null))
      .mockResolvedValueOnce(createResponse({ csrfToken: CSRF_TOKEN }))
      .mockResolvedValueOnce(
        createResponse({ message: 'Authentication required.' }, 401),
      );

    renderWithQueryClient(
      <ReviewForm
        trackMbid={TRACK_MBID}
        trackId={TRACK_ID}
        currentUserId={USER_ID}
        trackSummary={trackSummary}
      />,
    );

    fireEvent.click(
      await screen.findByRole('button', { name: 'Publicar avaliação' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Você precisa entrar na sua conta para publicar uma avaliação.',
    );
    expect(screen.getByRole('link', { name: 'Entrar na minha conta' })).toHaveAttribute(
      'href',
      '/login',
    );
  });

  it('publishes a review and replaces the create form with personal review actions', async () => {
    const createdReview = createReview({ body: 'Newly published review' });
    fetchMock
      .mockResolvedValueOnce(createResponse(null))
      .mockResolvedValueOnce(createResponse({ csrfToken: CSRF_TOKEN }))
      .mockResolvedValueOnce(createResponse(createdReview, 201));

    renderWithQueryClient(
      <ReviewForm
        trackMbid={TRACK_MBID}
        trackId={TRACK_ID}
        currentUserId={USER_ID}
        trackSummary={trackSummary}
      />,
    );

    expect(await screen.findByRole('button', { name: 'Publicar avaliação' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Nota 4,5 de 5' }));
    fireEvent.change(screen.getByLabelText('Sua opinião (opcional)'), {
      target: { value: 'Newly published review' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Publicar avaliação' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Editar avaliação' })).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: 'Publicar avaliação' })).not.toBeInTheDocument();
    expect(refreshMock).toHaveBeenCalled();
  });
});
