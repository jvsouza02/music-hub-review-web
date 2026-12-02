import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AlbumCover } from './album-cover';

const coverUrl =
  'https://coverartarchive.org/release/5fc127b1-7033-462a-aacd-b76cc3f3a6f3/front-250';

describe('AlbumCover', () => {
  it('renders an optimized image without inline styles', () => {
    render(
      <AlbumCover
        src={coverUrl}
        alt="Capa de Appetite for Destruction"
      />,
    );

    const image = screen.getByRole('img', {
      name: 'Capa de Appetite for Destruction',
    });

    expect(image).not.toHaveAttribute('style');
    expect(image).toHaveAttribute('width', '250');
    expect(image).toHaveAttribute('height', '250');
    expect(image).toHaveAttribute('srcset');
    expect(image).toHaveAttribute('sizes');
  });

  it('shows the fallback when the image fails', () => {
    render(
      <AlbumCover
        src={coverUrl}
        alt="Capa de Appetite for Destruction"
      />,
    );

    const image = screen.getByRole('img', {
      name: 'Capa de Appetite for Destruction',
    });

    fireEvent.error(image);

    expect(
      screen.getByRole('img', {
        name: 'Capa de Appetite for Destruction — capa indisponível',
      }),
    ).toBeInTheDocument();
  });

  it('shows the fallback for an invalid URL', () => {
    render(
      <AlbumCover
        src="https://example.com/image.jpg"
        alt="Capa indisponível"
      />,
    );

    expect(
      screen.getByRole('img', {
        name: 'Capa indisponível — capa indisponível',
      }),
    ).toBeInTheDocument();
  });
});