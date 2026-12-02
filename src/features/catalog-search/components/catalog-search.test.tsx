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
});