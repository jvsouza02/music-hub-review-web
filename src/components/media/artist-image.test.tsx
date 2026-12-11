import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ArtistImage } from './artist-image';

const image = {
  url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Artist.jpg/960px-Artist.jpg',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Artist.jpg',
  creator: 'Photographer',
  credit: 'Wikimedia Commons',
  licenseName: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  attributionRequired: true,
};

describe('ArtistImage', () => {
  it('shows the resolved image and keeps its source and attribution accessible', () => {
    render(<ArtistImage name="Linkin Park" image={image} />);

    expect(
      screen.getByRole('img', { name: 'Foto de Linkin Park' }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('link', {
        name: /Ver origem e licença da imagem de Linkin Park.*Photographer.*CC BY-SA 4.0/i,
      }),
    ).toHaveAttribute('href', image.sourceUrl);
  });

  it('falls back to artist initials when the image fails', () => {
    render(<ArtistImage name="Linkin Park" image={image} />);

    fireEvent.error(screen.getByRole('img', { name: 'Foto de Linkin Park' }));

    expect(
      screen.getByRole('img', {
        name: 'Foto de Linkin Park indisponível',
      }),
    ).toHaveTextContent('L');
  });

  it('shows initials when no image is available', () => {
    render(<ArtistImage name="Meteora" image={null} />);

    expect(
      screen.getByRole('img', { name: 'Foto de Meteora indisponível' }),
    ).toHaveTextContent('M');
  });
});
