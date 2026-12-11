import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { TrackResponse } from '@/lib/api/generated/types.gen';

import { TrackCard } from './track-card';

const track: TrackResponse = {
  id: '0e9f6c37-90b9-4e3e-9262-98f92b7745d0',
  mbid: 'd1f3e5a7-9b2c-4d6e-8f10-123456789abc',
  album_id: '2a2c9f87-2f31-4b70-bb6f-86e4a8f61c0f',
  album_mbid: 'b5b4bb4b-8ba5-3acf-88cb-4cae2699d8da',
  title: 'Faint',
  position: 2,
  duration_ms: 162000,
  average_score: 4.5,
  review_count: 10,
};

describe('TrackCard', () => {
  it('links to the track details page', () => {
    render(<TrackCard track={track} />);

    expect(
      screen.getByRole('link', { name: 'Ver detalhes da faixa Faint' }),
    ).toHaveAttribute('href', `/tracks/${track.mbid}`);
  });
});
