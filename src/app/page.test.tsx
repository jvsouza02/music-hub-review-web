import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import HomePage from './page';

// HomePage is a Server Component. Keep this page-layout test focused on its
// synchronous structure instead of rendering the async server-only data section.
vi.mock('@/features/reviews/components/recent-community-reviews', () => ({
  RecentCommunityReviews: () => null,
  RecentCommunityReviewsSkeleton: () => null,
}));

describe('home page', () => {
  it('renders the project introduction and primary section', () => {
    render(<HomePage />);

    expect(
      screen.getByRole('heading', { level: 1, name: /cada álbum tem uma história/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /conheça o projeto/i })).toHaveAttribute(
      'href',
      '#como-funciona',
    );
  });
});
