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

function renderCatalogSearch(defaultRetry = false) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: defaultRetry ? 2 : false,
        retryDelay: 10,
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

    expect(input).toHaveAttribute('maxLength', '100');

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
        expect(fetchMock).toHaveBeenCalledTimes(6);
      },
      {
        timeout: 3_000,
      },
    );

    const requestedUrls = fetchMock.mock.calls.map(([url]) =>
      String(url),
    );

    expect(requestedUrls).toEqual(
      expect.arrayContaining([
        '/api/catalog/artists/search/local?query=U2',
        '/api/catalog/albums/search/local?query=U2',
        '/api/catalog/tracks/search/local?query=U2',
        '/api/catalog/artists/search?query=U2',
        '/api/catalog/albums/search?query=U2',
        '/api/catalog/tracks/search?query=U2',
      ]),
    );
  });


  it('does not retry catalog searches after the backend returns an upstream error', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: 'CATALOG_UNAVAILABLE', message: 'Indisponível' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    vi.stubGlobal('fetch', fetchMock);
    renderCatalogSearch(true);

    fireEvent.change(
      screen.getByRole('searchbox', { name: /artista, álbum ou faixa/i }),
      { target: { value: 'Linkin Park' } },
    );

    await waitFor(
      () => {
        expect(fetchMock).toHaveBeenCalledTimes(6);
      },
      { timeout: 3_000 },
    );

    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('collapses repeated whitespace before sending the search request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(createSearchResponse());
    vi.stubGlobal('fetch', fetchMock);

    renderCatalogSearch();

    fireEvent.change(
      screen.getByRole('searchbox', { name: /artista, álbum ou faixa/i }),
      { target: { value: '  Linkin   Park  ' } },
    );

    await waitFor(
      () => {
        expect(fetchMock).toHaveBeenCalledTimes(6);
      },
      { timeout: 3_000 },
    );

    const requestedUrls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(requestedUrls).toContain(
      '/api/catalog/artists/search/local?query=Linkin+Park',
    );
    expect(requestedUrls).toContain(
      '/api/catalog/albums/search/local?query=Linkin+Park',
    );
    expect(requestedUrls).toContain(
      '/api/catalog/tracks/search/local?query=Linkin+Park',
    );
    expect(requestedUrls).toContain(
      '/api/catalog/artists/search?query=Linkin+Park',
    );
    expect(requestedUrls).toContain(
      '/api/catalog/albums/search?query=Linkin+Park',
    );
    expect(requestedUrls).toContain(
      '/api/catalog/tracks/search?query=Linkin+Park',
    );
  });

  it('renders local catalog matches while the MusicBrainz search is still pending', async () => {
    const artistMbid = 'd1f3e5a7-9b2c-4d6e-8f10-123456789abc';
    const artist = {
      mbid: artistMbid,
      name: 'Linkin Park',
      disambiguation: 'American rock band',
      country: 'US',
      average_score: 4.8,
      review_count: 14,
    };

    let resolveRemoteArtist: ((response: Response) => void) | undefined;
    const remoteArtistResponse = new Promise<Response>((resolve) => {
      resolveRemoteArtist = resolve;
    });

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/catalog/artists/search/local?query=LP') {
        return Promise.resolve(
          new Response(JSON.stringify([artist]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }

      if (url === '/api/catalog/artists/search?query=LP') {
        return remoteArtistResponse;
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

    await waitFor(
      () => {
        expect(fetchMock).toHaveBeenCalledWith(
          '/api/catalog/artists/search?query=LP',
          expect.objectContaining({ method: 'GET' }),
        );
      },
      { timeout: 3_000 },
    );

    resolveRemoteArtist?.(
      new Response(JSON.stringify([artist]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await waitFor(() => {
      expect(
        screen.getAllByRole('link', { name: 'Ver detalhes de Linkin Park' }),
      ).toHaveLength(1);
    });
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

    await waitFor(
      () => {
        expect(
          screen.getByRole('link', { name: 'Ver detalhes de Linkin Park' }),
        ).toHaveAttribute('href', `/artists/${artistMbid}`);
      },
      { timeout: 3_000 },
    );

    await waitFor(
      () => {
        expect(fetchMock).toHaveBeenCalledWith(
          '/api/media/artist-images',
          expect.objectContaining({
            method: 'POST',
            body: JSON.stringify({ mbids: [artistMbid] }),
          }),
        );
      },
      { timeout: 3_000 },
    );
  });


  it('does not query MusicBrainz when all local categories already fill the first page', async () => {
    const makeMbid = (value: number) =>
      `${value.toString(16).padStart(8, '0')}-0000-4000-8000-000000000000`;

    const artists = Array.from({ length: 25 }, (_, index) => ({
      mbid: makeMbid(index + 1),
      name: `Known Artist ${index + 1}`,
      disambiguation: null,
      country: null,
      average_score: null,
      review_count: 0,
    }));
    const albums = Array.from({ length: 25 }, (_, index) => ({
      mbid: makeMbid(index + 101),
      title: `Known Album ${index + 1}`,
      artist_name: 'Known Artist',
      artist_mbid: makeMbid(1),
      release_date: null,
      total_tracks: null,
      average_score: null,
      review_count: 0,
    }));
    const tracks = Array.from({ length: 25 }, (_, index) => ({
      mbid: makeMbid(index + 201),
      title: `Known Track ${index + 1}`,
      artist_name: 'Known Artist',
      album_title: null,
      album_mbid: null,
      average_score: null,
      review_count: 0,
    }));

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/catalog/artists/search/local?query=Known') {
        return Promise.resolve(new Response(JSON.stringify(artists), { status: 200 }));
      }
      if (url === '/api/catalog/albums/search/local?query=Known') {
        return Promise.resolve(new Response(JSON.stringify(albums), { status: 200 }));
      }
      if (url === '/api/catalog/tracks/search/local?query=Known') {
        return Promise.resolve(new Response(JSON.stringify(tracks), { status: 200 }));
      }
      if (url === '/api/media/artist-images') {
        return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
      }
      return Promise.resolve(createSearchResponse());
    });

    vi.stubGlobal('fetch', fetchMock);
    renderCatalogSearch();

    fireEvent.change(
      screen.getByRole('searchbox', { name: /artista, álbum ou faixa/i }),
      { target: { value: 'Known' } },
    );

    await waitFor(
      () => {
        const requestedUrls = fetchMock.mock.calls.map(([url]) => String(url));
        expect(requestedUrls).toEqual(
          expect.arrayContaining([
            '/api/catalog/artists/search/local?query=Known',
            '/api/catalog/albums/search/local?query=Known',
            '/api/catalog/tracks/search/local?query=Known',
          ]),
        );
      },
      { timeout: 2_000 },
    );

    await new Promise((resolve) => setTimeout(resolve, 1_400));

    const requestedUrls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(
      requestedUrls.filter((url) =>
        /\/api\/catalog\/(artists|albums|tracks)\/search\?/.test(url),
      ),
    ).toHaveLength(0);
  });

  it('waits for the final input before querying the external catalog', async () => {
    const fetchMock = vi.fn().mockResolvedValue(createSearchResponse());
    vi.stubGlobal('fetch', fetchMock);
    renderCatalogSearch();

    const input = screen.getByRole('searchbox', {
      name: /artista, álbum ou faixa/i,
    });

    fireEvent.change(input, { target: { value: 'Linkin P' } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/catalog/artists/search/local?query=Linkin+P',
        expect.objectContaining({ method: 'GET' }),
      );
    }, { timeout: 2_000 });

    fireEvent.change(input, { target: { value: 'Linkin Park' } });

    await waitFor(() => {
      const requestedUrls = fetchMock.mock.calls.map(([url]) => String(url));
      expect(requestedUrls).toContain(
        '/api/catalog/artists/search/local?query=Linkin+Park',
      );
    }, { timeout: 2_000 });

    await waitFor(() => {
      const requestedUrls = fetchMock.mock.calls.map(([url]) => String(url));
      expect(requestedUrls).toContain(
        '/api/catalog/artists/search?query=Linkin+Park',
      );
      expect(requestedUrls).not.toContain(
        '/api/catalog/artists/search?query=Linkin+P',
      );
    }, { timeout: 3_000 });
  });


  it('skips the external artist search when an exact local artist match exists', async () => {
    const artist = {
      mbid: 'd1f3e5a7-9b2c-4d6e-8f10-123456789abc',
      name: 'Linkin Park',
      disambiguation: null,
      country: 'US',
      average_score: null,
      review_count: 0,
    };

    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url === '/api/catalog/artists/search/local?query=Linkin+Park') {
        return Promise.resolve(new Response(JSON.stringify([artist]), { status: 200 }));
      }
      if (url === '/api/media/artist-images') {
        return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
      }
      return Promise.resolve(createSearchResponse());
    });

    vi.stubGlobal('fetch', fetchMock);
    renderCatalogSearch();

    fireEvent.change(
      screen.getByRole('searchbox', { name: /artista, álbum ou faixa/i }),
      { target: { value: 'Linkin Park' } },
    );

    await waitFor(
      () => {
        expect(
          screen.getByRole('link', { name: 'Ver detalhes de Linkin Park' }),
        ).toBeInTheDocument();
      },
      { timeout: 2_000 },
    );

    await new Promise((resolve) => setTimeout(resolve, 1_400));

    const requestedUrls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(requestedUrls).not.toContain(
      '/api/catalog/artists/search?query=Linkin+Park',
    );
    expect(requestedUrls).toContain(
      '/api/catalog/albums/search?query=Linkin+Park',
    );
    expect(requestedUrls).toContain(
      '/api/catalog/tracks/search?query=Linkin+Park',
    );
  });

});