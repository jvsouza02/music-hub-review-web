import { describe, expect, it } from 'vitest';

import {
  createReviewSchema,
  updateReviewSchema,
} from './review.schema';

const validCreateReview = {
  track_mbid: '5fc127b1-7033-462a-aacd-b76cc3f3a6f3',
  score: 3,
  body: null,
};

describe('createReviewSchema', () => {
  it('accepts a zero score', () => {
    const result = createReviewSchema.safeParse({
      ...validCreateReview,
      score: 0,
    });

    expect(result.success).toBe(true);
  });

  it('accepts the maximum score', () => {
    const result = createReviewSchema.safeParse({
      ...validCreateReview,
      score: 5,
    });

    expect(result.success).toBe(true);
  });

  it('rejects scores outside the valid range or interval', () => {
    for (const score of [-0.5, 5.5, 1.25]) {
      const result = createReviewSchema.safeParse({
        ...validCreateReview,
        score,
      });

      expect(result.success).toBe(false);
    }
  });

  it('accepts review text with 5000 characters', () => {
    const result = createReviewSchema.safeParse({
      ...validCreateReview,
      body: 'a'.repeat(5000),
    });

    expect(result.success).toBe(true);
  });

  it('rejects review text exceeding 5000 characters', () => {
    const result = createReviewSchema.safeParse({
      ...validCreateReview,
      body: 'a'.repeat(5001),
    });

    expect(result.success).toBe(false);
  });
});

describe('updateReviewSchema', () => {
  it('accepts a zero score', () => {
    const result = updateReviewSchema.safeParse({
      new_score_value: 0,
    });

    expect(result.success).toBe(true);
  });

  it('rejects invalid scores', () => {
    for (const score of [-0.5, 5.5, 1.25]) {
      const result = updateReviewSchema.safeParse({
        new_score_value: score,
      });

      expect(result.success).toBe(false);
    }
  });

  it('accepts review text with 5000 characters', () => {
    const result = updateReviewSchema.safeParse({
      new_body: 'a'.repeat(5000),
    });

    expect(result.success).toBe(true);
  });

  it('rejects review text exceeding 5000 characters', () => {
    const result = updateReviewSchema.safeParse({
      new_body: 'a'.repeat(5001),
    });

    expect(result.success).toBe(false);
  });
});