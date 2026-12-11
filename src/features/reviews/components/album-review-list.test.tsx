import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import type { ReactElement } from 'react';

import type {
  ReviewResponse,
  TrackResponse,
  UserPublicSchema,
} from '@/lib/api/generated/types.gen';

import type {
  AlbumReviewItem,
  AlbumReviewPage,
} from '@/features/reviews/types';

import { AlbumReviewList } from './album-review-list';

const ALBUM_ID = '2d21e8a4-3a61-4e44-9f1c-8b6a7f3d2c10';

const TRACK_ID = '8fc127b1-7033-462a-aacd-b76cc3f3a6f3';

const TRACK_MBID = '9fc127b1-7033-462a-aacd-b76cc3f3a6f3';

const USER_ID = '5fc127b1-7033-462a-aacd-b76cc3f3a6f3';

function createUuid(suffix: number): string {
  return `00000000-0000-4000-8000-${String(suffix).padStart(12, '0')}`;
}

const tracks = [
  {
    id: TRACK_ID,
    mbid: TRACK_MBID,
    title: 'Numb',
  },
] as unknown as TrackResponse[];

const author: UserPublicSchema = {
  id: USER_ID,
  username: 'João',
};

function createAlbumReviewItem(
  index = 0,
  overrides: Partial<ReviewResponse> = {},
  reviewAuthor: UserPublicSchema | null = author,
): AlbumReviewItem {
  return {
    review: {
      id: createUuid(index + 100),
      user_id: USER_ID,
      track_id: TRACK_ID,
      score: 4.5,
      body: `Review body ${index}`,
      created_at: '2026-11-30T12:00:00Z',
      updated_at: '2026-11-30T12:00:00Z',
      ...overrides,
    },
    author: reviewAuthor,
  };
}

function createAlbumReviewPage(
  items: AlbumReviewItem[],
  hasMore = false,
): AlbumReviewPage {
  return {
    items,
    hasMore,
  };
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

describe('AlbumReviewList', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders review information correctly', async () => {
    const item = createAlbumReviewItem(
      0,
      {
        body: 'Excellent track from a great album.',
      },
    );

    fetchMock.mockResolvedValueOnce(
      createResponse(
        createAlbumReviewPage([item]),
      ),
    );

    renderWithQueryClient(
      <AlbumReviewList
        albumId={ALBUM_ID}
        tracks={tracks}
        totalCount={1}
      />,
    );

    expect(
      await screen.findByText('João'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Numb'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Excellent track from a great album.'),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Nota 4,5 de 5'),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/2026/),
    ).toBeInTheDocument();

    const trackLink = screen.getByRole('link', {
      name: 'Numb',
    });

    expect(trackLink).toHaveAttribute(
      'href',
      `/tracks/${TRACK_MBID}`,
    );

    expect(
      screen.getByText('1 avaliação publicada'),
    ).toBeInTheDocument();
  });

  it('renders evaluations without comments', async () => {
    const item = createAlbumReviewItem(
      0,
      {
        body: null,
      },
    );

    fetchMock.mockResolvedValueOnce(
      createResponse(
        createAlbumReviewPage([item]),
      ),
    );

    renderWithQueryClient(
      <AlbumReviewList
        albumId={ALBUM_ID}
        tracks={tracks}
        totalCount={1}
      />,
    );

    expect(
      await screen.findByText('Avaliação sem comentário.'),
    ).toBeInTheDocument();
  });

  it('displays an empty state when the album has no reviews', async () => {
    fetchMock.mockResolvedValueOnce(
      createResponse(
        createAlbumReviewPage([]),
      ),
    );

    renderWithQueryClient(
      <AlbumReviewList
        albumId={ALBUM_ID}
        tracks={tracks}
        totalCount={0}
      />,
    );

    expect(
      await screen.findByText(
        'Este álbum ainda não possui avaliações.',
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'Acesse uma das faixas e compartilhe sua opinião com a comunidade!',
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Carregar mais avaliações',
      }),
    ).not.toBeInTheDocument();
  });

  it('displays the loading skeleton while fetching reviews', async () => {
    let resolveFetch!: (response: Response) => void;

    const pendingRequest = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });

    fetchMock.mockReturnValueOnce(pendingRequest);

    renderWithQueryClient(
      <AlbumReviewList
        albumId={ALBUM_ID}
        tracks={tracks}
        totalCount={1}
      />,
    );

    expect(
      screen.getByRole('status', {
        name: 'Carregando avaliações',
      }),
    ).toBeInTheDocument();

    await act(async () => {
      resolveFetch(
        createResponse(
          createAlbumReviewPage([
            createAlbumReviewItem(),
          ]),
        ),
      );
    });

    expect(
      await screen.findByText('João'),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('status', {
        name: 'Carregando avaliações',
      }),
    ).not.toBeInTheDocument();
  });

  it('loads additional reviews when clicking load more', async () => {
    const firstPage = Array.from(
      { length: 20 },
      (_, index) => createAlbumReviewItem(index),
    );

    const secondPage = [
      createAlbumReviewItem(20, {
        body: 'Review from the next page.',
      }),
    ];

    fetchMock
      .mockResolvedValueOnce(
        createResponse(
          createAlbumReviewPage(firstPage, true),
        ),
      )
      .mockResolvedValueOnce(
        createResponse(
          createAlbumReviewPage(secondPage, false),
        ),
      );

    renderWithQueryClient(
      <AlbumReviewList
        albumId={ALBUM_ID}
        tracks={tracks}
        totalCount={21}
      />,
    );

    expect(
      await screen.findByText('Review body 0'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Carregar mais avaliações'),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Carregar mais avaliações',
      }),
    );

    expect(
      await screen.findByText('Review from the next page.'),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);

    const secondRequestUrl = new URL(
      String(fetchMock.mock.calls[1][0]),
      'http://localhost',
    );

    expect(secondRequestUrl.pathname).toBe(
      `/api/reviews/album/${ALBUM_ID}`,
    );

    expect(
      secondRequestUrl.searchParams.get('limit'),
    ).toBe('20');

    expect(
      secondRequestUrl.searchParams.get('offset'),
    ).toBe('20');

    expect(
      screen.getByText('21 avaliações publicadas'),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Carregar mais avaliações',
      }),
    ).not.toBeInTheDocument();
  });

  it('displays an error and allows retrying the initial request', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createResponse(
          {
            message: 'Erro ao consultar avaliações.',
          },
          500,
        ),
      )
      .mockResolvedValueOnce(
        createResponse(
          createAlbumReviewPage([
            createAlbumReviewItem(),
          ]),
        ),
      );

    renderWithQueryClient(
      <AlbumReviewList
        albumId={ALBUM_ID}
        tracks={tracks}
        totalCount={1}
      />,
    );

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Não foi possível carregar as avaliações deste álbum.',
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tentar novamente',
      }),
    );

    expect(
      await screen.findByText('João'),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('displays a fallback when the author is unavailable', async () => {
    const item = createAlbumReviewItem(
      0,
      {
        body: 'Review without an available author.',
      },
      null,
    );

    fetchMock.mockResolvedValueOnce(
      createResponse(
        createAlbumReviewPage([item]),
      ),
    );

    renderWithQueryClient(
      <AlbumReviewList
        albumId={ALBUM_ID}
        tracks={tracks}
        totalCount={1}
      />,
    );

    expect(
      await screen.findByText('Usuário indisponível'),
    ).toBeInTheDocument();

    expect(
      screen.getByText('Review without an available author.'),
    ).toBeInTheDocument();
  });
});