import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useArtistImages } from './use-artist-images';

const artistMbid = 'd1f3e5a7-9b2c-4d6e-8f10-123456789abc';
const secondArtistMbid = '0e9f6c37-90b9-4e3e-9262-98f92b7745d0';

const image = {
  url: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Artist.jpg/512px-Artist.jpg',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Artist.jpg',
  creator: 'Photographer',
  credit: null,
  licenseName: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  attributionRequired: true,
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    );
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useArtistImages', () => {
  it('fetches a normalized batch and returns the resolved images', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          [artistMbid]: image,
          [secondArtistMbid]: null,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(
      () =>
        useArtistImages([
          artistMbid.toUpperCase(),
          secondArtistMbid,
          artistMbid,
        ]),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current[artistMbid]).toEqual(image);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/media/artist-images',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          mbids: [artistMbid, secondArtistMbid].sort(),
        }),
      }),
    );
  });

  it('does not make a request when no valid artist IDs are provided', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useArtistImages(['invalid-mbid']), {
      wrapper: createWrapper(),
    });

    expect(result.current).toEqual({});
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
