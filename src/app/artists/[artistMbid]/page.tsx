import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import { z } from 'zod';

import {
  ArtistProfile,
  ArtistProfileSkeleton,
} from '@/features/artists/components/artist-profile';

import { fetchArtistByMbid } from '@/features/artists/api/server';
import { getHttpStatus } from '@/lib/api/api-error';

type ArtistPageProps = {
  params: Promise<{
    artistMbid: string;
  }>;
};

const artistMbidSchema = z.string().uuid();

export async function generateMetadata({
  params,
}: ArtistPageProps): Promise<Metadata> {
  const { artistMbid } = await params;

  if (!artistMbidSchema.safeParse(artistMbid).success) {
    return {
      title: 'Artista não encontrado',
      description: 'Não foi possível encontrar o artista solicitado.',
    };
  }

  try {
    const artist = await fetchArtistByMbid(artistMbid);

    const description = artist.disambiguation
      ? `${artist.name} (${artist.disambiguation}). Conheça o artista, explore seus álbuns e consulte as avaliações da comunidade no Music Hub Review.`
      : `Conheça ${artist.name}, explore seus álbuns e consulte as avaliações da comunidade no Music Hub Review.`;

    return {
      title: artist.name,
      description,
      openGraph: {
        title: artist.name,
        description,
        type: 'profile',
        siteName: 'Music Hub Review',
        locale: 'pt_BR',
      },
      twitter: {
        card: 'summary',
        title: artist.name,
        description,
      },
    };
  } catch (error) {
    if (getHttpStatus(error) === 404) {
      return {
        title: 'Artista não encontrado',
        description: 'Não foi possível encontrar o artista solicitado.',
      };
    }

    throw error;
  }
}

export default async function ArtistDetailsPage({
  params,
}: ArtistPageProps) {
  const { artistMbid } = await params;

  if (!artistMbidSchema.safeParse(artistMbid).success) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/explore"
        className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Voltar à exploração
      </Link>

      <Suspense fallback={<ArtistProfileSkeleton />}>
        <ArtistProfile artistMbid={artistMbid} />
      </Suspense>
    </div>
  );
}