import Link from 'next/link';
import { MessageCircle, Star } from 'lucide-react';

import {
  fetchRecentCommunityReviews,
  type CommunityReviewItem,
} from '@/features/reviews/api/community.server';

function formatScore(score: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(score);
}

function formatDate(value: string): string | null {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeZone: 'America/Fortaleza',
  }).format(date);
}

function CommunityReviewCard({ review }: { review: CommunityReviewItem }) {
  const author = review.author?.username ?? 'Usuário indisponível';
  const date = formatDate(review.created_at);

  return (
    <article className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{author}</p>
          {date && <p className="mt-1 text-xs text-muted-foreground">{date}</p>}
        </div>

        <span
          aria-label={`Nota ${formatScore(review.score)} de 5`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-sm font-semibold text-primary"
        >
          <Star aria-hidden="true" className="size-3.5 fill-current" />
          {formatScore(review.score)}
        </span>
      </div>

      <div className="mt-4 min-w-0">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Avaliou
        </p>
        <Link
          href={`/tracks/${review.track.mbid}`}
          className="mt-1 block truncate font-heading text-lg font-bold transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {review.track.title}
        </Link>

        {review.track.artist_name && (
          review.track.artist_mbid ? (
            <Link
              href={`/artists/${review.track.artist_mbid}`}
              className="mt-1 inline-block max-w-full truncate text-sm text-primary hover:underline"
            >
              {review.track.artist_name}
            </Link>
          ) : (
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {review.track.artist_name}
            </p>
          )
        )}

        {review.track.album_title && (
          <p className="mt-1 truncate text-xs text-muted-foreground">
            Álbum:{' '}
            {review.track.album_mbid ? (
              <Link
                href={`/albums/${review.track.album_mbid}`}
                className="hover:text-foreground hover:underline"
              >
                {review.track.album_title}
              </Link>
            ) : (
              review.track.album_title
            )}
          </p>
        )}
      </div>

      <div className="mt-4 flex-1 border-t border-border pt-4">
        <div className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
          <MessageCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {review.body?.trim() ? (
            <p className="line-clamp-4 whitespace-pre-wrap">{review.body}</p>
          ) : (
            <p className="italic">Avaliação sem comentário.</p>
          )}
        </div>
      </div>
    </article>
  );
}

export function RecentCommunityReviewsSkeleton() {
  return (
    <section aria-label="Carregando avaliações recentes" className="space-y-6">
      <div className="space-y-2">
        <div className="h-3 w-36 animate-pulse rounded bg-muted" />
        <div className="h-8 w-64 max-w-full animate-pulse rounded bg-muted" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="min-h-60 animate-pulse rounded-2xl border border-border bg-card p-5"
          >
            <div className="h-4 w-28 rounded bg-muted" />
            <div className="mt-7 h-5 w-3/4 rounded bg-muted" />
            <div className="mt-3 h-3 w-1/2 rounded bg-muted" />
            <div className="mt-8 h-4 w-full rounded bg-muted" />
            <div className="mt-2 h-4 w-5/6 rounded bg-muted" />
          </div>
        ))}
      </div>
    </section>
  );
}

export async function RecentCommunityReviews() {
  let reviews: CommunityReviewItem[];

  try {
    reviews = await fetchRecentCommunityReviews(6);
  } catch {
    return (
      <section
        aria-labelledby="recent-community-reviews-title"
        className="space-y-4 border-t border-border py-section"
      >
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-primary uppercase">
            Comunidade
          </p>
          <h2
            id="recent-community-reviews-title"
            className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-4xl"
          >
            Avaliações recentes.
          </h2>
        </div>
        <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
          Não foi possível carregar as avaliações recentes neste momento.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="recent-community-reviews-title"
      className="space-y-6 border-t border-border py-section"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-primary uppercase">
            Comunidade
          </p>
          <h2
            id="recent-community-reviews-title"
            className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-4xl"
          >
            O que estão ouvindo e avaliando.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Veja as opiniões mais recentes compartilhadas pela comunidade.
          </p>
        </div>

        <Link
          href="/explore"
          className="inline-flex min-h-10 items-center justify-center rounded-full border border-border px-4 py-2 text-sm font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Explorar catálogo
        </Link>
      </div>

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="font-semibold">Ainda não há avaliações publicadas.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Seja uma das primeiras pessoas a compartilhar sua opinião musical.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {reviews.map((review) => (
            <CommunityReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}
    </section>
  );
}
