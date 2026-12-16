import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import type { ReactElement } from 'react';
import type { ReviewResponse } from '@/lib/api/generated/types.gen';

import { ReviewActions } from './review-actions';

const { refreshMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

const reviewId = '5fc127b1-7033-462a-aacd-b76cc3f3a6f3';

const trackId = '2d21e8a4-3a61-4e44-9f1c-8b6a7f3d2c10';

const userId = '8fc127b1-7033-462a-aacd-b76cc3f3a6f3';

const csrfToken = 'test-csrf-token';

function renderWithQueryClient(ui: ReactElement) {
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

  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>,
  );
}

function createResponse(
  payload: unknown,
  status = 200,
): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(payload),
  } as unknown as Response;
}

function createReviewResponse(
  overrides: Partial<ReviewResponse> = {},
): ReviewResponse {
  return {
    id: reviewId,
    user_id: userId,
    track_id: trackId,
    score: 4.5,
    body: 'Original review',
    created_at: '2026-12-04T12:00:00Z',
    updated_at: '2026-12-04T12:00:00Z',
    ...overrides,
  };
}

describe('ReviewActions', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.stubGlobal('fetch', fetchMock);

    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders edit and delete actions', () => {
    renderWithQueryClient(
      <ReviewActions
        trackId={trackId}
        reviewId={reviewId}
        score={4.5}
        body="Original review"
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Editar avaliação',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Excluir avaliação',
      }),
    ).toBeInTheDocument();
  });

  it('updates the review and refreshes the page', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          csrfToken,
        }),
      )
      .mockResolvedValueOnce(
        createResponse(
          createReviewResponse({
            score: 2.5,
            body: 'Updated review',
          }),
        ),
      );

    renderWithQueryClient(
      <ReviewActions
        trackId={trackId}
        reviewId={reviewId}
        score={4.5}
        body="Original review"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Editar avaliação',
      }),
    );

    fireEvent.click(
      screen.getByRole('radio', {
        name: 'Nota 2,5 de 5',
      }),
    );

    fireEvent.change(
      screen.getByLabelText('Sua opinião (opcional)'),
      {
        target: {
          value: 'Updated review',
        },
      },
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Salvar alterações',
      }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const [url, request] = fetchMock.mock.calls[1];

    expect(url).toBe(`/api/reviews/${reviewId}`);
    expect(request.method).toBe('PUT');

    expect(JSON.parse(request.body)).toEqual({
      new_score_value: 2.5,
      new_body: 'Updated review',
    });

    expect(request.headers['X-CSRF-Token']).toBe(csrfToken);

    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByRole('button', {
        name: 'Editar avaliação',
      }),
    ).toBeInTheDocument();
  });

  it('allows clearing the review comment', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          csrfToken,
        }),
      )
      .mockResolvedValueOnce(
        createResponse(
          createReviewResponse({
            score: 4.5,
            body: null,
          }),
        ),
      );

    renderWithQueryClient(
      <ReviewActions
        trackId={trackId}
        reviewId={reviewId}
        score={4.5}
        body="Original review"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Editar avaliação',
      }),
    );

    fireEvent.change(
      screen.getByLabelText('Sua opinião (opcional)'),
      {
        target: {
          value: '',
        },
      },
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Salvar alterações',
      }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const request = fetchMock.mock.calls[1][1];

    expect(JSON.parse(request.body)).toEqual({
      new_score_value: 4.5,
      new_body: null,
    });

    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });

  it('does not delete when confirmation is cancelled', async () => {
    vi.mocked(window.confirm).mockReturnValue(false);

    renderWithQueryClient(
      <ReviewActions
        trackId={trackId}
        reviewId={reviewId}
        score={4.5}
        body="Original review"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Excluir avaliação',
      }),
    );

    expect(window.confirm).toHaveBeenCalled();

    expect(fetchMock).not.toHaveBeenCalled();

    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('deletes the review and refreshes the page', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          csrfToken,
        }),
      )
      .mockResolvedValueOnce(
        createResponse(null, 204),
      );

    renderWithQueryClient(
      <ReviewActions
        trackId={trackId}
        reviewId={reviewId}
        score={4.5}
        body="Original review"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Excluir avaliação',
      }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const [url, request] = fetchMock.mock.calls[1];

    expect(url).toBe(`/api/reviews/${reviewId}`);
    expect(request.method).toBe('DELETE');

    expect(request.headers['X-CSRF-Token']).toBe(csrfToken);

    expect(request.headers['Content-Type']).toBe('application/json');

    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });

  it('displays errors returned by the API', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          csrfToken,
        }),
      )
      .mockResolvedValueOnce(
        createResponse(
          {
            message: 'Você não tem permissão para executar esta ação.',
          },
          403,
        ),
      );

    renderWithQueryClient(
      <ReviewActions
        trackId={trackId}
        reviewId={reviewId}
        score={4.5}
        body="Original review"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Excluir avaliação',
      }),
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Você não tem permissão para executar esta ação.',
    );

    expect(refreshMock).not.toHaveBeenCalled();
  });
});