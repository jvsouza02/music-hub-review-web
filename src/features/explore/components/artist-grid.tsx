'use client';

import type { ArtistResponse } from '@/lib/api/generated/types.gen';
import { useArtistImages } from '@/features/artists/hooks/use-artist-images';
import { ArtistCard } from '@/features/explore/components/artist-card';

type ArtistGridProps = {
  artists: ArtistResponse[];
};

export function ArtistGrid({ artists }: ArtistGridProps) {
  const images = useArtistImages(artists.map((artist) => artist.mbid));

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {artists.map((artist) => (
        <ArtistCard
          key={artist.id}
          artist={artist}
          image={images[artist.mbid.toLowerCase()] ?? null}
        />
      ))}
    </div>
  );
}
