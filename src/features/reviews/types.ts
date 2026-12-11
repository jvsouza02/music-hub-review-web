import type {
  ReviewResponse,
  UserPublicSchema,
} from '@/lib/api/generated/types.gen';

export type ReviewListQueryData = {
  reviews: ReviewResponse[];
  totalCount: number;
};

export type AlbumReviewItem = {
  review: ReviewResponse;
  author: UserPublicSchema | null;
};

export type AlbumReviewPage = {
  items: AlbumReviewItem[];
  hasMore: boolean;
};