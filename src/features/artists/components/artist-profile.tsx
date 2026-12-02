import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AlbumCover } from '@/components/media/album-cover';
import { ArtistImage } from '@/components/media/artist-image';

import { fetchArtistByMbid, fetchArtistAlbums } from '@/features/artists/api/server';

import { RatingSummary } from '@/features/explore/components/rating-summary';

import { getHttpStatus } from '@/lib/api/api-error';
import { getReleaseCoverUrl } from '@/lib/media/cover-art';
import { resolveArtistImages } from '@/lib/media/artist-images.server';

type ArtistProfileProps = {
  artistMbid: string;
};

type ArtistImageProps = {
  artistMbid: string;
  artistName: string;
};

type ArtistAlbumsProps = {
  artistId: string;
};

export function ArtistProfileSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando perfil do artista"
      className="space-y-10"
    >
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8">
        <div className="flex items-center gap-5">
          <div className="size-14 shrink-0 animate-pulse rounded-xl bg-muted" />

          <div className="min-w-0 flex-1 space-y-3">
            <div className="h-3 w-20 animate-pulse rounded bg-muted" />
            <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      </section>

      <section className="space-y-5">
        <div className="h-7 w-40 animate-pulse rounded bg-muted" />

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="space-y-3">
              <div className="aspect-square animate-pulse rounded-xl bg-muted" />
              <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export async function ArtistProfile({ artistMbid }: ArtistProfileProps) {
  let artist: Awaited<ReturnType<typeof fetchArtistByMbid>>;

  try {
    artist = await fetchArtistByMbid(artistMbid);
  } catch (error) {
    if (getHttpStatus(error) === 404) {
      notFound();
    }

    throw error;
  }

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="size-14 shrink-0 animate-pulse rounded-xl bg-muted"
              />
            }
          >
            <ArtistProfileImage
              artistMbid={artist.mbid}
              artistName={artist.name}
            />
          </Suspense>

          <div className="min-w-0 flex-1">
            <p className="mb-2 text-sm font-medium text-primary">
              Artista
            </p>

            <h1 className="wrap-break-word text-2xl font-bold tracking-tight sm:text-3xl">
              {artist.name}
            </h1>

            {artist.disambiguation && (
              <p className="mt-2 text-sm text-muted-foreground">
                {artist.disambiguation}
              </p>
            )}

            {artist.country && (
              <p className="mt-2 text-xs text-muted-foreground">
                País: {artist.country}
              </p>
            )}

            <div className="mt-4">
              <RatingSummary
                averageScore={artist.average_score}
                reviewCount={artist.review_count}
              />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="artist-albums-heading" className="space-y-5">
        <div>
          <h2
            id="artist-albums-heading"
            className="text-xl font-bold tracking-tight sm:text-2xl"
          >
            Discografia
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Álbuns associados a este artista.
          </p>
        </div>

        <Suspense fallback={<ArtistAlbumsSkeleton />}>
          <ArtistAlbums artistId={artist.id} />
        </Suspense>
      </section>
    </div>
  );
}

async function ArtistProfileImage({
  artistMbid,
  artistName,
}: ArtistImageProps) {
  const normalizedMbid = artistMbid.toLowerCase();

  const images = await resolveArtistImages([normalizedMbid]);

  return (
    <ArtistImage
      name={artistName}
      image={images[normalizedMbid] ?? null}
    />
  );
}

async function ArtistAlbums({ artistId }: ArtistAlbumsProps) {
  const albums = await fetchArtistAlbums(artistId);

  if (albums.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center">
        <p className="font-medium">Nenhum álbum encontrado</p>

        <p className="mt-2 text-sm text-muted-foreground">
          Ainda não há álbuns cadastrados para este artista.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {albums.map((album) => (
        <article key={album.id} className="group min-w-0">
          <Link
            href={`/albums/${album.mbid}`}
            aria-label={`Ver detalhes do álbum ${album.title}`}
            className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <AlbumCover
              src={getReleaseCoverUrl(album.mbid)}
              alt={`Capa do álbum ${album.title}`}
              sizes="(max-width: 640px) 44vw, (max-width: 1024px) 28vw, 220px"
              className="transition-shadow group-hover:shadow-lg"
            />

            <h3 className="mt-3 line-clamp-2 font-semibold transition-colors group-hover:text-primary">
              {album.title}
            </h3>
          </Link>

          <div className="mt-2 space-y-2">
            {album.release_date && (
              <p className="text-xs text-muted-foreground">
                Lançamento: {album.release_date}
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              {album.total_tracks}{' '}
              {album.total_tracks === 1 ? 'faixa' : 'faixas'}
            </p>

            <RatingSummary
              averageScore={album.average_score}
              reviewCount={album.review_count}
            />
          </div>
        </article>
      ))}
    </div>
  );
}

function ArtistAlbumsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando álbuns do artista"
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="space-y-3">
          <div className="aspect-square animate-pulse rounded-xl bg-muted" />
          <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}