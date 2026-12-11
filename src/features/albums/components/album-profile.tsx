import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarDays, Music2 } from 'lucide-react';

import { AlbumCover } from '@/components/media/album-cover';

import {
  fetchAlbumByMbid,
  fetchAlbumByReleaseGroup,
  fetchAlbumTracks,
} from '@/features/albums/api/server';

import { RatingSummary } from '@/features/explore/components/rating-summary';

import { AlbumReviewList } from '@/features/reviews/components/album-review-list';

import { getHttpStatus } from '@/lib/api/api-error';
import {
  getReleaseCoverUrl,
  getReleaseGroupCoverUrl,
} from '@/lib/media/cover-art';

import {
  AlbumTrackList,
  AlbumTrackListSkeleton,
} from './album-track-list';

type AlbumProfileProps = {
  albumMbid: string;
};

type AlbumReleaseGroupProfileProps = {
  releaseGroupMbid: string;
};

type ReleaseAlbum = Awaited<
  ReturnType<typeof fetchAlbumByMbid>
>;

type ReleaseGroupAlbum = Awaited<
  ReturnType<typeof fetchAlbumByReleaseGroup>
>;

type AlbumData = ReleaseAlbum | ReleaseGroupAlbum;

type AlbumContentProps = {
  albumId: string;
  reviewCount: number;
};

type AlbumProfileContentProps = {
  album: AlbumData;
};

function AlbumContentSkeleton() {
  return (
    <div className="space-y-10">
      <section
        aria-labelledby="album-tracks-heading"
        className="space-y-5"
      >
        <div>
          <div className="h-7 w-40 animate-pulse rounded bg-muted" />

          <div className="mt-2 h-4 w-64 animate-pulse rounded bg-muted" />
        </div>

        <AlbumTrackListSkeleton />
      </section>

      <section
        aria-labelledby="album-reviews-heading-skeleton"
        className="space-y-5"
      >
        <div className="space-y-2">
          <div className="h-7 w-64 animate-pulse rounded bg-muted" />
          <div className="h-4 w-36 animate-pulse rounded bg-muted" />
        </div>

        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse rounded-xl border border-border bg-card p-5"
          >
            <div className="h-4 w-32 rounded bg-muted" />
            <div className="mt-4 h-4 w-48 rounded bg-muted" />
            <div className="mt-3 h-4 w-full rounded bg-muted" />
          </div>
        ))}
      </section>
    </div>
  );
}

export function AlbumProfileSkeleton() {
  return (
    <div
      className="space-y-10"
      role="status"
      aria-label="Carregando álbum"
    >
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="size-40 shrink-0 animate-pulse rounded-2xl bg-muted sm:size-52" />

          <div className="min-w-0 flex-1 space-y-3">
            <div className="h-3 w-16 animate-pulse rounded bg-muted" />
            <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        </div>
      </section>

      <AlbumContentSkeleton />
    </div>
  );
}

export async function AlbumProfile({
  albumMbid,
}: AlbumProfileProps) {
  const album = await loadAlbumDetails(
    () => fetchAlbumByMbid(albumMbid),
  );

  return <AlbumProfileContent album={album} />;
}

export async function AlbumReleaseGroupProfile({
  releaseGroupMbid,
}: AlbumReleaseGroupProfileProps) {
  const album = await loadAlbumDetails(
    () => fetchAlbumByReleaseGroup(releaseGroupMbid),
  );

  return <AlbumProfileContent album={album} />;
}

async function loadAlbumDetails<T>(
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (getHttpStatus(error) === 404) {
      notFound();
    }

    throw error;
  }
}

function AlbumProfileContent({
  album,
}: AlbumProfileContentProps) {
  const coverUrl =
    'release_group_mbid' in album
      ? getReleaseGroupCoverUrl(album.release_group_mbid)
      : getReleaseCoverUrl(album.mbid);

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="w-40 shrink-0 sm:w-52">
            <AlbumCover
              src={coverUrl}
              alt={`Capa do álbum ${album.title}`}
              sizes="(max-width: 640px) 160px, 208px"
              loading="eager"
              className="rounded-2xl"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="mb-2 text-sm font-medium text-primary">
              Álbum
            </p>

            <h1 className="wrap-break-word text-2xl font-bold tracking-tight sm:text-3xl">
              {album.title}
            </h1>

            <p className="mt-3 text-sm text-muted-foreground">
              Por{' '}
              <Link
                href={`/artists/${album.artist_mbid}`}
                className="font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {album.artist_name}
              </Link>
            </p>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              {album.release_date && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays
                    aria-hidden="true"
                    className="size-3.5"
                  />
                  Lançamento: {album.release_date}
                </span>
              )}

              <span className="inline-flex items-center gap-1.5">
                <Music2
                  aria-hidden="true"
                  className="size-3.5"
                />
                {album.total_tracks}{' '}
                {album.total_tracks === 1 ? 'faixa' : 'faixas'}
              </span>
            </div>

            <div className="mt-5">
              <RatingSummary
                averageScore={album.average_score}
                reviewCount={album.review_count}
              />

              <p className="mt-1 text-xs text-muted-foreground">
                Avaliações da comunidade
              </p>
            </div>
          </div>
        </div>
      </section>

      <Suspense fallback={<AlbumContentSkeleton />}>
        <AlbumContent
          albumId={album.id}
          reviewCount={album.review_count ?? 0}
        />
      </Suspense>
    </div>
  );
}

async function AlbumContent({
  albumId,
  reviewCount,
}: AlbumContentProps) {
  const tracks = await fetchAlbumTracks(albumId);

  return (
    <div className="space-y-10">
      <section
        aria-labelledby="album-tracks-heading"
        className="space-y-5"
      >
        <div>
          <h2
            id="album-tracks-heading"
            className="text-xl font-bold tracking-tight sm:text-2xl"
          >
            Faixas do álbum
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore as músicas e consulte suas avaliações.
          </p>
        </div>

        <AlbumTrackList tracks={tracks} />
      </section>

      <AlbumReviewList
        albumId={albumId}
        tracks={tracks}
        totalCount={reviewCount}
      />
    </div>
  );
}