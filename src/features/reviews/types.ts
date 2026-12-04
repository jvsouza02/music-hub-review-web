import type { ReviewResponse } from '@/lib/api/generated/types.gen';

export type ReviewListQueryData = {
  reviews: ReviewResponse[];
  totalCount: number;
};