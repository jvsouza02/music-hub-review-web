import type { PaginationParams } from '@/lib/api/pagination';

function resourceKeys(resource: string) {
  const all = ['music-hub', resource] as const;

  return {
    all,
    lists: () => [...all, 'list'] as const,
    list: (params: PaginationParams = {}) =>
      [
        ...all,
        'list',
        {
          limit: params.limit ?? 20,
          offset: params.offset ?? 0,
        },
      ] as const,
    details: () => [...all, 'detail'] as const,
    detail: (id: string) => [...all, 'detail', id] as const,
    searches: () => [...all, 'search'] as const,
  };
}

const artists = resourceKeys('artists');
const albums = resourceKeys('albums');
const tracks = resourceKeys('tracks');
const reviews = resourceKeys('reviews');
const users = resourceKeys('users');
const media = ['music-hub', 'media'] as const;

export const queryKeys = {
  media: {
    all: media,
    artistImages: (mbids: readonly string[]) => [...media, 'artist-images', ...mbids] as const,
  },
  users: {
    ...users,
    current: () => [...users.all, 'current'] as const,
    publicProfile: (userId: string) =>
      [...users.all, 'public-profile', userId] as const,
  },

  artists: {
    ...artists,
    byMbid: (mbid: string) => [...artists.all, 'mbid', mbid] as const,
    albums: (artistId: string) =>
      [...artists.detail(artistId), 'albums'] as const,
    searches: artists.searches,
    search: (term: string) => [...artists.searches(), term.trim()] as const,
    localSearch: (term: string) => [...artists.searches(), 'local', term.trim()] as const,
  },

  albums: {
    ...albums,
    byMbid: (mbid: string) => [...albums.all, 'mbid', mbid] as const,
    tracks: (albumId: string) =>
      [...albums.detail(albumId), 'tracks'] as const,
    searches: albums.searches,
    search: (term: string) => [...albums.searches(), term.trim()] as const,
    localSearch: (term: string) => [...albums.searches(), 'local', term.trim()] as const,
  },

  tracks: {
    ...tracks,
    byMbid: (mbid: string) => [...tracks.all, 'mbid', mbid] as const,
    searches: tracks.searches,
    search: (term: string) => [...tracks.searches(), term.trim()] as const,
    localSearch: (term: string) => [...tracks.searches(), 'local', term.trim()] as const,
  },

  reviews: {
    ...reviews,

    byUser: (userId: string, params: PaginationParams = {}) =>
      [
        ...reviews.all,
        'by-user',
        userId,
        {
          limit: params.limit ?? 20,
          offset: params.offset ?? 0,
        },
      ] as const,

    byTrack: (trackId: string, params: PaginationParams = {}) =>
      [
        ...reviews.all,
        'by-track',
        trackId,
        {
          limit: params.limit ?? 20,
          offset: params.offset ?? 0,
        },
      ] as const,

    mineByTrack: (trackId: string, userId?: string | null) =>
      userId
        ? [...reviews.all, 'mine-by-track', trackId, userId] as const
        : [...reviews.all, 'mine-by-track', trackId] as const,

    recent: () => [...reviews.all, 'recent'] as const,

    albumLists: () =>
      [...reviews.all, 'by-album'] as const,

    byAlbum: (albumId: string) =>
      [...reviews.all, 'by-album', albumId] as const,
  },
};