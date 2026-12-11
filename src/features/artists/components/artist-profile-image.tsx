'use client';

import { ArtistImage } from '@/components/media/artist-image';
import { useArtistImages } from '@/features/artists/hooks/use-artist-images';

type ArtistProfileImageProps = {
  artistMbid: string;
  artistName: string;
};

export function ArtistProfileImage({
  artistMbid,
  artistName,
}: ArtistProfileImageProps) {
  const normalizedMbid = artistMbid.toLowerCase();
  const images = useArtistImages([normalizedMbid]);

  return (
    <ArtistImage
      name={artistName}
      image={images[normalizedMbid] ?? null}
    />
  );
}
