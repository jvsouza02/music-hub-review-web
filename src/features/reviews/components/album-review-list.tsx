'use client';

import Link from 'next/link';
import { useInfiniteQuery } from '@tanstack/react-query';

import { getResponseMessage } from '@/features/reviews/api/client';

import type { TrackResponse } from '@/lib/api/generated/types.gen';

import type {
  AlbumReviewPage,
} from '@/features/reviews/types';

import { queryKeys } from '@/lib/query/query-keys';
import { withBasePath } from '@/lib/app-path';

type AlbumReviewListProps = {
  albumId: string;
  tracks: TrackResponse[];
  totalCount: number;
};

const PAGE_SIZE = 20;

function isAlbumReviewPage(value: unknown): value is AlbumReviewPage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const payload = value as Record<string, unknown>;

  if (
    !Array.isArray(payload.items) ||
    typeof payload.hasMore !== 'boolean' ||
    (payload.totalCount !== undefined && typeof payload.totalCount !== 'number')
  ) {
    return false;
  }

  return payload.items.every((item) => {
    if (typeof item !== 'object' || item === null) {
      return false;
    }

    const entry = item as Record<string, unknown>;
    const review = entry.review;
    const author = entry.author;

    if (typeof review !== 'object' || review === null) {
      return false;
    }

    const reviewData = review as Record<string, unknown>;

    const validReview =
      typeof reviewData.id === 'string' &&
      typeof reviewData.user_id === 'string' &&
      typeof reviewData.track_id === 'string' &&
      typeof reviewData.score === 'number' &&
      (typeof reviewData.body === 'string' ||
        reviewData.body === null) &&
      (typeof reviewData.created_at === 'string' ||
        reviewData.created_at === null) &&
      (typeof reviewData.updated_at === 'string' ||
        reviewData.updated_at === null);

    if (!validReview) {
      return false;
    }

    if (author === null) {
      return true;
    }

    if (typeof author !== 'object') {
      return false;
    }

    const authorData = author as Record<string, unknown>;

    return (
      typeof authorData.id === 'string' &&
      typeof authorData.username === 'string'
    );
  });
}

function formatScore(score: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(score);
}

function formatDate(value: string | null): string | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeZone: 'America/Fortaleza',
  }).format(date);
}

function AlbumReviewListSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Carregando avaliações">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-muted" />

            <div className="flex-1 space-y-2">
              <div className="h-3 w-28 rounded bg-muted" />
              <div className="h-3 w-20 rounded bg-muted" />
            </div>

            <div className="h-7 w-16 rounded-lg bg-muted" />
          </div>

          <div className="mt-4 h-3 w-40 rounded bg-muted" />
          <div className="mt-3 h-4 w-full rounded bg-muted" />
          <div className="mt-2 h-4 w-2/3 rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function AlbumReviewList({
  albumId,
  tracks,
  totalCount,
}: AlbumReviewListProps) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.reviews.byAlbum(albumId),

    initialPageParam: 0,

    queryFn: async ({ pageParam }) => {
      const searchParams = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(pageParam),
      });

      const response = await fetch(
        `${withBasePath(`/api/reviews/album/${encodeURIComponent(albumId)}`)}?${searchParams.toString()}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
          },
          cache: 'no-store',
          credentials: 'same-origin',
        },
      );

      if (!response.ok) {
        const message = await getResponseMessage(response);

        throw new Error(
          message ??
            `Não foi possível carregar as avaliações (HTTP ${response.status}).`,
        );
      }

      const payload: unknown = await response.json();

      if (!isAlbumReviewPage(payload)) {
        throw new Error(
          'A resposta das avaliações do álbum é inválida.',
        );
      }

      return {
        ...payload,
        totalCount,
      };
    },

    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.hasMore
        ? lastPageParam + PAGE_SIZE
        : undefined,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  const trackById = new Map(
    tracks.map((track) => [track.id, track]),
  );

  const cachedTotalCount = query.data?.pages[0]?.totalCount ?? totalCount;
  const displayedCount = Math.max(cachedTotalCount, items.length);

  return (
    <section
      aria-labelledby="album-reviews-heading"
      className="space-y-5"
    >
      <div>
        <h2
          id="album-reviews-heading"
          className="text-xl font-bold tracking-tight sm:text-2xl"
        >
          Avaliações da comunidade
        </h2>

        <p className="mt-1 text-sm text-muted-foreground">
          {displayedCount}{' '}
          {displayedCount === 1
            ? 'avaliação publicada'
            : 'avaliações publicadas'}
        </p>
      </div>

      {query.isPending && <AlbumReviewListSkeleton />}

      {query.isError && items.length === 0 && (
        <div
          className="rounded-xl border border-destructive/30 bg-card p-6 text-center"
          role="alert"
        >
          <p className="font-medium">
            Não foi possível carregar as avaliações deste álbum.
          </p>

          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-4 rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {query.isError && items.length > 0 && (
        <p className="text-sm text-destructive" role="status">
          Ocorreu um erro ao atualizar as avaliações. Exibindo os dados disponíveis.
        </p>
      )}

      {!query.isPending && !query.isError && items.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-6 text-center">
          <p className="font-medium">
            Este álbum ainda não possui avaliações.
          </p>

          <p className="mt-1 text-sm text-muted-foreground">
            Acesse uma das faixas e compartilhe sua opinião com a comunidade!
          </p>
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-3">
          {items.map(({ review, author }) => {
            const track = trackById.get(review.track_id);
            const username = author?.username ?? 'Usuário indisponível';
            const date = formatDate(review.created_at);

            return (
              <article
                key={review.id}
                className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary"
                    >
                      {username.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {username}
                      </p>

                      {date && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {date}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    aria-label={`Nota ${formatScore(review.score)} de 5`}
                    className="shrink-0 rounded-lg bg-primary/10 px-3 py-1 text-sm font-semibold text-primary"
                  >
                    {formatScore(review.score)} / 5
                  </span>
                </div>

                <div className="mt-3 text-sm">
                  <span className="text-muted-foreground">
                    Faixa:{' '}
                  </span>

                  {track ? (
                    <Link
                      href={`/tracks/${track.mbid}`}
                      className="font-medium text-primary transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {track.title}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">
                      Faixa indisponível
                    </span>
                  )}
                </div>

                <div className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  {review.body?.trim() ? (
                    <p className="whitespace-pre-wrap">
                      {review.body}
                    </p>
                  ) : (
                    <p className="italic">
                      Avaliação sem comentário.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {query.isFetchNextPageError && (
        <p className="text-sm text-destructive" role="status">
          Não foi possível carregar a próxima página de avaliações.
        </p>
      )}

      {query.hasNextPage && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => void query.fetchNextPage()}
            disabled={query.isFetchingNextPage}
            className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            {query.isFetchingNextPage
              ? 'Carregando...'
              : query.isFetchNextPageError
                ? 'Tentar carregar novamente'
                : 'Carregar mais avaliações'}
          </button>
        </div>
      )}
    </section>
  );
}