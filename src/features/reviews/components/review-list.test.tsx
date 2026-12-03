import { describe, expect, it, vi } from 'vitest';

import { render, screen } from '@testing-library/react';

import type { ReviewResponse } from '@/lib/api/generated/types.gen';

import { ReviewList } from './review-list';

const { refreshMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
}));

const ownerId = '5fc127b1-7033-462a-aacd-b76cc3f3a6f3';
const otherUserId = '7fc127b1-7033-462a-aacd-b76cc3f3a6f3';

const review: ReviewResponse = {
  id: '9fc127b1-7033-462a-aacd-b76cc3f3a6f3',
  user_id: ownerId,
  track_id: '8fc127b1-7033-462a-aacd-b76cc3f3a6f3',
  score: 4.5,
  body: 'Excellent track.',
  created_at: '2026-11-30T12:00:00Z',
  updated_at: '2026-11-30T12:00:00Z',
};

describe('ReviewList', () => {
  it('renders edit and delete actions for the review owner', () => {
    render(
      <ReviewList
        reviews={[review]}
        authors={{ [ownerId]: 'João' }}
        totalCount={1}
        currentUserId={ownerId}
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Editar avaliação',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Excluir avaliação',
      }),
    ).toBeInTheDocument();
  });

  it('does not render actions for another user', () => {
    render(
      <ReviewList
        reviews={[review]}
        authors={{ [ownerId]: 'João' }}
        totalCount={1}
        currentUserId={otherUserId}
      />,
    );

    expect(
      screen.queryByRole('button', {
        name: 'Editar avaliação',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Excluir avaliação',
      }),
    ).not.toBeInTheDocument();
  });

  it('does not render actions for unauthenticated users', () => {
    render(
      <ReviewList
        reviews={[review]}
        authors={{ [ownerId]: 'João' }}
        totalCount={1}
        currentUserId={null}
      />,
    );

    expect(
      screen.queryByRole('button', {
        name: 'Editar avaliação',
      }),
    ).not.toBeInTheDocument();
  });
});