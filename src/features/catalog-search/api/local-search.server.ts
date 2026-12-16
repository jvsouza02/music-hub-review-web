import 'server-only';

import type { ZodType } from 'zod';

import { ApiError } from '@/lib/api/api-error';
import { getApiUrl } from '@/lib/api/server-url';

type LocalSearchOptions<T> = {
  path: string;
  query: string;
  signal: AbortSignal;
  resultsSchema: ZodType<T>;
  invalidResponseCode: string;
  invalidResponseMessage: string;
};

export async function fetchLocalCatalogSearch<T>({
  path,
  query,
  signal,
  resultsSchema,
  invalidResponseCode,
  invalidResponseMessage,
}: LocalSearchOptions<T>): Promise<T> {
  let url: URL;

  try {
    url = new URL(getApiUrl(path));
  } catch {
    throw new ApiError(500, 'API_NOT_CONFIGURED', 'O servidor não está configurado.');
  }

  url.searchParams.set('query', query);

  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
    cache: 'no-store',
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `LOCAL_SEARCH_HTTP_${response.status}`,
      'Não foi possível pesquisar os registros locais.',
    );
  }

  const parsed = resultsSchema.safeParse(payload);

  if (!parsed.success) {
    throw new ApiError(502, invalidResponseCode, invalidResponseMessage);
  }

  return parsed.data;
}
