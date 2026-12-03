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
  const response = await fetch('/api/auth/csrf', {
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