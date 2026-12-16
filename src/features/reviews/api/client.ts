import type { ReviewResponse } from '@/lib/api/generated/types.gen';
import { withBasePath } from '@/lib/app-path';

export type CreateReviewPayload = {
  track_mbid: string;
  score: number;
  body: string | null;
};

export type UpdateReviewPayload = {
  new_score_value: number;
  new_body: string;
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