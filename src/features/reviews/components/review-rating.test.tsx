import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ReviewRating } from './review-rating';

const cases = [
  {
    score: 0,
    label: 'Nota 0,0 de 5',
    stars: ['empty', 'empty', 'empty', 'empty', 'empty'],
  },
  {
    score: 0.5,
    label: 'Nota 0,5 de 5',
    stars: ['half', 'empty', 'empty', 'empty', 'empty'],
  },
  {
    score: 1,
    label: 'Nota 1,0 de 5',
    stars: ['full', 'empty', 'empty', 'empty', 'empty'],
  },
  {
    score: 1.5,
    label: 'Nota 1,5 de 5',
    stars: ['full', 'half', 'empty', 'empty', 'empty'],
  },
  {
    score: 2,
    label: 'Nota 2,0 de 5',
    stars: ['full', 'full', 'empty', 'empty', 'empty'],
  },
  {
    score: 2.5,
    label: 'Nota 2,5 de 5',
    stars: ['full', 'full', 'half', 'empty', 'empty'],
  },
  {
    score: 3,
    label: 'Nota 3,0 de 5',
    stars: ['full', 'full', 'full', 'empty', 'empty'],
  },
  {
    score: 3.5,
    label: 'Nota 3,5 de 5',
    stars: ['full', 'full', 'full', 'half', 'empty'],
  },
  {
    score: 4,
    label: 'Nota 4,0 de 5',
    stars: ['full', 'full', 'full', 'full', 'empty'],
  },
  {
    score: 4.5,
    label: 'Nota 4,5 de 5',
    stars: ['full', 'full', 'full', 'full', 'half'],
  },
  {
    score: 5,
    label: 'Nota 5,0 de 5',
    stars: ['full', 'full', 'full', 'full', 'full'],
  },
];

describe('ReviewRating', () => {
  it.each(cases)(
    'renders the $score rating with five correctly filled stars',
    ({ score, label, stars }) => {
      const { container } = render(<ReviewRating score={score} />);

      expect(screen.getByRole('img', { name: label })).toBeInTheDocument();
      expect(
        Array.from(container.querySelectorAll('[data-star-fill]')).map((star) =>
          star.getAttribute('data-star-fill'),
        ),
      ).toEqual(stars);
    },
  );

  it('clamps out-of-range values to the supported scale', () => {
    const { rerender } = render(<ReviewRating score={7} />);
    expect(screen.getByRole('img', { name: 'Nota 5,0 de 5' })).toBeInTheDocument();

    rerender(<ReviewRating score={-1} />);
    expect(screen.getByRole('img', { name: 'Nota 0,0 de 5' })).toBeInTheDocument();
  });
});
