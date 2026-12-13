import { NextRequest, NextResponse } from 'next/server';
import type { ZodType } from 'zod';

import { ApiError } from '@/lib/api/api-error';
import { fetchLocalCatalogSearch } from './local-search.server';

type LocalSearchRouteOptions<T> = {
  path: string;
  resultsSchema: ZodType<T>;
  queryRequiredMessage: string;
  invalidResponseCode: string;
  invalidResponseMessage: string;
  fallbackCode: string;
  fallbackMessage: string;
};

export function createLocalSearchGetHandler<T>({
  path,
  resultsSchema,
  queryRequiredMessage,
  invalidResponseCode,
  invalidResponseMessage,
  fallbackCode,
  fallbackMessage,
}: LocalSearchRouteOptions<T>) {
  return async function GET(request: NextRequest) {
    const rawQuery = request.nextUrl.searchParams.get('query');
    const query = rawQuery?.trim().replace(/\s+/g, ' ');

    if (!query || query.length < 2 || query.length > 100) {
      return NextResponse.json(
        { code: 'QUERY_REQUIRED', message: queryRequiredMessage },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    try {
      const results = await fetchLocalCatalogSearch({
        path,
        query,
        signal: request.signal,
        resultsSchema,
        invalidResponseCode,
        invalidResponseMessage,
      });

      return NextResponse.json(results, {
        headers: { 'Cache-Control': 'no-store' },
      });
    } catch (error) {
      if (
        request.signal.aborted ||
        (error instanceof Error && error.name === 'AbortError')
      ) {
        throw error;
      }

      const status = error instanceof ApiError ? error.status : 502;
      const code = error instanceof ApiError ? error.code : fallbackCode;

      return NextResponse.json(
        { code, message: fallbackMessage },
        { status, headers: { 'Cache-Control': 'no-store' } },
      );
    }
  };
}
