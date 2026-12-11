import { NextRequest, NextResponse } from 'next/server';

import { artistImagesRequestSchema } from '@/lib/media/artist-images.schema';
import { resolveArtistImages } from '@/lib/media/artist-images.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function jsonError(code: string, message: string, status: number) {
  return NextResponse.json(
    { code, message },
    {
      status,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}

export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = artistImagesRequestSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(
      'INVALID_ARTIST_IMAGE_REQUEST',
      'Informe entre 1 e 40 identificadores válidos de artistas.',
      400,
    );
  }

  try {
    const images = await resolveArtistImages(parsed.data.mbids, request.signal);

    return NextResponse.json(images, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (request.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
      throw error;
    }

    console.error('[ArtistImageRoute] Image resolution failed.', error);

    return jsonError(
      'ARTIST_IMAGE_LOOKUP_FAILED',
      'Não foi possível carregar as fotografias dos artistas.',
      503,
    );
  }
}
