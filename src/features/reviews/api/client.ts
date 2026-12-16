import type { ReviewResponse } from '@/lib/api/generated/types.gen';
import type { CommunityReviewItem } from '@/features/reviews/types';
import { withBasePath } from '@/lib/app-path';

export type CreateReviewPayload = {
  track_mbid: string;
  score: number;
  body: string | null;
};

export type UpdateReviewPayload = {
  new_score_value?: number;
  new_body?: string | null;
};

export class ReviewApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ReviewApiError';
  }
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isReviewResponse(value: unknown): value is ReviewResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const review = value as Record<string, unknown>;

  return (
    typeof review.id === 'string' &&
    typeof review.user_id === 'string' &&
    typeof review.track_id === 'string' &&
    typeof review.score === 'number' &&
    (typeof review.body === 'string' || review.body === null) &&
    isNullableString(review.created_at) &&
    isNullableString(review.updated_at)
  );
}

async function throwReviewApiError(
  response: Response,
  fallbackMessage: string,
): Promise<never> {
  const serverMessage = await getResponseMessage(response);

  throw new ReviewApiError(
    serverMessage ?? fallbackMessage,
    response.status,
  );
}

async function parseReviewResponse(
  response: Response,
): Promise<ReviewResponse> {
  const payload: unknown = await response.json().catch(() => null);

  if (!isReviewResponse(payload)) {
    throw new Error('O servidor retornou uma avaliação em formato inválido.');
  }

  return payload;
}

function isCommunityReviewItem(value: unknown): value is CommunityReviewItem {
  if (typeof value !== 'object' || value === null) return false;

  const item = value as Record<string, unknown>;
  const author = item.author;
  const track = item.track;

  if (
    typeof item.id !== 'string' ||
    typeof item.score !== 'number' ||
    !(item.body === null || typeof item.body === 'string') ||
    typeof item.created_at !== 'string' ||
    !(author === null || typeof author === 'object') ||
    typeof track !== 'object' || track === null
  ) {
    return false;
  }

  const trackData = track as Record<string, unknown>;
  const validAuthor = author === null || (
    typeof (author as Record<string, unknown>).id === 'string' &&
    typeof (author as Record<string, unknown>).username === 'string'
  );

  return validAuthor &&
    typeof trackData.id === 'string' &&
    typeof trackData.mbid === 'string' &&
    typeof trackData.title === 'string' &&
    (trackData.album_title === null || typeof trackData.album_title === 'string') &&
    (trackData.album_mbid === null || typeof trackData.album_mbid === 'string') &&
    (trackData.artist_name === null || typeof trackData.artist_name === 'string') &&
    (trackData.artist_mbid === null || typeof trackData.artist_mbid === 'string');
}

export async function getMyTrackReviewRequest(
  trackId: string,
): Promise<ReviewResponse | null> {
  const response = await fetch(
    withBasePath(`/api/reviews/track/${encodeURIComponent(trackId)}/mine`),
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
    },
  );

  if (!response.ok) {
    await throwReviewApiError(
      response,
      `Não foi possível verificar sua avaliação (HTTP ${response.status}).`,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error('O servidor retornou sua avaliação em formato inválido.');
  }

  if (payload === null) return null;
  if (!isReviewResponse(payload)) {
    throw new Error('O servidor retornou sua avaliação em formato inválido.');
  }

  return payload;
}

export async function fetchRecentCommunityReviewsRequest(): Promise<CommunityReviewItem[]> {
  const response = await fetch(withBasePath('/api/reviews/recent'), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    credentials: 'same-origin',
  });

  if (!response.ok) {
    await throwReviewApiError(
      response,
      `Não foi possível carregar as avaliações recentes (HTTP ${response.status}).`,
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!Array.isArray(payload) || !payload.every(isCommunityReviewItem)) {
    throw new Error('O servidor retornou avaliações recentes em formato inválido.');
  }

  return payload;
}

export async function createReviewRequest(
  payload: CreateReviewPayload,
): Promise<ReviewResponse> {
  const csrfToken = await getCsrfToken();

  const response = await fetch(withBasePath('/api/reviews'), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
    credentials: 'same-origin',
  });

  if (!response.ok) {
    await throwReviewApiError(
      response,
      `Não foi possível publicar sua avaliação (HTTP ${response.status}).`,
    );
  }

  return parseReviewResponse(response);
}

export async function updateReviewRequest(
  reviewId: string,
  payload: UpdateReviewPayload,
): Promise<ReviewResponse> {
  const csrfToken = await getCsrfToken();

  const response = await fetch(
    withBasePath(`/api/reviews/${encodeURIComponent(reviewId)}`),
    {
      method: 'PUT',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
      credentials: 'same-origin',
    },
  );

  if (!response.ok) {
    await throwReviewApiError(
      response,
      `Não foi possível atualizar sua avaliação (HTTP ${response.status}).`,
    );
  }

  return parseReviewResponse(response);
}

export async function deleteReviewRequest(
  reviewId: string,
): Promise<void> {
  const csrfToken = await getCsrfToken();

  const response = await fetch(
    withBasePath(`/api/reviews/${encodeURIComponent(reviewId)}`),
    {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      cache: 'no-store',
      credentials: 'same-origin',
    },
  );

  if (!response.ok) {
    await throwReviewApiError(
      response,
      `Não foi possível excluir sua avaliação (HTTP ${response.status}).`,
    );
  }
}

export function isCsrfResponse(
  value: unknown,
): value is { csrfToken: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'csrfToken' in value &&
    typeof value.csrfToken === 'string'
  );
}

export async function getCsrfToken(): Promise<string> {
  const response = await fetch(withBasePath('/api/auth/csrf'), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    cache: 'no-store',
    credentials: 'same-origin',
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok || !isCsrfResponse(payload)) {
    throw new Error(
      'Não foi possível validar a solicitação. Tente novamente.',
    );
  }

  return payload.csrfToken;
}

export async function getResponseMessage(
  response: Response,
): Promise<string | null> {
  const payload: unknown = await response.json().catch(() => null);

  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  if ('message' in payload && typeof payload.message === 'string') {
    return payload.message;
  }

  if ('detail' in payload && typeof payload.detail === 'string') {
    return payload.detail;
  }

  return null;
}