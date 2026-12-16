import Link from 'next/link';

import {
  fetchRecentCommunityReviews,
} from '@/features/reviews/api/community.server';

import { RecentCommunityReviewsClient } from './recent-community-reviews-client';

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
  const reviews = await fetchRecentCommunityReviews(6).catch(() => null);

  if (reviews !== null) {
    return <RecentCommunityReviewsClient initialReviews={reviews} />;
  }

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
      <Link href="/explore" className="text-sm font-semibold text-primary hover:underline">
        Explorar catálogo
      </Link>
    </section>
  );
}
