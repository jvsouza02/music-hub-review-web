'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { getResponseMessage } from '@/features/reviews/api/client';

import type { ReviewResponse } from '@/lib/api/generated/types.gen';
import { queryKeys } from '@/lib/query/query-keys';
import { withBasePath } from '@/lib/app-path';

import type { ReviewListQueryData } from '@/features/reviews/types';

type ReviewListProps = {
  trackId: string | null;
  reviews: ReviewResponse[];
  authors: Record<string, string>;
  totalCount: number;
  hasMore: boolean;
  currentUserId: string | null;
};

const PAGE_SIZE = 20;


function parseReviewPage(
  value: unknown,
): { items: ReviewResponse[]; hasMore: boolean } | null {
  if (typeof value !== 'object' || value === null) return null;

  const payload = value as Record<string, unknown>;
  if (!Array.isArray(payload.items) || typeof payload.hasMore !== 'boolean') {
    return null;
  }

  const items = payload.items;
  const isReview = (item: unknown): item is ReviewResponse => {
    if (typeof item !== 'object' || item === null) return false;
    const review = item as Record<string, unknown>;

    return (
      typeof review.id === 'string' &&
      typeof review.user_id === 'string' &&
      typeof review.track_id === 'string' &&
      typeof review.score === 'number' &&
      (typeof review.body === 'string' || review.body === null) &&
      (typeof review.created_at === 'string' || review.created_at === null) &&
      (typeof review.updated_at === 'string' || review.updated_at === null)
    );
  };

  return items.every(isReview)
    ? { items, hasMore: payload.hasMore }
    : null;
}

function formatScore(score: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(score);
}

function formatDate(value: string | null): string | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeZone: 'America/Fortaleza',
  }).format(date);
}

export function ReviewList({
  trackId,
  reviews: initialReviews,
  authors,
  totalCount: initialTotalCount,
  hasMore: initialHasMore,
  currentUserId,
}: ReviewListProps) {
  const queryClient = useQueryClient();
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  const queryKey = queryKeys.reviews.byTrack(trackId ?? 'unavailable');

  const initialData: ReviewListQueryData = {
    reviews: initialReviews,
    totalCount: initialTotalCount,
    hasMore: initialHasMore,
  };

  const query = useQuery<ReviewListQueryData>({
    queryKey,
    enabled: Boolean(trackId),
    initialData,
    queryFn: async () => {
      if (!trackId) {
        return initialData;
      }

      const searchParams = new URLSearchParams({
        trackId,
        limit: String(PAGE_SIZE),
        offset: '0',
      });

      const response = await fetch(
        `${withBasePath('/api/reviews')}?${searchParams.toString()}`,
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
      const page = parseReviewPage(payload);

      if (!page) {
        throw new Error('A resposta da lista de avaliações é inválida.');
      }

      const cachedData =
        queryClient.getQueryData<ReviewListQueryData>(queryKey);

      return {
        reviews: page.items,
        totalCount: cachedData?.totalCount ?? initialTotalCount,
        hasMore: page.hasMore,
      };
    },
  });

  const reviews = query.data.reviews;
  const totalCount = query.data.totalCount;

  async function handleLoadMore() {
    if (!trackId || isLoadingMore || !query.data.hasMore) return;

    setIsLoadingMore(true);
    setLoadMoreError(null);

    try {
      const searchParams = new URLSearchParams({
        trackId,
        limit: String(PAGE_SIZE),
        offset: String(reviews.length),
      });

      const response = await fetch(
        `${withBasePath('/api/reviews')}?${searchParams.toString()}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          credentials: 'same-origin',
        },
      );

      if (!response.ok) {
        const message = await getResponseMessage(response);
        throw new Error(message ?? 'Não foi possível carregar mais avaliações.');
      }

      const page = parseReviewPage(await response.json());
      if (!page) {
        throw new Error('A resposta da próxima página é inválida.');
      }

      queryClient.setQueryData<ReviewListQueryData>(queryKey, (current) => {
        if (!current) return current;

        const existingIds = new Set(current.reviews.map((review) => review.id));
        const nextReviews = page.items.filter((review) => !existingIds.has(review.id));

        return {
          ...current,
          reviews: [...current.reviews, ...nextReviews],
          hasMore: page.hasMore,
        };
      });
    } catch (error) {
      setLoadMoreError(
        error instanceof Error
          ? error.message
          : 'Não foi possível carregar mais avaliações.',
      );
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">Avaliações da comunidade</h2>

        <p className="text-sm text-muted-foreground">
          {totalCount}{' '}
          {totalCount === 1
            ? 'avaliação publicada'
            : 'avaliações publicadas'}
        </p>
      </div>

      {query.isError && (
        <p className="text-sm text-destructive" role="status">
          Não foi possível atualizar a lista. Exibindo os dados disponíveis.
        </p>
      )}

      {reviews.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 text-center">
          <p className="font-medium">
            {totalCount === 0
              ? 'Esta faixa ainda não possui avaliações.'
              : 'Nenhuma avaliação foi retornada.'}
          </p>

          <p className="mt-1 text-sm text-muted-foreground">
            Seja o primeiro a compartilhar sua opinião!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((review) => {
            const author =
              authors[review.user_id] ??
              (review.user_id === currentUserId
                ? 'Você'
                : 'Usuário indisponível');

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
                      {author.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {author}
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

                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  {review.body?.trim() ? (
                    <span className="whitespace-pre-wrap">
                      {review.body}
                    </span>
                  ) : (
                    <span className="italic">
                      Avaliação sem comentário.
                    </span>
                  )}
                </p>

              </article>
            );
          })}
        </div>
      )}

      {reviews.length > 0 && (
        <p className="text-center text-xs text-muted-foreground">
          Exibindo {reviews.length} de {totalCount} avaliações.
        </p>
      )}

      {query.data.hasMore && (
        <div className="space-y-2 text-center">
          {loadMoreError && (
            <p role="status" className="text-sm text-destructive">
              {loadMoreError}
            </p>
          )}
          <button
            type="button"
            onClick={() => void handleLoadMore()}
            disabled={isLoadingMore}
            className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoadingMore
              ? 'Carregando...'
              : loadMoreError
                ? 'Tentar novamente'
                : 'Carregar mais avaliações'}
          </button>
        </div>
      )}
    </section>
  );
}