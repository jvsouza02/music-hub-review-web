import Link from 'next/link';
import { Clock3 } from 'lucide-react';

import type { TrackResponse } from '@/lib/api/generated/types.gen';

import { RatingSummary } from '@/features/explore/components/rating-summary';

type AlbumTrackListProps = {
  tracks: TrackResponse[];
};

function formatDuration(durationMs: number | null): string {
  if (durationMs === null) {
    return 'Duração indisponível';
  }

  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function AlbumTrackList({ tracks }: AlbumTrackListProps) {
  if (tracks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center">
        <p className="font-medium">Nenhuma faixa encontrada</p>

        <p className="mt-2 text-sm text-muted-foreground">
          Ainda não há faixas cadastradas para este álbum.
        </p>
      </div>
    );
  }

  return (
    <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      {tracks.map((track) => (
        <li key={track.id}>
          <Link
            href={`/tracks/${track.mbid}`}
            prefetch={false}
            aria-label={`Ver detalhes e avaliações de ${track.title}`}
            className="flex min-w-0 items-center gap-3 p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:gap-5"
          >
            <span className="w-7 shrink-0 text-center text-sm font-medium tabular-nums text-muted-foreground">
              {String(track.position).padStart(2, '0')}
            </span>

            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-semibold">
                {track.title}
              </h3>

              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock3 aria-hidden="true" className="size-3.5 shrink-0" />
                {formatDuration(track.duration_ms)}
              </p>
            </div>

            <div className="shrink-0">
              <RatingSummary
                averageScore={track.average_score}
                reviewCount={track.review_count}
              />
            </div>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function AlbumTrackListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando faixas do álbum"
      className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card"
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 p-4">
          <div className="size-7 animate-pulse rounded bg-muted" />

          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-20 animate-pulse rounded bg-muted" />
          </div>

          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}