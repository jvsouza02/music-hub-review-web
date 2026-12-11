import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { CatalogSearch } from './catalog-search';

function renderCatalogSearch() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <CatalogSearch />
    </QueryClientProvider>,
  );
}

function createSearchResponse() {
  return new Response(JSON.stringify([]), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CatalogSearch', () => {
  it('does not search with fewer than two characters', async () => {
    const fetchMock = vi.fn();

    vi.stubGlobal('fetch', fetchMock);

    renderCatalogSearch();

    const input = screen.getByRole('searchbox', {
      name: /artista, álbum ou faixa/i,
    });

    fireEvent.change(input, {
      target: {
        value: 'P',
      },
    });

    expect(
      screen.getByText(
        'Digite pelo menos 2 caracteres para pesquisar o catálogo.',
      ),
    ).toBeInTheDocument();

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('searches artists, albums and tracks after the debounce', async () => {
    const fetchMock = vi.fn().mockImplementation(() => {
      return Promise.resolve(createSearchResponse());
    });

    vi.stubGlobal('fetch', fetchMock);

    renderCatalogSearch();

    const input = screen.getByRole('searchbox', {
      name: /artista, álbum ou faixa/i,
    });

    fireEvent.change(input, {
      target: {
        value: 'U',
      },
    });

    expect(
      screen.getByText(
        'Digite pelo menos 2 caracteres para pesquisar o catálogo.',
      ),
    ).toBeInTheDocument();

    fireEvent.change(input, {
      target: {
        value: 'U2',
      },
    });

    expect(fetchMock).not.toHaveBeenCalled();

    await waitFor(
      () => {
        expect(fetchMock).toHaveBeenCalledTimes(3);
      },
      {
        timeout: 1500,
      },
    );

    const requestedUrls = fetchMock.mock.calls.map(([url]) =>
      String(url),
    );

    expect(requestedUrls).toEqual(
      expect.arrayContaining([
        '/api/catalog/artists/search?query=U2',
        '/api/catalog/albums/search?query=U2',
        '/api/catalog/tracks/search?query=U2',
      ]),
    );
  });

  it('loads artist images in a separate batch after artist search results arrive', async () => {
    const artistMbid = 'd1f3e5a7-9b2c-4d6e-8f10-123456789abc';
    const artist = {
      mbid: artistMbid,
      name: 'Linkin Park',
      disambiguation: 'American rock band',
      country: 'US',
      average_score: null,
      review_count: 0,
    };

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === `/api/catalog/artists/search?query=LP`) {
        return Promise.resolve(
          new Response(JSON.stringify([artist]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }

      if (url === '/api/media/artist-images') {
        return Promise.resolve(
          new Response(JSON.stringify({ [artistMbid]: null }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }

      return Promise.resolve(createSearchResponse());
    });

    vi.stubGlobal('fetch', fetchMock);

    renderCatalogSearch();

    fireEvent.change(
      screen.getByRole('searchbox', { name: /artista, álbum ou faixa/i }),
      { target: { value: 'LP' } },
    );

    expect(
      await screen.findByRole('link', { name: 'Ver detalhes de Linkin Park' }),
    ).toHaveAttribute('href', `/artists/${artistMbid}`);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/media/artist-images',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ mbids: [artistMbid] }),
        }),
      );
    });
  });

});