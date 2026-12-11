import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ArrowLeft } from 'lucide-react';
import { z } from 'zod';

import {
  AlbumProfileSkeleton,
  AlbumReleaseGroupProfile,
} from '@/features/albums/components/album-profile';

import { fetchAlbumByReleaseGroup } from '@/features/albums/api/server';
import { getHttpStatus } from '@/lib/api/api-error';

type AlbumPageProps = {
  params: Promise<{
    releaseGroupMbid: string;
  }>;
};

const releaseGroupMbidSchema = z.string().uuid();

export async function generateMetadata({
  params,
}: AlbumPageProps): Promise<Metadata> {
  const { releaseGroupMbid } = await params;

  if (!releaseGroupMbidSchema.safeParse(releaseGroupMbid).success) {
    return {
      title: 'Álbum não encontrado',
      description: 'Não foi possível encontrar o álbum solicitado.',
    };
  }

  try {
    const album = await fetchAlbumByReleaseGroup(releaseGroupMbid);

    const description = `Conheça ${album.title}, de ${album.artist_name}. Consulte as informações do álbum, explore suas faixas e confira as avaliações da comunidade no Music Hub Review.`;

    return {
      title: album.title,
      description,
      openGraph: {
        title: album.title,
        description,
        type: 'website',
        siteName: 'Music Hub Review',
        locale: 'pt_BR',
      },
      twitter: {
        card: 'summary',
        title: album.title,
        description,
      },
    };
  } catch (error) {
    if (getHttpStatus(error) === 404) {
      return {
        title: 'Álbum não encontrado',
        description: 'Não foi possível encontrar o álbum solicitado.',
      };
    }

    throw error;
  }
}

export default async function AlbumReleaseGroupDetailsPage({
  params,
}: AlbumPageProps) {
  const { releaseGroupMbid } = await params;

  if (!releaseGroupMbidSchema.safeParse(releaseGroupMbid).success) {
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

      <Suspense fallback={<AlbumProfileSkeleton />}>
        <AlbumReleaseGroupProfile
          releaseGroupMbid={releaseGroupMbid}
        />
      </Suspense>
    </div>
  );
}