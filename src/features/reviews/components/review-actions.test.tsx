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

import { ReviewActions } from './review-actions';

const { refreshMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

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

describe('ReviewActions', () => {
  const reviewId = '5fc127b1-7033-462a-aacd-b76cc3f3a6f3';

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
    render(
      <ReviewActions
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
          csrfToken: 'test-csrf-token',
        }),
      )
      .mockResolvedValueOnce(
        createResponse({}),
      );

    render(
      <ReviewActions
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

    expect(request.headers['X-CSRF-Token']).toBe(
      'test-csrf-token',
    );

    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalled();
    });
  });

  it('allows clearing the review comment', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          csrfToken: 'test-csrf-token',
        }),
      )
      .mockResolvedValueOnce(
        createResponse({}),
      );

    render(
      <ReviewActions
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
      new_body: '',
    });
  });

  it('does not delete when confirmation is cancelled', async () => {
    vi.mocked(window.confirm).mockReturnValue(false);

    render(
      <ReviewActions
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
  });

  it('deletes the review and refreshes the page', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          csrfToken: 'test-csrf-token',
        }),
      )
      .mockResolvedValueOnce(
        createResponse(null, 204),
      );

    render(
      <ReviewActions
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

    expect(request.headers['X-CSRF-Token']).toBe(
      'test-csrf-token',
    );

    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalled();
    });

    expect(request.headers['Content-Type']).toBe('application/json');
  });

  it('displays errors returned by the API', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse({
          csrfToken: 'test-csrf-token',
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

    render(
      <ReviewActions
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