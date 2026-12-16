import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getApiUrl } from '@/lib/api/server-url';
import { getCurrentSession } from '@/lib/auth/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

const trackIdSchema = z.string().uuid();

type RouteContext = {
  params: Promise<{ trackId: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  const { trackId } = await params;

  if (!trackIdSchema.safeParse(trackId).success) {
    return NextResponse.json(
      { message: 'O identificador da faixa é inválido.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const session = await getCurrentSession();

    if (!session || !session.user.is_active) {
      return NextResponse.json(null, { headers: NO_STORE_HEADERS });
    }

    const response = await fetch(
      getApiUrl(`/api/v1/reviews/track/${encodeURIComponent(trackId)}/mine`),
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${session.accessToken}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(6_000),
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { message: 'Não foi possível verificar sua avaliação.' },
        {
          status: response.status >= 500 ? 502 : response.status,
          headers: NO_STORE_HEADERS,
        },
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return NextResponse.json(
        { message: 'O servidor retornou sua avaliação em formato inválido.' },
        { status: 502, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(payload, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { message: 'Não foi possível verificar sua avaliação.' },
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }
}
