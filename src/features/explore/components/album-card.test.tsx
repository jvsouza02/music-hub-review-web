import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { AlbumResponse } from '@/lib/api/generated/types.gen';

import { AlbumCard } from './album-card';

const album: AlbumResponse = {
  id: '0e9f6c37-90b9-4e3e-9262-98f92b7745d0',
  mbid: 'b5b4bb4b-8ba5-3acf-88cb-4cae2699d8da',
  artist_id: 'd1f3e5a7-9b2c-4d6e-8f10-123456789abc',
  title: 'Meteora',
  total_tracks: 13,
  average_score: 4.5,
  review_count: 10,
};

describe('AlbumCard', () => {
  it('links to the release-group details route', () => {
    render(<AlbumCard album={album} />);

    expect(
      screen.getByRole('link', { name: 'Ver detalhes do álbum Meteora' }),
    ).toHaveAttribute(
      'href',
      `/albums/release-group/${album.mbid}`,
    );
  });
});
