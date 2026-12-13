import Link from 'next/link';
import { Clock3 } from 'lucide-react';

import type { TrackResponse } from '@/lib/api/generated/types.gen';

import { RatingSummary } from '@/features/explore/components/rating-summary';

import { AlbumCover } from '@/components/media/album-cover';
import { getReleaseGroupCoverUrl } from '@/lib/media/cover-art';

type TrackCardProps = {
  track: TrackResponse;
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

export function TrackCard({ track }: TrackCardProps) {
  return (
    <Link
      href={`/tracks/${track.mbid}`}
      prefetch={false}
      aria-label={`Ver detalhes da faixa ${track.title}`}
      className="group flex min-w-0 items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <div className="size-11 shrink-0">
        <AlbumCover
          src={getReleaseGroupCoverUrl(track.album_mbid)}
          alt={`Capa do álbum da faixa ${track.title}`}
          className="rounded-xl"
          sizes="44px"
        />
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm font-semibold">{track.title}</h3>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>Faixa {track.position}</span>

          <span className="inline-flex items-center gap-1">
            <Clock3 aria-hidden="true" className="size-3" />
            {formatDuration(track.duration_ms)}
          </span>
        </div>
      </div>

      <div className="shrink-0">
        <RatingSummary averageScore={track.average_score} reviewCount={track.review_count} />
      </div>
    </Link>
  );
}
