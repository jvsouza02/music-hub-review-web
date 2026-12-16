import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AlbumCover } from '@/components/media/album-cover';
import { ArtistProfileImage } from '@/features/artists/components/artist-profile-image';

import {
  fetchArtistByMbid,
  fetchArtistDiscography,
} from '@/features/artists/api/server';

import { getHttpStatus } from '@/lib/api/api-error';
import { getReleaseGroupCoverUrl } from '@/lib/media/cover-art';

type ArtistProfileProps = {
  artistMbid: string;
};

type ArtistDiscographyProps = {
  artistId: string;
};

const SECONDARY_TYPE_LABELS: Record<string, string> = {
  Live: 'Ao vivo',
  Compilation: 'Compilação',
  Soundtrack: 'Trilha sonora',
  Remix: 'Remix',
  'DJ-mix': 'DJ mix',
  'Mixtape/Street': 'Mixtape',
  Spokenword: 'Spoken word',
  Interview: 'Entrevista',
  Audiobook: 'Audiolivro',
  'Audio drama': 'Drama em áudio',
};

function formatSecondaryType(type: string): string {
  return SECONDARY_TYPE_LABELS[type] ?? type;
}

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
            Álbuns catalogados no MusicBrainz, organizados por lançamento.
          </p>
        </div>

        <Suspense fallback={<ArtistAlbumsSkeleton />}>
          <ArtistDiscography artistId={artist.id} />
        </Suspense>
      </section>
    </div>
  );
}

async function ArtistDiscography({
  artistId,
}: ArtistDiscographyProps) {
  const albums = await fetchArtistDiscography(artistId);

  if (albums.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center">
        <p className="font-medium">Nenhum álbum encontrado</p>

        <p className="mt-2 text-sm text-muted-foreground">
          Não encontramos álbuns catalogados para este artista.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {albums.map((album) => {
        const secondaryTypes = album.secondary_types ?? [];

        return (
          <article
            key={album.release_group_mbid}
            className="group min-w-0"
          >
            <Link
              href={`/albums/release-group/${album.release_group_mbid}`}
              prefetch={false}
              aria-label={`Ver detalhes do álbum ${album.title}`}
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <AlbumCover
                src={getReleaseGroupCoverUrl(album.release_group_mbid)}
                alt={`Capa do álbum ${album.title}`}
                sizes="(max-width: 640px) 44vw, (max-width: 1024px) 28vw, 220px"
                className="transition-shadow group-hover:shadow-lg"
              />

              <h3 className="mt-3 line-clamp-2 font-semibold transition-colors group-hover:text-primary">
                {album.title}
              </h3>
            </Link>

            <div className="mt-2 space-y-2">
              {album.first_release_date && (
                <p className="text-xs text-muted-foreground">
                  Primeiro lançamento: {album.first_release_date}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {secondaryTypes.length === 0 ? (
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                    Álbum
                  </span>
                ) : (
                  secondaryTypes.map((type) => (
                    <span
                      key={type}
                      className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                    >
                      {formatSecondaryType(type)}
                    </span>
                  ))
                )}
              </div>
            </div>
          </article>
        );
      })}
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