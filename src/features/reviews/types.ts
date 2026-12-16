import type {
  ReviewResponse,
  UserPublicSchema,
} from '@/lib/api/generated/types.gen';

export type ReviewListQueryData = {
  reviews: ReviewResponse[];
  totalCount: number;
  hasMore?: boolean;
};

export type AlbumReviewItem = {
  review: ReviewResponse;
  author: UserPublicSchema | null;
};

export type AlbumReviewPage = {
  items: AlbumReviewItem[];
  hasMore: boolean;
  totalCount?: number;
};

export type ReviewTrackSummary = {
  id: string;
  mbid: string;
  title: string;
  albumId: string | null;
  albumTitle: string | null;
  albumMbid: string | null;
  artistName: string | null;
  artistMbid: string | null;
};

export type CommunityReviewItem = {
  id: string;
  score: number;
  body: string | null;
  created_at: string;
  author: UserPublicSchema | null;
  track: {
    id: string;
    mbid: string;
    title: string;
    album_title: string | null;
    album_mbid: string | null;
    artist_name: string | null;
    artist_mbid: string | null;
  };
};
