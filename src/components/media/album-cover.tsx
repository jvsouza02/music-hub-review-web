'use client';
/* eslint-disable @next/next/no-img-element -- Intentional: getImageProps preserves Next.js image optimization while native img avoids inline styles blocked by the strict CSP. */

import { useState } from 'react';
import { getImageProps } from 'next/image';
import { Disc3 } from 'lucide-react';

import { cn } from '@/lib/utils';

type AlbumCoverProps = {
  src?: string | null;
  alt: string;
  className?: string;
  sizes?: string;
  loading?: 'eager' | 'lazy';
};

type CspSafeImageProps = {
  src: string;
  alt: string;
  sizes: string;
  loading: 'eager' | 'lazy';
  onError: () => void;
};

function isAllowedCoverArtUrl(value: string): boolean {
  try {
    const url = new URL(value);

    const allowedPath =
      /^\/(?:release|release-group)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/front(?:-\d+)?$/i;

    return (
      url.protocol === 'https:' &&
      url.hostname === 'coverartarchive.org' &&
      url.port === '' &&
      url.username === '' &&
      url.password === '' &&
      url.search === '' &&
      url.hash === '' &&
      allowedPath.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function CspSafeImage({
  src,
  alt,
  sizes,
  loading,
  onError,
}: CspSafeImageProps) {
  const { style: _style, ...imageProps } = getImageProps({
    src,
    alt,
    width: 250,
    height: 250,
    sizes,
    loading,
  }).props;

  void _style;

  return (
    <>
      <img
        {...imageProps}
        alt={alt}
        className="absolute inset-0 h-full w-full max-w-none object-cover object-center transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
        onError={onError}
      />
    </>
  );
}

export function AlbumCover({
  src,
  alt,
  className,
  sizes = '(max-width: 640px) 44vw, (max-width: 1024px) 28vw, 220px',
  loading = 'lazy',
}: AlbumCoverProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const imageSrc = src && isAllowedCoverArtUrl(src) ? src : null;

  const shouldShowFallback = !imageSrc || failedSrc === imageSrc;

  return (
    <div
      data-slot="album-cover"
      className={cn(
        'relative isolate aspect-square w-full min-w-0 overflow-hidden rounded-xl bg-muted',
        className,
      )}
    >
      {shouldShowFallback ? (
        <div
          role="img"
          aria-label={alt ? `${alt} — capa indisponível` : 'Capa de álbum indisponível'}
          className="absolute inset-0 flex h-full w-full items-center justify-center bg-linear-to-br from-muted to-accent text-muted-foreground"
        >
          <Disc3 aria-hidden="true" className="size-12 opacity-60" />
        </div>
      ) : (
        <CspSafeImage
          src={imageSrc}
          alt={alt}
          sizes={sizes}
          loading={loading}
          onError={() => setFailedSrc(imageSrc)}
        />
      )}
    </div>
  );
}