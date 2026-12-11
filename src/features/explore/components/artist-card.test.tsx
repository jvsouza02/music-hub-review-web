import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ArtistResponse } from '@/lib/api/generated/types.gen';

import { ArtistCard } from './artist-card';

const artist: ArtistResponse = {
  id: '0e9f6c37-90b9-4e3e-9262-98f92b7745d0',
  mbid: 'd1f3e5a7-9b2c-4d6e-8f10-123456789abc',
  name: 'Linkin Park',
  country: 'Estados Unidos',
  review_count: 10,
};

describe('ArtistCard', () => {
  it('links to the artist details page', () => {
    render(<ArtistCard artist={artist} />);

    expect(
      screen.getByRole('link', { name: 'Ver detalhes do artista Linkin Park' }),
    ).toHaveAttribute('href', `/artists/${artist.mbid}`);
  });
});
