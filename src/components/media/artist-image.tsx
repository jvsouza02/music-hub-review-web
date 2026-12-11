'use client';

import { useState } from 'react';
import Image from 'next/image';

import type { ArtistImageInfo } from '@/lib/media/artist-images.schema';
import {
  isAllowedCommonsPage,
  isAllowedCommonsThumbnail,
} from '@/lib/media/commons-image-url';

type ArtistImageProps = {
  name: string;
  image: ArtistImageInfo | null;
};

export function ArtistImage({ name, image }: ArtistImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const src = image?.url && isAllowedCommonsThumbnail(image.url) ? image.url : null;

  const showFallback = !src || failedSrc === src;

  const initials = name.trim().charAt(0).toUpperCase() || '?';

  const attribution = image
    ? [
        image.attributionRequired ? 'Atribuição obrigatória' : null,
        image.creator,
        image.credit,
        image.licenseName,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  const imageElement = src ? (
    <Image
      src={src}
      alt={`Foto de ${name}`}
      fill
      sizes="56px"
      loading="lazy"
      className="object-cover"
      title={attribution || undefined}
      onError={() => setFailedSrc(src)}
    />
  ) : null;

  return (
    <div className="relative isolate size-14 shrink-0 overflow-hidden rounded-xl bg-linear-to-br from-primary/15 to-brand-cyan/15">
      {showFallback ? (
        <div
          role="img"
          aria-label={`Foto de ${name} indisponível`}
          className="flex size-full items-center justify-center font-heading text-xl font-bold text-primary"
        >
          {initials}
        </div>
      ) : image && isAllowedCommonsPage(image.sourceUrl) ? (
        <a
          href={image.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Ver origem e licença da imagem de ${name}${attribution ? `: ${attribution}` : ''}`}
          title={attribution || `Imagem de ${name} no Wikimedia Commons`}
          className="absolute inset-0"
        >
          {imageElement}
        </a>
      ) : (
        imageElement
      )}
    </div>
  );
}